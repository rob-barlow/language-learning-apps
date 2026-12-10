// Connects the React app to one 1v1 match. Give it the match code (or null for "not in a match") and it returns
//   state    what the match looks like now (see lib/matchState.js)
//   answer   (correct, typed) => boolean: tell the server how the current card went (only right/wrong is sent; `typed`
//            is kept here for the review after the race); false if it isn't allowed right now
//   leave    () => boolean: tell the server we are leaving; during a race that forfeits it
//   setReady (ready) => boolean: "I'm ready" before the race, "I want a rematch" after it (the same button)
// The screen reads time-dependent things (countdown, seconds left) with `view(state, now)` and `useNow`.

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import language from '@language';
import { API_URL } from '../lib/api.js';
import { connectToMatch, socketUrl } from '../lib/match.js';
import { initialMatchState, matchReducer, view } from '../lib/matchState.js';
import { VERSUS } from '../lib/versus.js';

export function useMatch(code) {
  const [state, dispatch] = useReducer(matchReducer, initialMatchState);
  const connection = useRef(null);
  const latest = useRef(state); // the newest state, for answer() without re-creating it on every message
  latest.current = state;
  const lastSentAt = useRef(0);

  useEffect(() => {
    if (!code || !API_URL) return;
    dispatch({ type: 'reset' });
    const link = connectToMatch({
      url: socketUrl(API_URL, code, language.code),
      onMessage: message => dispatch({ ...message, receivedAt: Date.now() }),
      onConnection: event => dispatch({ type: 'connection', ...event }),
    });
    connection.current = link;
    return () => {
      link.close();
      connection.current = null;
    };
  }, [code]);

  const answer = useCallback((correct, typed = '') => {
    const now = Date.now();
    // Two calls in the same instant would both see the same state, so also remember when we last sent.
    if (!view(latest.current, now).canAnswer || now - lastSentAt.current < VERSUS.LOCAL_GAP_MS) return false;
    if (!connection.current?.send({ type: 'answer', n: latest.current.next, correct })) return false;
    lastSentAt.current = now;
    dispatch({ type: 'answered', at: now, typed });
    return true;
  }, []);

  const setReady = useCallback(ready => connection.current?.send({ type: 'ready', ready }) ?? false, []);

  const leave = useCallback(() => connection.current?.send({ type: 'leave' }) ?? false, []);

  return { state, answer, setReady, leave };
}

// The current time, refreshed several times a second while `active`, for countdowns and timers.
export function useNow(active, everyMs = 100) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => tick(n => n + 1), everyMs);
    return () => clearInterval(timer);
  }, [active, everyMs]);
  // Read the clock on every render rather than keeping it in state: while inactive (the waiting room) a stored
  // time goes stale, and the first render after the match starts would show the countdown that many seconds too
  // high (a "7" before the "3").
  return Date.now();
}
