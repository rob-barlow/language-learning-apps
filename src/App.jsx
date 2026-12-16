// The whole page. It owns the two pieces of state (saved progress and the running quiz)
// and wires them to the components, which are otherwise just markup.

import { useEffect, useMemo, useRef, useState } from 'react';
import language from '@language';
import FlashCard from './components/FlashCard.jsx';
import Header from './components/Header.jsx';
import RegularVerbs from './components/RegularVerbs.jsx';
import GamesPage from './components/GamesPage.jsx';
import ProgressPage from './components/Progress/ProgressPage.jsx';
import Scoreboard from './components/Scoreboard.jsx';
import Settings from './components/Settings.jsx';
import Stats from './components/Stats.jsx';
import Versus from './components/Versus/Versus.jsx';
import PathPage from './components/Path/PathPage.jsx';
import GroupPage from './components/Path/GroupPage.jsx';
import SittingDone from './components/SittingDone.jsx';
import { codeFromSearch } from './lib/matchLink.js';
import { buildBlocks, buildGroups, frontierIndex, groupsShown, practiceSettings, scopeTo } from './lib/roadmap.js';
import { knowledgeOf, utcToday } from './lib/knowledge.js';
import { KNOWN } from './lib/knowledgeSettings.js';
import { STEPS, dueCount, planSitting, startRung } from './lib/sitting.js';
import { STAGES, stageText, stageToTake, testItems, rangeKey } from './lib/vocabTest.js';
import { useTestPasses } from './hooks/useTestPasses.js';
import TestDone from './components/TestDone.jsx';
import { practiceHash, nextHash, testHash, groupHash, PATH_HASH } from './lib/route.js';
import { useKnowledge } from './hooks/useKnowledge.js';
import { useProgress } from './hooks/useProgress.js';
import { useQuiz } from './hooks/useQuiz.js';
import { useRoute } from './hooks/useRoute.js';
import { useUser } from './hooks/useUser.js';

export default function App() {
  const auth = useUser();
  // The 1v1 dialog. A link with ?match=CODE opens it straight away, in that match.
  const [versus, setVersus] = useState(() => {
    const code = codeFromSearch(window.location.search);
    return { open: code !== null, code };
  });
  const knowledge = useKnowledge(auth.user);
  const { settings, points, recordAnswer, reportAnswer, setSettings, saveFailed } = useProgress(auth.user, knowledge);
  const route = useRoute();
  const tests = useTestPasses();
  const [stage, setStage] = useState(1); // the stage of the vocab test being taken
  // What is asked: "Practise next" is a planned sitting, always guided; a block of the path asks exactly its ranks; free
  // practice follows the player's own settings. Guided questions are meaning questions, so not in conjugation mode.
  const effective = route.next
    ? { ...settings, mode: 'meaning', hideKnown: false, guided: true }
    : practiceSettings({ ...settings, guided: settings.guided && settings.mode !== 'conj' }, route.range);
  const quiz = useQuiz({
    settings: effective,
    isKnown: verb => knowledgeOf(knowledge.knowledge, verb).shown >= KNOWN,
    onAnswer: recordAnswer,
    onReport: reportAnswer,
    active: route.page === 'practice',
    startRungOf: verb => startRung(knowledgeOf(knowledge.knowledge, verb).shown),
  });

  const blocks = useMemo(() => buildBlocks(language.verbs, knowledge.knowledge), [knowledge.knowledge]);
  const frontier = frontierIndex(blocks);
  const cardLevel = quiz.card ? knowledgeOf(knowledge.knowledge, quiz.card.v.verb) : null;
  const groups = useMemo(() => buildGroups(blocks), [blocks]);
  // The plan for a sitting, over the whole path or, for a group of 100 from "View all", only that group's verbs and blocks.
  const planWithin = within => planSitting({ ...scopeTo(language.verbs, blocks, within), knowledge: knowledge.knowledge, today: utcToday() });
  // A block of the path is a sitting too: exactly its verbs, each starting at the ladder step its level suggests, and the
  // session ends when every one is right at the top step (step 4, typed English into the language).
  const blockPlan = range => (blocks.find(b => b.from === range.from && b.to === range.to)?.verbs ?? [])
    .map(m => ({ verb: m.verb, rung: startRung(m.shown), kind: 'block' }));
  // how many verbs of a group of 100 ({ from, to }) are due for a review
  const dueOf = group => dueCount(language.verbs.filter(v => v.rank >= group.from && v.rank <= group.to), knowledge.knowledge, utcToday());
  const plan = () => (route.range ? blockPlan(route.range) : planWithin(route.within));
  // A vocab test: every verb of the range once at the stage's rung (lib/vocabTest.js). It starts at the first stage not
  // yet passed, or at the one asked for ("Stage 2" on the result screen).
  const testStarted = useRef(null); // the address the running test was started for
  const beginTest = at => {
    setStage(at);
    quiz.startTest(testItems(language.verbs, route.test, at), effective);
  };
  // the bar shown while practising: the block asked, the group of a group sitting, or the current block for a sitting;
  // none in free practice
  const shownBlock = route.range
    ? blocks.find(b => b.from === route.range.from && b.to === route.range.to)
    : route.within ? groups.find(g => g.from === route.within.from && g.to === route.within.to)
    : route.next ? blocks[frontier] : null;
  // what "Practise next" would hold, shown on the path page
  // (always the whole path's plan, not the page's own: the memo is not redone when a block or group page is left)
  const nextPlan = useMemo(() => planWithin(null), [blocks]); // eslint-disable-line react-hooks/exhaustive-deps

  // Going to another page, block or sitting starts what is now being asked. A sitting is planned from the levels as
  // they are then, so a signed-in player waits for their history to arrive.
  useEffect(() => {
    if (route.page !== 'practice') return;
    if (route.test) {
      // a test does not wait for the history, so it must not start over when that arrives
      if (testStarted.current !== route.key) beginTest(stageToTake(tests.passes[rangeKey(route.test)]));
      testStarted.current = route.key;
    } else if (route.next || route.range) {
      if (knowledge.ready) quiz.startSitting(plan(), effective);
    } else {
      quiz.startOver(effective);
    }
  }, [route.key, knowledge.ready]); // eslint-disable-line react-hooks/exhaustive-deps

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
    quiz.startOver(practiceSettings({ ...next, guided: next.guided && next.mode !== 'conj' }, route.range));
  }

  // Keep the address bar in step with the match, so refreshing rejoins it and the page address is the invite.
  // `code` is null when the host goes Back from the waiting room to the settings: no match then, the dialog stays open.
  function startMatch(code) {
    window.history.replaceState(null, '', (code ? `?match=${code}` : window.location.pathname) + window.location.hash);
    setVersus({ open: true, code });
  }

  function closeVersus() {
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    setVersus({ open: false, code: null });
  }

  if (!language.verbs.length) {
    return <main><p>Could not load verb data.</p></main>;
  }

  return (
    <>
      {/* the top bar spans the window, so it sits outside the page column */}
      <Header auth={auth} page={route.page} />
      <main className={route.page === 'progress' ? 'wide' : undefined}>
      {versus.open && <Versus auth={auth} code={versus.code} onCode={startMatch} onClose={closeVersus} />}
      {route.page === 'path' ? (
        <PathPage
          blocks={blocks}
          frontier={frontier}
          plan={nextPlan}
          points={points}
          onPractiseNext={() => route.go(nextHash(null))}
          onOpenGroup={group => route.go(groupHash(group))}
          dueIn={dueOf}
        />
      ) : route.page === 'progress' ? (
        <ProgressPage history={knowledge.history} knowledge={knowledge.knowledge} ready={knowledge.ready} />
      ) : route.page === 'scoreboard' ? (
        <Scoreboard user={auth.user} initialLang={language.code} />
      ) : route.page === 'games' ? (
        <GamesPage onOpenVersus={() => setVersus({ open: true, code: null })} />
      ) : route.page === 'group' ? (
        <GroupPage
          group={groupsShown(groups, frontier).find(g => g.from === route.group.from && g.to === route.group.to && !g.locked) ?? null}
          here={frontier}
          due={dueOf(route.group)}
          passes={tests.passes}
          canPractise={planWithin(route.group).length > 0}
          onPractise={range => route.go(practiceHash(range))}
          onPracticeGroup={() => route.go(nextHash(route.group))}
          onTest={range => route.go(testHash(range))}
        />
      ) : (
        <>
          <div className="crumb">
            {/* where you are: Learn, then what is being practised */}
            <span className="trail">
              <a href={PATH_HASH}>Learn</a>
              <span aria-hidden="true">›</span>
              <b>{route.test ? `Test ${route.test.from}–${route.test.to}` : route.range ? `Vocab ${route.range.from}–${route.range.to}` : route.next ? 'Practise next' : 'Free practice'}</b>
            </span>
            {route.test && quiz.sitting && !quiz.sitting.over && (
              <span>Stage <b>{stage}</b> of {STAGES} · {stageText(stage, language.name)}</span>
            )}
            {route.next && quiz.sitting && !quiz.sitting.over && (
              <span>
                {route.within && <>Vocab <b>{route.within.from}–{route.within.to}</b> · </>}
                Practice session: <b>{quiz.sitting.done}</b> of {quiz.sitting.total} verbs done
              </span>
            )}
          </div>
          {/* Progress while practising: the block or group being worked on, moving as the answers come in (a block has its own bar below) */}
          {shownBlock && !route.range && !quiz.sitting?.over && (
            <div className="quizbar">
              <span>Vocab <b>{shownBlock.from}–{shownBlock.to}</b></span>
              <span className="bar" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={shownBlock.percent}>
                <i style={{ width: `${shownBlock.percent}%` }} />
              </span>
              <b>{shownBlock.percent}%</b>
            </div>
          )}
          {/* a block's session: one bar, filling a little for each step up the ladder by any of its verbs (a right answer adds
              a step, a wrong one takes one off); full when every verb is right at step 4, which ends the session. */}
          {route.range && quiz.sitting?.steps && !quiz.sitting.over && quiz.sitting.total > 0 && (
            <span
              className="bar tall progress"
              role="progressbar"
              aria-label="Progress through the block"
              aria-valuemin={0}
              aria-valuemax={quiz.sitting.total * STEPS}
              aria-valuenow={quiz.sitting.steps.reduce((a, b) => a + b, 0)}
            >
              <i style={{ width: `${(100 * quiz.sitting.steps.reduce((a, b) => a + b, 0)) / (quiz.sitting.total * STEPS)}%` }} />
            </span>
          )}
          {/* a test: one segment per verb, green for right and red for wrong as they are answered */}
          {route.test && quiz.sitting && !quiz.sitting.over && quiz.sitting.total > 0 && (
            <div className="segments" role="progressbar" aria-label="Test progress" aria-valuemin={0} aria-valuemax={quiz.sitting.total} aria-valuenow={quiz.sitting.done}>
              {Array.from({ length: quiz.sitting.total }, (_, i) => {
                const r = quiz.sitting.results?.[i];
                return <i key={i} className={r ? (r.correct ? 'on' : 'bad') : undefined} />;
              })}
            </div>
          )}
          {route.test ? (
            quiz.sitting?.over ? (
              <TestDone
                sitting={quiz.sitting}
                range={route.test}
                stage={stage}
                onAgain={() => beginTest(stage)}
                onNextStage={() => beginTest(Math.min(stage + 1, STAGES))}
                onHome={() => route.go(PATH_HASH)}
              />
            ) : (
              <>
                <Stats streak={quiz.streak} points={points} saveFailed={saveFailed} />
                <FlashCard quiz={quiz} level={cardLevel} onClaim={knowledge.claim} />
              </>
            )
          ) : route.next || route.range ? (
            !knowledge.ready ? <p className="sub">Loading your progress…</p> : quiz.sitting?.over ? (
              <SittingDone
                sitting={quiz.sitting}
                block={route.range}
                onAnother={() => quiz.startSitting(plan(), effective)}
                onPath={() => route.go(PATH_HASH)}
              />
            ) : (
              <>
                <Stats streak={quiz.streak} points={points} saveFailed={saveFailed} />
                <FlashCard quiz={quiz} level={cardLevel} onClaim={knowledge.claim} />
              </>
            )
          ) : (
            <>
              <Settings settings={settings} onChange={changeSetting} />
              <Stats streak={quiz.streak} points={points} saveFailed={saveFailed} />
              <FlashCard quiz={quiz} level={cardLevel} onClaim={knowledge.claim} />
              {/* the tables are for learning conjugation, so only in that mode */}
              {settings.mode === 'conj' && <RegularVerbs />}
            </>
          )}
        </>
      )}
      {/* the data credit stays: the frequency list's licence asks for it */}
      <p className="foot">{language.credit}</p>
      </main>
    </>
  );
}
