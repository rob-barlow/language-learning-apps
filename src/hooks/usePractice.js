// Running a practice page: what is asked (free practice, a block, "Practise next" or a vocab test), the quiz that asks it,
// and starting it again whenever the address changes. The page itself is components/Practice/PracticePage.jsx.
//
// This is called from App, not from the page, so the quiz (and the streak with it) outlives going to another page and back.

import { useEffect, useRef, useState } from 'react';
import { knowledgeOf } from '../lib/knowledge.js';
import { KNOWN } from '../lib/knowledgeSettings.js';
import { practiceSettings } from '../lib/roadmap.js';
import { startRung } from '../lib/sitting.js';
import { rangeKey, stageToTake, testItems } from '../lib/vocabTest.js';
import { useQuiz } from './useQuiz.js';

// `deck` is the word deck being practised (src/decks/), `route` the parsed address (lib/route.js), `knowledge` the useKnowledge result, `roadmap` the useRoadmap result and
// `tests` the useTestPasses result. `progress` is the useProgress result: its answers and settings.
export function usePractice({ deck, route, knowledge, roadmap, tests, progress }) {
  const { settings, setSettings, recordAnswer, reportAnswer } = progress;
  const [stage, setStage] = useState(1); // the stage of the vocab test being taken

  // The player's own settings for free practice or a block of the path. Guided questions are meaning questions, so not in
  // conjugation mode; a block asks exactly its ranks.
  const ownSettings = s => practiceSettings({ ...s, guided: s.guided && s.mode !== 'conj' }, route.range);
  // What is asked: "Practise next" is a planned sitting, always guided; otherwise the player's settings.
  const effective = route.next ? { ...settings, mode: 'meaning', hideKnown: false, guided: true } : ownSettings(settings);

  const quiz = useQuiz({
    deck,
    settings: effective,
    isKnown: item => knowledgeOf(knowledge.knowledge, deck.keyOf(item)).shown >= KNOWN,
    onAnswer: recordAnswer,
    onReport: reportAnswer,
    active: route.page === 'practice',
    startRungOf: key => startRung(knowledgeOf(knowledge.knowledge, key).shown),
  });

  const plan = () => (route.range ? roadmap.blockPlan(route.range) : roadmap.planWithin(route.within));
  const startSitting = () => quiz.startSitting(plan(), effective);

  // A vocab test: every verb of the range once at the stage's rung (lib/vocabTest.js). It starts at the first stage not
  // yet passed, or at the one asked for ("Stage 2" on the result screen).
  const testStarted = useRef(null); // the address the running test was started for
  const beginTest = at => {
    setStage(at);
    quiz.startTest(testItems(deck.items, route.test, at), effective);
  };

  // Going to another page, block or sitting starts what is now being asked. A sitting is planned from the levels as
  // they are then, so a signed-in player waits for their history to arrive.
  useEffect(() => {
    if (route.page !== 'practice') return;
    if (route.test) {
      // a test does not wait for the history, so it must not start over when that arrives
      if (testStarted.current !== route.key) beginTest(stageToTake(tests.passes[rangeKey(route.test)]));
      testStarted.current = route.key;
    } else if (route.next || route.range) {
      if (knowledge.ready) startSitting();
    } else {
      quiz.startOver(effective);
    }
  }, [route.key, knowledge.ready, deck.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // A passed stage is kept once, when the test ends with every verb right.
  const passRecorded = useRef(false);
  useEffect(() => {
    const over = route.test && quiz.sitting?.over && quiz.sitting.results?.length > 0;
    if (!over) { passRecorded.current = false; return; }
    if (!passRecorded.current && quiz.sitting.results.every(r => r.correct)) tests.pass(route.test, stage);
    passRecorded.current = true;
  }, [quiz.sitting]); // eslint-disable-line react-hooks/exhaustive-deps

  // Any setting changes which verbs are in play, so start a fresh deck with the new value.
  function changeSetting(key, value) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    quiz.startOver(ownSettings(next));
  }

  return { deck, quiz, stage, beginTest, startSitting, changeSetting };
}
