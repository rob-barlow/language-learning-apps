// A match you are in: connecting, the waiting room (the invite link), being turned away, and (for now) a plain
// stand-in for the race itself. The real race screen, tug of war and result replace RaceStandIn in the next step.

import { useEffect, useState } from 'react';
import language from '@language';
import { useMatch, useNow } from '../../hooks/useMatch.js';
import { LANGUAGES } from '../../lib/constants.js';
import { matchLink } from '../../lib/matchLink.js';
import { view } from '../../lib/matchState.js';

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
      <p className="sb-hint">Waiting for your opponent… You are playing {language.name} verbs.</p>
    </>
  );
}

// Temporary: shows that the match is running, from the player's own state. Replaced by the race screen next.
function RaceStandIn({ state, now }) {
  const v = view(state, now);
  const [mine, theirs] = state.you === 1 ? state.names : [state.names[1], state.names[0]];
  return (
    <div id="raceStandIn">
      <p>{mine} <b>{state.scores.you}</b> – <b>{state.scores.them}</b> {theirs}</p>
      {v.countdown !== null && <p id="vsCountdown">{v.countdown}</p>}
      {v.secondsLeft !== null && <p id="vsTimer">{v.secondsLeft} s</p>}
      {v.suddenDeath && <p>Sudden death: the next correct answer wins.</p>}
      {v.finished && <p id="vsResult">{{ win: 'You won!', lose: 'You lost.', draw: 'A draw.' }[state.result]}</p>}
    </div>
  );
}

export default function MatchRoom({ code, onBusy }) {
  const { state } = useMatch(code);
  const underway = state.phase === 'playing' || state.phase === 'sudden_death';
  const now = useNow(state.phase !== null && state.phase !== 'waiting' && state.phase !== 'finished');

  // Tell the dialog when leaving would forfeit the match, so it can ask first.
  useEffect(() => {
    onBusy(underway);
    return () => onBusy(false);
  }, [underway]); // eslint-disable-line react-hooks/exhaustive-deps

  if (state.connection === 'closed') return <TurnedAway state={state} code={code} />;
  if (state.phase === null) return <p id="vsMessage">Connecting…</p>;
  return (
    <>
      {state.connection === 'connecting' && <p className="sb-hint" role="status">Reconnecting…</p>}
      {state.phase === 'waiting' ? <Waiting state={state} code={code} /> : <RaceStandIn state={state} now={now} />}
    </>
  );
}
