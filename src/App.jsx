// The whole page. It owns the two pieces of state (saved progress and the running quiz)
// and wires them to the components, which are otherwise just markup.

import { useEffect, useState } from 'react';
import language from '@language';
import FlashCard from './components/FlashCard.jsx';
import Header from './components/Header.jsx';
import PilesPanel from './components/PilesPanel.jsx';
import RegularVerbs from './components/RegularVerbs.jsx';
import Scoreboard from './components/Scoreboard.jsx';
import Settings from './components/Settings.jsx';
import Stats from './components/Stats.jsx';
import Versus from './components/Versus/Versus.jsx';
import { codeFromSearch } from './lib/matchLink.js';
import { useConfirm } from './components/ConfirmDialog.jsx';
import { useKnowledge } from './hooks/useKnowledge.js';
import { useProgress } from './hooks/useProgress.js';
import { useQuiz } from './hooks/useQuiz.js';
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
  const quiz = useQuiz({ settings, piles, setPile, onAnswer: recordAnswer, onReport: reportAnswer });

  // When the account's piles replace the ones loaded from this browser, the deck may be out of date.
  useEffect(() => {
    if (syncCount > 0) quiz.startOver(settings, piles);
  }, [syncCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // Any setting changes which verbs are in play, so start a fresh deck with the new value.
  function changeSetting(key, value) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    quiz.startOver(next, piles);
  }

  // Keep the address bar in step with the match, so refreshing rejoins it and the page address is the invite.
  // `code` is null when the host goes Back from the waiting room to the settings: no match then, the dialog stays open.
  function startMatch(code) {
    window.history.replaceState(null, '', code ? `?match=${code}` : window.location.pathname);
    setVersus({ open: true, code });
  }

  function closeVersus() {
    window.history.replaceState(null, '', window.location.pathname);
    setVersus({ open: false, code: null });
  }

  async function resetProgress() {
    if (!(await confirm({ title: 'Reset all learning progress?', confirmLabel: 'Reset', danger: true }))) return;
    clearPiles();
    quiz.resetStreak();
    quiz.startOver(settings, {});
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
      <Settings settings={settings} onChange={changeSetting} />
      <Stats streak={quiz.streak} piles={piles} points={points} saveFailed={saveFailed} onReset={resetProgress} />
      <FlashCard quiz={quiz} setPile={setPile} />
      <PilesPanel piles={piles} setPile={setPile} />
      {/* the tables are for learning conjugation, so only in that mode */}
      {settings.mode === 'conj' && <RegularVerbs />}
      <p className="foot">
        {`Tip: press Enter to check, Enter again for the next card. Accents are optional — a missing accent is marked "nearly". ${language.credit}`}
      </p>
    </main>
  );
}
