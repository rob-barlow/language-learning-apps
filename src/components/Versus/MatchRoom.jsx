// A match you are in: connecting, the waiting room (the invite link), being turned away, and the race itself.

import { useEffect, useState } from 'react';
import language from '@language';
import { useMatch, useNow } from '../../hooks/useMatch.js';
import { LANGUAGES } from '../../lib/constants.js';
import { matchLink } from '../../lib/matchLink.js';
import { headToHead, seatNames, winsText } from '../../lib/matchState.js';
import { modeOf, timeOf } from '../../lib/versus.js';
import Race from './Race.jsx';

// A person can end up here with the wrong site (a link for another language), too late (full) or in two tabs.
function TurnedAway({ state, code }) {
  if (state.closedBecause === 'replaced') {
    return <p id="vsMessage">This match is open in another tab or window. Close that one, or reload this page to play here instead.</p>;
  }
  const other = LANGUAGES.find(l => l.code === state.errorLang);
  if (other) {
    return (
      <p id="vsMessage">
        This is a {other.name} match. <a href={matchLink(code, other.host)}>Open it on the {other.name} site</a>.
      </p>
    );
  }
  return <p id="vsMessage" className="sb-error">{state.error ?? 'The connection to the match was lost.'}</p>;
}

// Both players are in the room: who is ready, and the button. The race starts when the second one presses it.
function ReadyUp({ state, setReady }) {
  const [me, them] = seatNames(state);
  const record = headToHead(state); // how many games each has won against the other (null until the server says)
  const row = (name, ready, id, wins) => (
    <li>
      <span>
        {name}
        {record && <small className="vs-wins">{winsText(wins)}</small>}
      </span>
      <b id={id} className={ready ? 'vs-ready on' : 'vs-ready'}>{ready ? 'Ready' : 'Not ready'}</b>
    </li>
  );
  return (
    <>
      <ul className="vs-players">
        {row(me, state.ready.you, 'readyYou', record?.you)}
        {row(them, state.ready.them, 'readyThem', record?.them)}
      </ul>
      {record?.drawsText && <p id="headToHead" className="vs-draws">{record.drawsText}</p>}
      <button type="button" id="readyBtn" className={state.ready.you ? 'ghost vs-ready-btn' : 'vs-ready-btn'} onClick={() => setReady(!state.ready.you)}>
        {state.ready.you ? 'Not ready' : "I'm ready"}
      </button>
      <p className="sb-hint">The race starts when you are both ready. You are playing {language.name} {modeOf(state.settings).playing} for {timeOf(state.settings).label}.</p>
    </>
  );
}

function Waiting({ state, code, setReady }) {
  const [copied, setCopied] = useState(false);
  const link = matchLink(code, window.location);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      document.getElementById('matchLink').select(); // no clipboard access: leave it selected to copy by hand
    }
  }

  // Someone is in the guest seat (or you are the guest): no more inviting, time to get ready.
  if (state.names[1] !== null) return <ReadyUp state={state} setReady={setReady} />;
  return (
    <>
      <p id="vsMessage">Send this link to your opponent, then wait here. When they have opened it, you both press Ready.</p>
      <div className="sb-name-row">
        <input id="matchLink" type="text" readOnly value={link} onFocus={e => e.target.select()} aria-label="Invite link" />
        <button type="button" id="copyLink" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <p className="vs-code-line">
        Or give them the code: <b id="matchCode" className="vs-code">{code}</b>. They can type it after choosing "Join a match" in the 1v1 box.
      </p>
      <p className="sb-hint">Waiting for your opponent… You are playing {language.name} {modeOf(state.settings).playing} for {timeOf(state.settings).label}.</p>
    </>
  );
}

export default function MatchRoom({ code, onBusy, onOver, onCanGoBack, onLeave, forfeitRef }) {
  const { state, answer, setReady, leave } = useMatch(code);
  // Lets the dialog tell the server we are leaving, once the player has confirmed it.
  useEffect(() => {
    forfeitRef.current = leave;
    return () => { forfeitRef.current = null; };
  }, [leave, forfeitRef]);
  const underway = state.phase === 'playing' || state.phase === 'sudden_death';
  const now = useNow(state.phase !== null && state.phase !== 'waiting' && state.phase !== 'finished');

  // Tell the dialog when leaving would forfeit the match, so it can ask first. Not once the server has closed
  // the connection (the match was cancelled, or replaced in another tab): there is nothing left to forfeit.
  const inProgress = underway && state.connection !== 'closed';
  useEffect(() => {
    onBusy(inProgress);
    return () => onBusy(false);
  }, [inProgress]); // eslint-disable-line react-hooks/exhaustive-deps

  // And when nothing is left to lose (the result is showing, or the server closed it): a click outside may close it.
  const over = state.phase === 'finished' || state.connection === 'closed';
  useEffect(() => {
    onOver(over);
    return () => onOver(false);
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  // The host, still alone in the waiting room, may go Back to the settings (the dialog shows the button in its header).
  const canGoBack = state.phase === 'waiting' && state.you === 1 && state.names[1] === null && state.connection !== 'closed';
  useEffect(() => {
    onCanGoBack(canGoBack);
    return () => onCanGoBack(false);
  }, [canGoBack]); // eslint-disable-line react-hooks/exhaustive-deps

  // A match that ended and was closed behind the result (someone left) keeps showing the result.
  if (state.connection === 'closed' && state.phase !== 'finished') return <TurnedAway state={state} code={code} />;
  if (state.phase === null) return <p id="vsMessage">Connecting…</p>;
  return (
    <>
      {state.connection === 'connecting' && <p className="sb-hint" role="status">Reconnecting…</p>}
      {state.phase === 'waiting'
        ? <Waiting state={state} code={code} setReady={setReady} />
        : <Race key={state.startAt} state={state} answer={answer} setReady={setReady} now={now} onBack={onLeave} />}
    </>
  );
}
