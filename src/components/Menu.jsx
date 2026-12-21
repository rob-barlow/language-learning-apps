// The places of the site (Learn, Progress, Games, Scoreboard, Free practice) and the sign-in. On a narrow screen they are behind
// the menu button at the top right and close when you pick something, press Escape or tap elsewhere; on a wide screen
// the button is hidden and the same list runs along the top bar, as plain links (see style.css).
// Games and the Scoreboard need the API, so a site without one leaves them out.

import { useEffect, useRef, useState } from 'react';
import Profile from './Profile.jsx';
import ThemeSwitch from './ThemeSwitch.jsx';
import { API_URL } from '../lib/api.js';
import { PATH_HASH, GAMES_HASH, PROGRESS_HASH, SCOREBOARD_HASH, practiceHash } from '../lib/route.js';

export default function Menu({ auth, page }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    const escape = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);

  const item = (href, label, current) => (
    <a href={href} role="menuitem" aria-current={current ? 'page' : undefined} onClick={() => setOpen(false)}>{label}</a>
  );

  return (
    <div className="menuwrap" ref={box}>
      <button type="button" id="menuBtn" className="burger" aria-label="Menu" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(o => !o)}>
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M3 6h16M3 11h16M3 16h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      </button>
      <div className={open ? 'menu open' : 'menu'} role="menu">
        {item(PATH_HASH, 'Learn', page === 'path' || page === 'group')}
        {item(PROGRESS_HASH, 'Progress', page === 'progress')}
        {API_URL && item(GAMES_HASH, 'Games', page === 'games')}
        {API_URL && item(SCOREBOARD_HASH, 'Scoreboard', page === 'scoreboard')}
        {item(practiceHash(null), 'Free practice', window.location.hash === practiceHash(null))}
        <hr />
        {/* On a phone the switch lives here; on a wide screen the one in the top bar is used (see style.css). */}
        <div className="menu-theme"><ThemeSwitch /></div>
        <Profile auth={auth} />
      </div>
    </div>
  );
}
