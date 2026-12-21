// The account part of the top bar: a button with the signed-in name that opens a small dropdown with Sign out (signed
// out, a plain Sign in link). On a narrow screen it sits inside the menu list instead, already open, since a dropdown inside a dropdown would be awkward on a phone (see style.css).
// `auth` is { loaded, user } from useUser (App owns it so progress syncing can use it too).

import { useEffect, useRef, useState } from 'react';
import { AUTH_URL, signInUrl } from '../hooks/useUser.js';

export default function Profile({ auth: { loaded, user } }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const here = window.location.href; // where the auth service should send people back to

  useEffect(() => {
    if (!open) return undefined;
    const outside = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    const escape = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);

  // Signed out there is nothing to open: just a Sign in link (the dark/light switch lives in the top bar).
  if (!user) {
    return AUTH_URL && loaded ? <div id="auth" className="profile"><a id="signin" className="ptrigger signin" href={signInUrl()}>Sign in</a></div> : null;
  }

  return (
    <div id="auth" className="profile" ref={box}>
      <button type="button" className="ptrigger" aria-expanded={open} aria-haspopup="true" aria-label={`Account: ${user.name}`} onClick={() => setOpen(o => !o)}>
        <span id="who" className="who">{user.name}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 4.5 6 8l3.5-3.5" /></svg>
      </button>
      <div className={open ? 'ppanel open' : 'ppanel'}>
        <div className="pname">{user.name}</div>
        {/* A plain form post, so no cross-site fetch (and no CORS) is needed to sign out. */}
        <form id="signoutForm" method="POST" action={`${AUTH_URL}/logout`}>
          <input type="hidden" name="return_to" id="signoutReturn" value={here} readOnly />
          <button className="pitem" type="submit">Sign out</button>
        </form>
      </div>
    </div>
  );
}
