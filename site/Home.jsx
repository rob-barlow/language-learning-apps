// The page at languages.robdev.uk: links to every language site, plus sign-in and the scoreboard (the same
// components the sites use). The list of languages is src/lib/constants.js, so adding a language there adds a card.

import { useState } from 'react';
import Profile from '../src/components/Profile.jsx';
import ThemeSwitch from '../src/components/ThemeSwitch.jsx';
import Scoreboard from '../src/components/Scoreboard.jsx';
import { useUser } from '../src/hooks/useUser.js';
import { LANGUAGES } from '../src/lib/constants.js';

export default function Home() {
  const auth = useUser();
  const [scoreboardOpen, setScoreboardOpen] = useState(false);

  return (
    <main className="home">
      <header className="top">
        <div className="topin">
          <h1>Verb flashcards</h1>
          <div className="topright">
            <Profile auth={auth} />
            <ThemeSwitch />
          </div>
        </div>
      </header>
      <p className="intro">Learn the most common verbs, and race a friend. Pick a language.</p>
      <nav className="langs" aria-label="Languages">
        {LANGUAGES.map(l => (
          <a key={l.code} className="lang" href={`https://${l.host}/`}>
            <div><b>{l.name}</b><br /><span>{l.host}</span></div>
          </a>
        ))}
      </nav>
      <p className="home-note">One account works on every site.</p>
      {scoreboardOpen && <Scoreboard user={auth.user} initialLang="all" onClose={() => setScoreboardOpen(false)} />}
    </main>
  );
}
