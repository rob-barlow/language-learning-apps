// The whole page. It owns the two pieces of state (saved progress and the running quiz)
// and wires them to the components, which are otherwise just markup.

import { useEffect, useMemo, useState } from 'react';
import language from '@language';
import FlashCard from './components/FlashCard.jsx';
import Header from './components/Header.jsx';
import PilesPanel from './components/PilesPanel.jsx';
import RegularVerbs from './components/RegularVerbs.jsx';
import Scoreboard from './components/Scoreboard.jsx';
import Settings from './components/Settings.jsx';
import Stats from './components/Stats.jsx';
import Versus from './components/Versus/Versus.jsx';
import PathPage from './components/Path/PathPage.jsx';
import SittingDone from './components/SittingDone.jsx';
import { codeFromSearch } from './lib/matchLink.js';
import { buildBlocks, frontierIndex, practiceSettings } from './lib/roadmap.js';
import { knowledgeOf, utcToday } from './lib/knowledge.js';
import { planSitting, startRung } from './lib/sitting.js';
import { practiceHash, NEXT_HASH, PATH_HASH } from './lib/route.js';
import { useConfirm } from './components/ConfirmDialog.jsx';
import { useKnowledge } from './hooks/useKnowledge.js';
import { useProgress } from './hooks/useProgress.js';
import { useQuiz } from './hooks/useQuiz.js';
import { useRoute } from './hooks/useRoute.js';
import { useUser } from './hooks/useUser.js';

export default function App() {
  const auth = useUser();
  const confirm = useConfirm();
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  // The 1v1 dialog. A link with ?match=CODE opens it straight away, in that match.
  const [versus, setVersus] = useState(() => {
    const code = codeFromSearch(window.location.search);
    return { open: code !== null, code };
  });
  const knowledge = useKnowledge(auth.user);
  const { settings, piles, points, recordAnswer, reportAnswer, setSettings, setPile, clearPiles, saveFailed, syncCount } = useProgress(auth.user, knowledge);
  const route = useRoute();
  // What is asked: "Practise next" is a planned sitting, always guided; a block of the path asks exactly its ranks; free
  // practice follows the player's own settings. Guided questions are meaning questions, so not in conjugation mode.
  const effective = route.next
    ? { ...settings, mode: 'meaning', pile: 'all', guided: true }
    : practiceSettings({ ...settings, guided: settings.guided && settings.mode !== 'conj' }, route.range);
  const quiz = useQuiz({
    settings: effective,
    piles,
    setPile,
    onAnswer: recordAnswer,
    onReport: reportAnswer,
    active: route.page === 'practice',
    startRungOf: verb => startRung(knowledgeOf(knowledge.knowledge, verb).shown),
  });

  const blocks = useMemo(() => buildBlocks(language.verbs, knowledge.knowledge), [knowledge.knowledge]);
  const frontier = frontierIndex(blocks);
  const practising = route.range && blocks.find(b => b.from === route.range.from && b.to === route.range.to);
  const plan = () => planSitting({ verbs: language.verbs, knowledge: knowledge.knowledge, blocks, frontier, today: utcToday() });
  // what "Practise next" would hold, shown on the path page
  const nextPlan = useMemo(plan, [blocks]); // eslint-disable-line react-hooks/exhaustive-deps

  // Going to another page, block or sitting starts what is now being asked. A sitting is planned from the levels as
  // they are then, so a signed-in player waits for their history to arrive.
  useEffect(() => {
    if (route.page !== 'practice') return;
    if (route.next) {
      if (knowledge.ready) quiz.startSitting(plan(), effective);
    } else {
      quiz.startOver(effective, piles);
    }
  }, [route.key, knowledge.ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // When the account's piles replace the ones loaded from this browser, the deck may be out of date.
  useEffect(() => {
    if (syncCount > 0) quiz.startOver(effective, piles);
  }, [syncCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // Any setting changes which verbs are in play, so start a fresh deck with the new value.
  function changeSetting(key, value) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    quiz.startOver(practiceSettings({ ...next, guided: next.guided && next.mode !== 'conj' }, route.range), piles);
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

  async function resetProgress() {
    if (!(await confirm({ title: 'Reset all learning progress?', confirmLabel: 'Reset', danger: true }))) return;
    clearPiles();
    quiz.resetStreak();
    quiz.startOver(effective, {});
  }

  if (!language.verbs.length) {
    return <main><p>Could not load verb data.</p></main>;
  }

  return (
    <main>
      <Header
        auth={auth}
        onOpenScoreboard={() => setScoreboardOpen(true)}
        onOpenVersus={() => setVersus({ open: true, code: null })}
      />
      {scoreboardOpen && <Scoreboard user={auth.user} initialLang={language.code} onClose={() => setScoreboardOpen(false)} />}
      {versus.open && <Versus auth={auth} code={versus.code} onCode={startMatch} onClose={closeVersus} />}
      {route.page === 'path' ? (
        <PathPage
          blocks={blocks}
          frontier={frontier}
          plan={nextPlan}
          points={points}
          onPractise={range => route.go(practiceHash(range))}
          onPractiseNext={() => route.go(NEXT_HASH)}
          onFreePractice={() => route.go(practiceHash(null))}
          onClaim={knowledge.claim}
          onUnclaim={knowledge.unclaim}
        />
      ) : (
        <>
          <div className="crumb">
            <a href={PATH_HASH}>← Your path</a>
            {route.next && quiz.sitting && !quiz.sitting.over && (
              <span>Sitting: <b>{quiz.sitting.done}</b> of {quiz.sitting.total} verbs done</span>
            )}
            {route.range && (
              <span>
                Practising <b>{route.range.from}–{route.range.to}</b>{practising ? ` · ${practising.percent}%` : ''}
              </span>
            )}
          </div>
          {route.next ? (
            !knowledge.ready ? <p className="sub">Loading your progress…</p> : quiz.sitting?.over ? (
              <SittingDone
                sitting={quiz.sitting}
                onAnother={() => quiz.startSitting(plan(), effective)}
                onPath={() => route.go(PATH_HASH)}
              />
            ) : (
              <>
                <Stats streak={quiz.streak} piles={piles} points={points} saveFailed={saveFailed} onReset={resetProgress} />
                <FlashCard quiz={quiz} setPile={setPile} />
              </>
            )
          ) : (
            <>
              <Settings
                settings={settings}
                onChange={changeSetting}
                range={route.range}
                onChooseVerbs={() => route.go(practiceHash(null))}
              />
              <Stats streak={quiz.streak} piles={piles} points={points} saveFailed={saveFailed} onReset={resetProgress} />
              <FlashCard quiz={quiz} setPile={setPile} />
              <PilesPanel piles={piles} setPile={setPile} />
              {/* the tables are for learning conjugation, so only in that mode */}
              {settings.mode === 'conj' && !route.range && <RegularVerbs />}
            </>
          )}
        </>
      )}
      <p className="foot">
        {`Tip: press Enter to check, Enter again for the next card. Accents are optional — a missing accent is marked "nearly". ${language.credit}`}
      </p>
    </main>
  );
}
