// A match you are in: connecting, the waiting room (the invite link), being turned away, and the race itself.

import { useEffect, useState } from 'react';
import language from '@language';
import { useMatch, useNow } from '../../hooks/useMatch.js';
import { LANGUAGES } from '../../lib/constants.js';
import { matchLink } from '../../lib/matchLink.js';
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

function Waiting({ state, code }) {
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

  // The guest has arrived before the host's connection: nothing to share, just wait.
  if (state.you === 2) return <p id="vsMessage">Waiting for {state.names[0]} to connect…</p>;
  return (
    <>
      <p id="vsMessage">Send this link to your opponent, then wait here. The match starts as soon as they open it.</p>
      <div className="sb-name-row">
        <input id="matchLink" type="text" readOnly value={link} onFocus={e => e.target.select()} aria-label="Invite link" />
        <button type="button" id="copyLink" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <p className="vs-code-line">
        Or give them the code: <b id="matchCode" className="vs-code">{code}</b>. They can type it under "Join a friend's match" in the 1v1 box.
      </p>
      <p className="sb-hint">Waiting for your opponent… You are playing {language.name} verbs.</p>
    </>
  );
}

export default function MatchRoom({ code, onBusy, onOver, onLeave }) {
  const { state, answer } = useMatch(code);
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

  if (state.connection === 'closed') return <TurnedAway state={state} code={code} />;
  if (state.phase === null) return <p id="vsMessage">Connecting…</p>;
  return (
    <>
      {state.connection === 'connecting' && <p className="sb-hint" role="status">Reconnecting…</p>}
      {state.phase === 'waiting' ? <Waiting state={state} code={code} /> : <Race state={state} answer={answer} now={now} onBack={onLeave} />}
    </>
  );
}
