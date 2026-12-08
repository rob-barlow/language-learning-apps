// The 1v1 dialog: sign in, or create a match, or be in one. Which of those depends on whether you are signed in
// and whether there is a match code (from `?match=CODE` in the link, or from creating one here).
// `auth` is { loaded, user } from useUser. `code` and `onCode` are owned by App so the address bar can follow.

import { useEffect, useRef, useState } from 'react';
import { AUTH_URL, signInUrl } from '../../hooks/useUser.js';
import CreateMatch from './CreateMatch.jsx';
import { useConfirm } from '../ConfirmDialog.jsx';
import JoinMatch from './JoinMatch.jsx';
import MatchRoom from './MatchRoom.jsx';

const LEAVE_WARNING = { title: 'Leave the match?', message: 'You will lose it.', confirmLabel: 'Leave', cancelLabel: 'Stay', danger: true };

export default function Versus({ auth, code, onCode, onClose }) {
  const dialog = useRef(null);
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false); // true while a race is being run: leaving now forfeits it
  const [over, setOver] = useState(false); // true once the match has ended (or was closed by the server)

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  // During a race, leaving forfeits it, so ask first. (The dialog may be gone by the time the answer comes.)
  const leave = async () => {
    if (!busy || (await confirm(LEAVE_WARNING))) dialog.current?.close();
  };

  let body;
  if (!AUTH_URL) body = <p id="vsMessage">Sign-in is not set up here, so 1v1 matches are not available.</p>;
  else if (!auth.loaded) body = <p id="vsMessage">Checking your sign-in…</p>;
  else if (!auth.user) {
    body = (
      <p id="vsMessage">
        <a id="vsSignIn" href={signInUrl()}>Sign in</a> {code ? 'to join this match.' : 'to challenge a friend to a 1v1 race.'}
      </p>
    );
  } else if (code) body = <MatchRoom code={code} onBusy={setBusy} onOver={setOver} onLeave={leave} />;
  else {
    body = (
      <>
        <CreateMatch onCreated={onCode} />
        <JoinMatch onJoin={onCode} />
      </>
    );
  }

  return (
    <dialog
      ref={dialog}
      className="scoreboard versus"
      id="versus"
      onClose={onClose} // Esc, the Close button and a click outside all end up here
      onCancel={e => busy && (e.preventDefault(), leave())} // Esc: during a race, ask first instead of closing
      // A stray click outside must not end a match you are in (a slip would forfeit it), so only the pre-match
      // screens and a match that is over close that way. During one use the Leave button or the cross.
      onClick={e => e.target === dialog.current && (!code || over) && leave()}
    >
      <div className="sb-head">
        <h2>1v1 race</h2>
        {/* "Leave" while a race is on (it forfeits it); once it is over, or before it starts, a plain cross. */}
        {code && busy ? (
          <button type="button" className="ghost" onClick={leave}>Leave</button>
        ) : code ? (
          <button type="button" className="ghost cross" onClick={leave} aria-label="Close" title="Close">✕</button>
        ) : (
          <button type="button" className="ghost" onClick={leave}>Close</button>
        )}
      </div>
      {body}
    </dialog>
  );
}
