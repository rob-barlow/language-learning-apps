// The 1v1 dialog: sign in, or host / join a match (a first screen asks which), or be in one. Which of those depends on whether you are signed in
// and whether there is a match code (from `?match=CODE` in the link, or from creating one here).
// `auth` is { loaded, user } from useUser. `code` and `onCode` are owned by App so the address bar can follow.

import { useEffect, useRef, useState } from 'react';
import { AUTH_URL, signInUrl } from '../../hooks/useUser.js';
import { api } from '../../lib/api.js';
import CreateMatch from './CreateMatch.jsx';
import { useConfirm } from '../ConfirmDialog.jsx';
import JoinMatch from './JoinMatch.jsx';
import MatchRoom from './MatchRoom.jsx';

const LEAVE_WARNING = { title: 'Leave the match?', message: 'You will lose this match.', confirmLabel: 'Leave', cancelLabel: 'Stay', danger: true };

export default function Versus({ auth, code, onCode, onClose }) {
  const dialog = useRef(null);
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false); // true while a race is being run: leaving now forfeits it
  const [canGoBack, setCanGoBack] = useState(false); // true while the host waits alone: Back closes the match
  const [over, setOver] = useState(false); // true once the match has ended (or was closed by the server)
  const forfeit = useRef(null); // set by the match room: tells the server we are leaving
  const [choice, setChoice] = useState(null); // before a match: null (asking), 'host' or 'join'
  const [hostSettings, setHostSettings] = useState(null); // what the host last picked, kept for coming Back to it

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  // During a race, leaving forfeits it, so ask first. (The dialog may be gone by the time the answer comes.)
  const leave = async () => {
    if (busy && !(await confirm(LEAVE_WARNING))) return;
    if (busy) forfeit.current?.(); // the opponent is told, and wins
    dialog.current?.close();
  };

  // Back from the waiting room to the settings: the match is closed first, so its link leads nowhere. If a guest has
  // just joined (409) it is a real match now, so stay. Any other problem still goes back: creating the next match
  // cancels this one anyway.
  async function backToSettings() {
    try {
      await api.cancelMatch(code);
    } catch (err) {
      if (err.status === 409) return;
    }
    onCode(null);
  }

  let body;
  if (!AUTH_URL) body = <p id="vsMessage">Sign-in is not set up here, so 1v1 matches are not available.</p>;
  else if (!auth.loaded) body = <p id="vsMessage">Checking your sign-in…</p>;
  else if (!auth.user) {
    body = (
      <p id="vsMessage">
        <a id="vsSignIn" href={signInUrl()}>Sign in</a> {code ? 'to join this match.' : 'to challenge a friend to a 1v1 race.'}
      </p>
    );
  } else if (code) body = <MatchRoom code={code} onBusy={setBusy} onOver={setOver} onCanGoBack={setCanGoBack} onLeave={leave} forfeitRef={forfeit} />;
  else {
    body = (
      <>
        {choice === null ? (
          <div className="vs-choose">
            <button type="button" id="chooseHost" onClick={() => setChoice('host')}>
              <b>Host a match</b>
              <span>Pick the verbs and send a friend the link.</span>
            </button>
            <button type="button" id="chooseJoin" onClick={() => setChoice('join')}>
              <b>Join a match</b>
              <span>Enter the code or link a friend gave you.</span>
            </button>
          </div>
        ) : (
          // Each form ends with a row of "Back" and its own main button.
          choice === 'host' ? <CreateMatch initial={hostSettings} onCreated={(newCode, settings) => { setHostSettings(settings); onCode(newCode); }} onBack={() => setChoice(null)} />
            : <JoinMatch onJoin={onCode} onBack={() => setChoice(null)} />
        )}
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
        {/* Back, to the left of the title, only while the host waits alone for an opponent */}
        {canGoBack && <button type="button" className="ghost vs-back" id="vsBackToSettings" onClick={backToSettings}>← Back</button>}
        <h2>{choice === 'host' && !code ? 'Host a match' : choice === 'join' && !code ? 'Join a match' : '1v1 race'}</h2>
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
