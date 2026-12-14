// The quiz: which card is showing, whether it has been answered, and the streak.
//
//   card     the current question (see lib/card.js), or null when the selection is empty
//   outcome  null while unanswered, afterwards { grade, correct, prev, chosen }
//              chosen: for a multiple choice card, the option picked (its index), else null
//              grade: 'ok' | 'near' | 'bad' | 'skip'
//              correct: whether it counts as correct (can be flipped by "Count as correct")
//              prev: the verb's pile *before* this answer, so it can be restored
//              prevStreak: the streak before this answer, so "Count as correct" can continue it
//              reported: true once "Count as correct" has sent a report for it
//   streak   { now, best } in a row correct, and the best of this visit (not saved)
//
// Piles live in useProgress; this hook reads them and asks for changes through `setPile`.
// Every answer is also reported through `onAnswer(card, correct, correction)` so points can be recorded, and
// "Count as correct" also sends `onReport(card, typed)` (true if it was sent) so the owner can review the marking.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import language from '@language';
import { makeCard } from '../lib/card.js';
import { drawFromDeck } from '../lib/deck.js';
import { grade, isCorrect } from '../lib/grade.js';

const NO_STREAK = { now: 0, best: 0 };

// A wrong answer comes round again after this many other cards.
const REQUEUE_AFTER = 6;

// `active` is false while the quiz is not on screen (the path page): Enter must then be left to the page's own buttons.
export function useQuiz({ settings, piles, setPile, onAnswer, onReport, active = true }) {
  const deck = useRef([]); // mutable on purpose: it is bookkeeping, not something shown on screen
  const lastVerb = useRef(null);
  const cardCount = useRef(0);

  const [card, setCard] = useState(null);
  const [outcome, setOutcome] = useState(null);
  const [input, setInput] = useState('');
  const [streak, setStreak] = useState(NO_STREAK);

  // `forSettings`/`forPiles` default to the current ones; callers pass new values when they have
  // just changed them and React has not re-rendered yet.
  function nextCard(forSettings = settings, forPiles = piles) {
    const verb = drawFromDeck(deck.current, language.verbs, forSettings, forPiles, lastVerb.current, language.tiers);
    setOutcome(null);
    setInput('');
    if (!verb) {
      setCard(null);
      return;
    }
    lastVerb.current = verb.verb;
    cardCount.current += 1;
    setCard(makeCard(verb, forSettings, cardCount.current, language));
  }

  // Throw the deck away and start again (settings changed, or progress was reset).
  function startOver(forSettings, forPiles) {
    deck.current = [];
    nextCard(forSettings, forPiles);
  }

  // Before first paint, so the first card is there immediately rather than flashing "Nothing here yet".
  useLayoutEffect(() => {
    startOver();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function resetStreak() {
    setStreak(NO_STREAK);
  }

  // Record an answer. `gradeResult` is 'ok' | 'near' | 'bad' | 'skip'; `chosen` the option picked on a multiple choice card.
  function answer(gradeResult, chosen = null) {
    const verb = card.v.verb;
    const correct = isCorrect(gradeResult);
    onAnswer(card, correct);

    setOutcome({ grade: gradeResult, correct, prev: piles[verb], prevStreak: streak.now, chosen });
    setStreak(s => {
      const now = correct ? s.now + 1 : 0;
      return { now, best: Math.max(s.best, now) };
    });

    if (!correct) {
      setPile(verb, 'dont');
      if (!deck.current.some(v => v.verb === verb)) {
        deck.current.splice(Math.min(deck.current.length, REQUEUE_AFTER), 0, card.v);
      }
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
    const verb = card.v.verb;
    onAnswer(card, true, true); // the earlier wrong answer stays in the log; this one earns the points
    const reported = onReport?.(card, input) ?? false; // `input` still holds what was typed
    setOutcome({ ...outcome, correct: true, reported });
    // The wrong answer reset the streak, so put back the one it had before and add this answer to it.
    setStreak(s => {
      const now = outcome.prevStreak + 1;
      return { now, best: Math.max(s.best, now) };
    });
    setPile(verb, outcome.prev ?? null); // back to where it was (or unsorted)
    deck.current = deck.current.filter(v => v.verb !== verb);
  }

  // Enter moves on to the next card once answered, unless a button that does its own thing has focus.
  const answered = outcome !== null;
  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = e => {
      if (e.key !== 'Enter' || !answered) return;
      if (['override', 'reset', 'next'].includes(document.activeElement.id)) return;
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
    setInput, submit, choose, giveUp, countAsCorrect, nextCard, startOver, resetStreak,
  };
}
