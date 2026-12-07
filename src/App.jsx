// The whole page. It owns the two pieces of state (saved progress and the running quiz)
// and wires them to the components, which are otherwise just markup.

import { useEffect, useState } from 'react';
import language from '@language';
import FlashCard from './components/FlashCard.jsx';
import Header from './components/Header.jsx';
import PilesPanel from './components/PilesPanel.jsx';
import Scoreboard from './components/Scoreboard.jsx';
import Settings from './components/Settings.jsx';
import Stats from './components/Stats.jsx';
import { useProgress } from './hooks/useProgress.js';
import { useQuiz } from './hooks/useQuiz.js';
import { useUser } from './hooks/useUser.js';

export default function App() {
  const auth = useUser();
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const { settings, piles, points, recordAnswer, setSettings, setPile, clearPiles, saveFailed, syncCount } = useProgress(auth.user);
  const quiz = useQuiz({ settings, piles, setPile, onAnswer: recordAnswer });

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

  function resetProgress() {
    if (!confirm('Reset all learning progress?')) return;
    clearPiles();
    quiz.resetSession();
    quiz.startOver(settings, {});
  }

  if (!language.verbs.length) {
    return <main><p>Could not load verb data.</p></main>;
  }

  return (
    <main>
      <Header auth={auth} onOpenScoreboard={() => setScoreboardOpen(true)} />
      {scoreboardOpen && <Scoreboard user={auth.user} onClose={() => setScoreboardOpen(false)} />}
      <Settings settings={settings} onChange={changeSetting} />
      <Stats session={quiz.session} piles={piles} points={points} saveFailed={saveFailed} onReset={resetProgress} />
      <FlashCard quiz={quiz} setPile={setPile} />
      <PilesPanel piles={piles} setPile={setPile} />
      <p className="foot">
        {`Tip: press Enter to check, Enter again for the next card. Accents are optional — a missing accent is marked "nearly". ${language.credit}`}
      </p>
    </main>
  );
}
