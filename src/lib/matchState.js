// What the browser knows about a 1v1 match, built up from the server's messages. Pure (no React, no sockets, no
// clock of its own), so it is easy to test. Messages and their fields: docs/specs/versus-game.md.
//
// The reducer takes either a server message (which the caller stamps with `receivedAt`, the local time it arrived)
// or one of these local events:
//   { type: 'connection', status: 'connecting' | 'open' | 'closed', code?, reason? }   from the socket client
//   { type: 'answered', at, typed }   the player answered the current card (typed is what they entered, '' for a skip);
//                                     show the next one at once
//   { type: 'reset' }             a different match

import { VERSUS, timeOf } from './versus.js';

export const initialMatchState = {
  connection: 'connecting', // 'connecting' | 'open' | 'closed'
  closedBecause: null, // 'replaced' (opened in another tab) | 'refused' (no such match, or full) | null
  you: null, // 1 = host, 2 = guest
  names: [null, null], // null = nobody in that seat yet
  settings: null,
  ready: { you: false, them: false }, // ready to start; once the match is over, wants a rematch
  history: null, // games won by you and by them, and drawn, against each other so far: { you, them, draws } (null until told)
  phase: null, // null until the server says hello, then 'waiting' | 'playing' | 'sudden_death' | 'finished'
  cards: null, // verb ranks, the same for both players
  rolls: null, // a random number per card when conjugation is asked (see cardFromDeal); null for a meaning match
  next: 0, // the index of the card this player is on
  scores: { you: 0, them: 0 },
  offset: 0, // server clock minus ours, in ms
  startAt: null, // server times, ms
  endsAt: null,
  suddenEndsAt: null,
  typed: {}, // what you typed for each card, by card index: only you ever see it (lost on a page refresh)
  answers: null, // once finished: { you: [true, false, ...], them: [...] } right/wrong per card, by index, for both players
  result: null, // 'win' | 'lose' | 'draw' once finished
  reason: null, // 'lead' | 'time' | 'sudden_death' | 'forfeit'
  error: null, // the server's latest complaint, shown to the player
  errorLang: null, // set when the complaint is "this match is for another language": that language's code
  lastAnswerAt: null, // our clock, ms
};

export function matchReducer(state, event) {
  switch (event.type) {
    case 'reset':
      return initialMatchState;

    case 'connection':
      return {
        ...state,
        connection: event.status,
        closedBecause: event.status === 'closed' ? (event.code === 4000 ? 'replaced' : event.code === 4003 ? 'refused' : null) : null,
      };

    case 'hello':
      return {
        ...state,
        you: event.you,
        phase: event.phase,
        settings: event.settings,
        names: event.names,
        ready: event.ready ?? { you: false, them: false },
        error: null,
        errorLang: null,
        // Once the match has started, hello carries everything: this is also how a reconnect catches up.
        ...(event.phase !== 'waiting' && {
          cards: event.cards,
          rolls: event.rolls ?? null,
          startAt: event.startAt,
          endsAt: event.endsAt,
          suddenEndsAt: event.suddenEndsAt ?? null,
          offset: event.serverNow - event.receivedAt,
          next: event.next,
          scores: event.scores,
          result: event.result ?? null,
          reason: event.reason ?? null,
          answers: event.answers ?? null,
        }),
      };

    case 'joined':
      return { ...state, names: event.names };

    case 'ready':
      return { ...state, ready: { you: event.you, them: event.them } };

    case 'history':
      return { ...state, history: { you: event.you, them: event.them, draws: event.draws } };

    case 'start':
      return {
        ...state,
        phase: 'playing',
        cards: event.cards,
        rolls: event.rolls ?? null,
        startAt: event.startAt,
        endsAt: event.endsAt,
        offset: event.serverNow - event.receivedAt,
        next: 0,
        scores: { you: 0, them: 0 },
        // A rematch starts in the same room, so forget the last match's result, flags and last answer.
        result: null,
        reason: null,
        answers: null,
        typed: {},
        suddenEndsAt: null,
        ready: { you: false, them: false },
        lastAnswerAt: null,
        error: null,
      };

    case 'score':
      return { ...state, scores: { you: event.you, them: event.them } };

    case 'overtime':
      return { ...state, phase: 'sudden_death', suddenEndsAt: event.endsAt, offset: event.serverNow - event.receivedAt };

    case 'end':
      return { ...state, phase: 'finished', result: event.result, reason: event.reason, scores: { you: event.you, them: event.them }, answers: event.answers ?? null };

    case 'error':
      // A refused answer says which card the server expects; take its word for it. Being turned away because the
      // match is for another language says which one (`errorLang`).
      return {
        ...state,
        error: event.message,
        errorLang: event.lang ?? null,
        ...(Number.isInteger(event.next) && { next: event.next }),
      };

    case 'answered':
      return { ...state, next: state.next + 1, lastAnswerAt: event.at, typed: { ...state.typed, [state.next]: event.typed ?? '' } };

    default:
      return state;
  }
}

// [your name, your opponent's name]. The server calls the seats 1 (host) and 2 (guest); on screen you are always "me".
export const seatNames = state => (state.you === 1 ? [state.names[0], state.names[1]] : [state.names[1], state.names[0]]);

// Your record against this opponent: { you, them, draws } as numbers, and `drawsText` ('1 draw', '2 draws') only when
// there have been some (draws are rare: only a level score that stays level through sudden death). null until the
// server has said; a first meeting is 0 and 0.
export function headToHead(state) {
  const h = state.history;
  if (!h) return null;
  return { you: h.you, them: h.them, drawsText: h.draws ? `${h.draws} ${h.draws === 1 ? 'draw' : 'draws'}` : null };
}

// "1 win" / "2 wins" / "0 wins"
export const winsText = n => `${n} ${n === 1 ? 'win' : 'wins'}`;

// The rows of the review after the race, one per card either player reached: { n, rank, you, them, typed }.
// `you` and `them` are true (right), false (wrong or skipped) or null (never got to that card); `typed` is what you
// typed ('' for a skip), or null if this browser did not see it (the page was reloaded). Empty until the match is over.
export function reviewRows(state) {
  if (!state.answers || !state.cards) return [];
  const { you, them } = state.answers;
  const rows = [];
  for (let n = 0; n < Math.max(you.length, them.length); n++) {
    rows.push({ n, rank: state.cards[n], roll: state.rolls?.[n] ?? null, you: you[n] ?? null, them: them[n] ?? null, typed: state.typed[n] ?? null });
  }
  return rows;
}

// A plain-words line for the tug of war (also what screen readers are told).
export function leadText(lead) {
  if (lead === 0) return 'Drawing';
  return `You are ${Math.abs(lead)} ${lead > 0 ? 'ahead' : 'behind'}`;
}

// 23 -> "0:23"
export const formatClock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

// The headline and the one-line reason for a finished match, from this player's point of view.
export function resultSummary(state) {
  const [, them] = seatNames(state);
  const { you, them: theirs } = state.scores;
  const headline = { win: 'You won!', lose: 'You lost', draw: "It's a draw" }[state.result];
  const { lead: limit, label } = timeOf(state.settings);
  const won = state.result === 'win';
  let detail = '';
  if (state.reason === 'forfeit') {
    detail = won ? `${them} left the match.` : 'You left the match.';
  } else if (state.reason === 'lead') {
    detail = won ? `You got ${limit} answers ahead of ${them}.` : `${them} got ${limit} answers ahead of you.`;
  } else if (state.reason === 'time') {
    detail = won ? `You were ahead when time ran out, ${you} to ${theirs}.` : `${them} was ahead when time ran out, ${theirs} to ${you}.`;
  } else if (state.reason === 'sudden_death') {
    detail =
      state.result === 'draw' ? `Drawing after ${label}, and nobody got a correct answer in sudden death.`
      : won ? `Drawing after ${label}, and you got the first correct answer in sudden death.`
      : `Drawing after ${label}, and ${them} got the first correct answer in sudden death.`;
  }
  return { headline, detail };
}

// The verb rank of the card to show now, or null when there is none (before the start, or after the last card).
export const currentRank = state => state.cards?.[state.next] ?? null;

// The roll that goes with the current card (null when the match is meaning-only).
export const currentRoll = state => state.rolls?.[state.next] ?? null;

// Everything the screen needs that depends on the time. `now` is the local clock in ms, so a test can pass any.
// The browser only displays the clock; the server decides when the match really ends.
export function view(state, now) {
  const serverNow = now + state.offset;
  const live = state.phase === 'playing' || state.phase === 'sudden_death';
  const racing = live && serverNow >= state.startAt; // false during the 3-2-1
  const lead = state.scores.you - state.scores.them;
  const limit = timeOf(state.settings).lead;
  return {
    countdown: state.phase === 'playing' && !racing ? Math.ceil((state.startAt - serverNow) / 1000) : null, // 3, 2, 1
    racing,
    secondsLeft: state.phase === 'playing' && racing ? Math.max(0, Math.ceil((state.endsAt - serverNow) / 1000)) : null,
    suddenDeath: state.phase === 'sudden_death',
    lead,
    tug: Math.max(-limit, Math.min(limit, lead)), // where the marker sits on the bar, -limit (losing) to +limit (winning)
    limit, // the lead that ends the match early: the bar's steps each way
    canAnswer: racing && (state.lastAnswerAt === null || now - state.lastAnswerAt >= VERSUS.LOCAL_GAP_MS),
    finished: state.phase === 'finished',
  };
}
