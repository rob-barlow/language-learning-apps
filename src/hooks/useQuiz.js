// The quiz: which card is showing, whether it has been answered, and the streak.
//
//   card     the current question (see lib/card.js), or null when the selection is empty
//   outcome  null while unanswered, afterwards { grade, correct, prev, chosen }
//              chosen: for a multiple choice card, the option picked (its index), else null
//              grade: 'ok' | 'near' | 'bad' | 'skip'
//              correct: whether it counts as correct (can be flipped by "Count as correct")
//              prevStreak: the streak before this answer, so "Count as correct" can continue it
//              reported: true once "Count as correct" has sent a report for it
//   streak   { now, best } in a row correct, and the best of this visit (not saved)
//   sitting  null, or { done, total, over, results, steps } while a planned sitting or a test is running (see
//            startSitting, startTest); `results` is [{ item, correct }] for a test, in the order asked, and `steps`
//            for a sitting is each verb's progress, 0 to 4, in the order planned (see stepsAfter in lib/sitting.js)
//
// Guided questions (settings.guided, or any sitting): how each verb is asked follows the question ladder in
// lib/sitting.js instead of the Direction and Answer-by settings. `card.rung` says which step the card is on.
//
// `deck` is the word deck being asked (src/decks/). `isKnown(item)` says whether an item is Known or better, for the "hide Known" setting.
// Every answer is also reported through `onAnswer(card, correct, correction)` so points can be recorded, and
// "Count as correct" also sends `onReport(card, typed)` (true if it was sent) so the owner can review the marking.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import language from '@language';
import { makeCard } from '../lib/card.js';
import { drawFromDeck, inPool } from '../lib/draw.js';
import { grade, isCorrect } from '../lib/grade.js';
import { LADDER, afterAnswer, askingOrder, nextRung, requeueGap, stepsAfter } from '../lib/sitting.js';

const NO_STREAK = { now: 0, best: 0 };

// `active` is false while the quiz is not on screen (the path page): Enter must then be left to the page's own buttons.
// `startRungOf(verb)` is the ladder step a verb's questions start on (from how well it is known), for guided questions.
const rungSettings = (base, rung) => ({ ...base, mode: 'meaning', dir: LADDER[rung].dir, format: LADDER[rung].format });

export function useQuiz({ deck, settings, isKnown = () => false, onAnswer, onReport, active = true, startRungOf = () => 0 }) {
  const { keyOf } = deck;
  const upNext = useRef([]); // the items still to come this pass; mutable on purpose: it is bookkeeping, not shown on screen
  const lastKey = useRef(null); // the key of the item asked last
  const cardCount = useRef(0);
  const sitting = useRef(null); // a planned sitting: { queue, total, finished, settings, last }
  const current = useRef(null); // the sitting's item being asked
  const rungs = useRef(new Map()); // guided deck: each item's step on the ladder
  const shown = useRef(new Map()); // item key -> the wrong options its last multiple choice card had (see choiceOptions)

  // A card for `item`. A multiple choice card's wrong options come from the items in play: a sitting's own, or in free
  // practice the items of the selection; and they differ from the item's last asking where they can.
  const make = (item, s, id, sessionItems) => {
    const card = makeCard(item, s, id, deck, {
      session: sessionItems ?? (() => deck.items.filter(i => inPool(i, { ...s, hideKnown: false }, () => false, language.tiers))),
      avoid: shown.current.get(keyOf(item)),
    });
    if (card.format === 'choice') shown.current.set(keyOf(item), card.options.filter((_, i) => i !== card.answerIndex));
    return card;
  };

  const [card, setCard] = useState(null);
  const [outcome, setOutcome] = useState(null);
  const [input, setInput] = useState('');
  const [streak, setStreak] = useState(NO_STREAK);
  const [sittingState, setSittingState] = useState(null);
  // What the page sees of a running sitting
  const viewOf = (s, over = false) => ({
    done: s.finished, total: s.total, over,
    results: s.results ? [...s.results] : undefined,
    steps: s.steps ? s.order.map(v => s.steps.get(v)) : undefined,
  });

  // `forSettings` defaults to the current ones; callers pass new values when they have
  // just changed them and React has not re-rendered yet.
  function nextCard(forSettings = settings) {
    const s = sitting.current;
    if (s) {
      setOutcome(null);
      setInput('');
      // Not the same item twice in a row, when there is anything else to ask
      if (s.queue.length > 1 && keyOf(s.queue[0].item) === lastKey.current) [s.queue[0], s.queue[1]] = [s.queue[1], s.queue[0]];
      const entry = s.queue.shift() ?? null;
      current.current = entry;
      if (!entry) {
        setCard(null);
        setSittingState({ ...viewOf(s, true), results: s.results });
        return;
      }
      lastKey.current = keyOf(entry.item);
      cardCount.current += 1;
      setCard({ ...make(entry.item, rungSettings(s.settings, entry.rung), cardCount.current, s.items), rung: entry.rung });
      return;
    }
    const item = drawFromDeck(upNext.current, deck, forSettings, isKnown, lastKey.current, language.tiers);
    setOutcome(null);
    setInput('');
    if (!item) {
      setCard(null);
      return;
    }
    lastKey.current = keyOf(item);
    cardCount.current += 1;
    if (forSettings.guided) {
      const rung = rungs.current.get(keyOf(item)) ?? startRungOf(keyOf(item));
      setCard({ ...make(item, rungSettings(forSettings, rung), cardCount.current), rung });
    } else {
      setCard(make(item, forSettings, cardCount.current));
    }
  }

  // Forget what the last run knew: the deck, each item's step and the options it was last asked with.
  function resetBookkeeping() {
    upNext.current = [];
    rungs.current = new Map();
    shown.current = new Map();
  }

  // The parts a sitting and a test have in common. The wrong options of a multiple choice card come from the ranks in
  // play, so the settings are cut to ranks 1 up to the highest one asked.
  function sittingBase(items, forSettings) {
    const maxRank = Math.max(1, ...items.map(i => i.item.rank));
    return {
      queue: items.map(i => ({ item: i.item, rung: i.rung, attempts: 0 })),
      total: items.length,
      finished: 0,
      items: items.map(i => i.item), // where multiple choice draws its wrong options
      settings: { ...forSettings, mode: 'meaning', bands: [], custom: { from: 1, to: maxRank } },
      last: null,
    };
  }

  // Throw the deck away and start again (settings changed, or a new page was opened).
  function startOver(forSettings) {
    sitting.current = null;
    setSittingState(null);
    resetBookkeeping();
    nextCard(forSettings);
  }

  // Starts a planned sitting (lib/sitting.js planSitting): exactly these items, each asked up the ladder, a wrong answer
  // coming round again a few cards later, until each is right at the top step. An empty plan ends at once.
  function startSitting(items, forSettings) {
    const base = sittingBase(items, forSettings);
    sitting.current = {
      ...base,
      // asked in a shuffled order; `order` below stays the planned one, which the progress bars follow
      queue: askingOrder(base.queue),
      order: items.map(i => keyOf(i.item)),
      steps: new Map(items.map(i => [keyOf(i.item), i.rung])), // each item's progress, see stepsAfter
    };
    resetBookkeeping();
    setSittingState(viewOf(sitting.current));
    nextCard();
  }

  // Starts a test (lib/vocabTest.js testItems): each item asked once at its own rung, a wrong answer is not asked again,
  // and the results are kept for the result screen.
  function startTest(items, forSettings) {
    sitting.current = { ...sittingBase(items, forSettings), test: true, results: [] };
    resetBookkeeping();
    setSittingState({ done: 0, total: items.length, over: false, results: [] });
    nextCard();
  }

  // Before first paint, so the first card is there immediately rather than flashing "Nothing here yet".
  useLayoutEffect(() => {
    startOver();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Record an answer. `gradeResult` is 'ok' | 'near' | 'bad' | 'skip'; `chosen` the option picked on a multiple choice card.
  function answer(gradeResult, chosen = null) {
    const key = keyOf(card.v);
    const correct = isCorrect(gradeResult);
    onAnswer(card, correct);

    setOutcome({ grade: gradeResult, correct, prevStreak: streak.now, chosen });
    setStreak(s => {
      const now = correct ? s.now + 1 : 0;
      return { now, best: Math.max(s.best, now) };
    });

    const s = sitting.current;
    if (s?.test) {
      s.results.push({ item: card.v, correct });
      s.finished += 1;
      setSittingState({ done: s.finished, total: s.total, over: false, results: [...s.results] });
    } else if (s) {
      // the item comes round again a rung up or down, or is finished
      const result = afterAnswer(current.current, correct);
      s.last = { entry: current.current, ...result };
      if (result.next) s.queue.splice(Math.min(s.queue.length, requeueGap()), 0, result.next);
      if (result.finished) s.finished += 1;
      s.steps.set(key, stepsAfter(current.current.rung, correct));
      setSittingState(viewOf(s));
    } else if (card.rung !== undefined) {
      rungs.current.set(key, nextRung(card.rung, correct));
    }

    if (!correct && !s && !upNext.current.some(v => keyOf(v) === key)) {
      upNext.current.splice(Math.min(upNext.current.length, requeueGap()), 0, card.v);
    }
  }

  function submit() {
    if (!card) return;
    if (outcome) return nextCard();
    if (input.trim() === '') return giveUp(); // Enter on an empty box is the same as "I don't know"
    const result = grade(input, card, language);
    if (result) answer(result);
  }

  // Multiple choice: the option at `index` was picked. Right or wrong, there is no in-between.
  function choose(index) {
    if (!card || outcome || card.format !== 'choice') return;
    answer(index === card.answerIndex ? 'ok' : 'bad', index);
  }

  function giveUp() {
    if (card && !outcome) answer('skip');
  }

  // "Count as correct": the user says the marking was wrong. Undo the penalty.
  function countAsCorrect() {
    if (!outcome || outcome.correct || outcome.grade === 'skip') return; // can't claim a card you gave up on
    const key = keyOf(card.v);
    onAnswer(card, true, true); // the earlier wrong answer stays in the log; this one earns the points
    const reported = onReport?.(card, input) ?? false; // `input` still holds what was typed
    setOutcome({ ...outcome, correct: true, reported });
    // The wrong answer reset the streak, so put back the one it had before and add this answer to it.
    setStreak(s => {
      const now = outcome.prevStreak + 1;
      return { now, best: Math.max(s.best, now) };
    });
    upNext.current = upNext.current.filter(v => keyOf(v) !== key);
    const s = sitting.current;
    if (s?.test) {
      s.results[s.results.length - 1].correct = true;
      setSittingState({ done: s.finished, total: s.total, over: false, results: [...s.results] });
    } else if (s?.last) {
      // the wrong answer sent the item back a rung; as a right one it climbs instead
      const { entry, next, finished } = s.last;
      if (next) {
        const at = s.queue.indexOf(next);
        if (at >= 0) s.queue.splice(at, 1);
      }
      if (finished) s.finished -= 1;
      const result = afterAnswer(entry, true);
      s.last = { entry, ...result };
      if (result.next) s.queue.splice(Math.min(s.queue.length, requeueGap()), 0, result.next);
      if (result.finished) s.finished += 1;
      s.steps.set(key, stepsAfter(entry.rung, true));
      setSittingState(viewOf(s));
    } else if (card.rung !== undefined) {
      rungs.current.set(key, nextRung(card.rung, true));
    }
  }

  // Enter moves on to the next card once answered, unless a button that does its own thing has focus.
  const answered = outcome !== null;
  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = e => {
      if (e.key !== 'Enter' || !answered) return;
      if (['override', 'claim', 'next'].includes(document.activeElement.id)) return;
      // Enter inside a dialog (the scoreboard name, a 1v1 answer) belongs to the dialog: stealing it would
      // cancel that form's submit.
      if (e.target.closest?.('dialog')) return;
      e.preventDefault();
      nextCard();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  return {
    card, outcome, input, streak,
    sitting: sittingState,
    setInput, submit, choose, giveUp, countAsCorrect, nextCard, startOver, startSitting, startTest,
  };
}
