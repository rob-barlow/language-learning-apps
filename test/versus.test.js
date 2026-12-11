// The browser side of the 1v1 race: turning ranks into cards, the match state built from server messages,
// and the socket client (with a stand-in for WebSocket). Run with: npm test

import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { cardFromDeal, cardFromRank, questionText } from '../src/lib/card.js';
import { grade } from '../src/lib/grade.js';
import { meanings } from '../src/lib/text.js';
import { connectToMatch, reconnectDelay, socketUrl } from '../src/lib/match.js';
import { codeFromSearch, codeFromText, matchLink } from '../src/lib/matchLink.js';
import {
  currentRank, formatClock, headToHead, initialMatchState, leadText, matchReducer, resultSummary, reviewRows, seatNames, view, winsText,
} from '../src/lib/matchState.js';
import { VERSUS, modeOf, timeOf } from '../src/lib/versus.js';

import fr from '../src/languages/fr/index.js';
import it from '../src/languages/it/index.js';
import es from '../src/languages/es/index.js';

// ---------------------------------------------------------------- cards from ranks

for (const [code, language] of Object.entries({ fr, it, es })) {
  test(`${code}: every rank the server can deal (1 to 1000) is a meaning card the marking accepts`, () => {
    for (let rank = 1; rank <= 1000; rank++) {
      const card = cardFromRank(rank, language);
      assert.ok(card, `rank ${rank}`);
      assert.equal(card.v.rank, rank);
      assert.deepEqual([card.mode, card.dir], ['meaning', 'fr-en']); // shown in the language, answered in English
      assert.equal(grade(meanings(card.v.english)[0], card, language), 'ok', `${code} #${rank} ${card.v.verb}`);
    }
  });
}

for (const [code, language] of Object.entries({ fr, it, es })) {
  test(`${code}: English -> language cards (dir en-fr) show the English and accept the verb itself`, () => {
    for (let rank = 1; rank <= 1000; rank++) {
      const card = cardFromRank(rank, language, rank, 'en-fr');
      assert.equal(card.dir, 'en-fr');
      assert.equal(grade(card.v.verb, card, language), 'ok', `${code} #${rank} ${card.v.verb}`);
    }
  });
}

test('the same rank always gives the same card; a rank with no verb gives null', () => {
  assert.equal(cardFromRank(1, fr).v.verb, 'être');
  assert.deepEqual(cardFromRank(7, fr), cardFromRank(7, fr));
  assert.equal(cardFromRank(1001, fr), null);
  assert.equal(cardFromRank(0, es), null);
  assert.equal(cardFromRank(5, fr, 'key').id, 'key');
  assert.equal(cardFromRank(5, fr).id, 5);
});

// ---------------------------------------------------------------- conjugation cards from a rank and a roll

const ROLLS = [0, 1, 2, 3, 7, 12, 99, 1234, 55555, 999999999];

for (const [code, language] of Object.entries({ fr, it, es })) {
  test(`${code}: every rank with any roll is a conjugation card whose expected form the marking accepts`, () => {
    for (let rank = 1; rank <= 1000; rank++) {
      for (const roll of ROLLS) {
        const card = cardFromDeal(rank, roll, language, rank, { mode: 'conj' });
        assert.equal(card.mode, 'conj', `${code} #${rank} roll ${roll}`);
        assert.ok(language.tenses.some(t => t.key === card.tense));
        assert.ok(card.expected, `${code} #${rank} ${card.tense} ${card.person}`); // never a form that does not exist
        assert.equal(card.expected, card.v.conjugations[card.tense][card.person]);
        assert.equal(grade(card.expected, card, language), 'ok');
      }
    }
  });
}

test('conjugation cards: the same rank and roll are the same question, and different rolls vary it', () => {
  const ask = roll => cardFromDeal(1, roll, fr, 0, { mode: 'conj' });
  assert.deepEqual(ask(41), ask(41));
  const seen = new Set(ROLLS.concat(Array.from({ length: 50 }, (_, i) => i)).map(roll => `${ask(roll).tense}|${ask(roll).person}`));
  assert.ok(seen.size > 6, 'the roll chooses among tenses and persons');
});

test('conjugation cards: only the tenses the host ticked, and an unknown list falls back to all of them', () => {
  for (const roll of ROLLS) {
    assert.equal(cardFromDeal(3, roll, fr, 0, { mode: 'conj', tenses: ['imparfait'] }).tense, 'imparfait');
    const two = cardFromDeal(3, roll, fr, 0, { mode: 'conj', tenses: ['imparfait', 'futur_simple'] }).tense;
    assert.ok(['imparfait', 'futur_simple'].includes(two));
  }
  const unknown = cardFromDeal(3, 5, fr, 0, { mode: 'conj', tenses: ['not_a_tense'] });
  assert.ok(fr.tenses.some(t => t.key === unknown.tense));
  assert.deepEqual(cardFromDeal(3, 5, fr, 0, { mode: 'conj', tenses: [] }), cardFromDeal(3, 5, fr, 0, { mode: 'conj' }));
});

test('conjugation cards: forms a verb lacks are never asked, and a verb with none is a meaning card', () => {
  const gappy = {
    tenses: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }],
    verbs: [
      { rank: 1, verb: 'x', english: 'to x', conjugations: { a: ['', '', 'p3', '', '', 'p6'], b: ['', '', '', '', '', ''] } },
      { rank: 2, verb: 'y', english: 'to y', conjugations: { a: ['', '', '', '', '', ''], b: ['', '', '', '', '', ''] } },
    ],
  };
  for (const roll of ROLLS) {
    const card = cardFromDeal(1, roll, gappy, 0, { mode: 'conj', tenses: ['a', 'b'] });
    assert.equal(card.tense, 'a'); // b has no forms at all
    assert.ok([2, 5].includes(card.person));
    assert.equal(cardFromDeal(2, roll, gappy, 0, { mode: 'conj' }).mode, 'meaning');
  }
});

test('mixed matches: an even roll asks the meaning, an odd one the conjugation; a meaning match ignores rolls', () => {
  assert.equal(cardFromDeal(1, 4, fr, 0, { mode: 'both', dir: 'en-fr' }).mode, 'meaning');
  assert.equal(cardFromDeal(1, 4, fr, 0, { mode: 'both', dir: 'en-fr' }).dir, 'en-fr');
  assert.equal(cardFromDeal(1, 5, fr, 0, { mode: 'both' }).mode, 'conj');
  assert.deepEqual(cardFromDeal(1, 5, fr, 0, { mode: 'meaning' }), cardFromRank(1, fr, 0));
  assert.deepEqual(cardFromDeal(1, undefined, fr, 0, { mode: 'meaning', dir: 'en-fr' }), cardFromRank(1, fr, 0, 'en-fr'));
  assert.equal(cardFromDeal(1, null, fr, 0, { mode: 'conj' }).mode, 'meaning'); // no roll was dealt: nothing to conjugate by
  assert.equal(cardFromDeal(1, 5, fr, 0).mode, 'meaning'); // an older match has no settings
  assert.equal(cardFromDeal(1001, 5, fr, 0, { mode: 'conj' }), null);
  // the share of conjugation in a mix is about half
  const conj = Array.from({ length: 1000 }, (_, i) => cardFromDeal(1, i * 7919 + 3, fr, 0, { mode: 'both' }).mode).filter(m => m === 'conj').length;
  assert.ok(conj > 400 && conj < 600, String(conj));
});

test('the question as one line: the verb, and for a conjugation card the tense and person', () => {
  const meaning = cardFromRank(1, fr);
  assert.equal(questionText(meaning, fr), 'être');
  const conj = { ...cardFromDeal(1, 0, fr, 0, { mode: 'conj', tenses: ['present'] }), person: 0 };
  assert.equal(questionText(conj, fr), 'être (présent, je)');
});

test('the rolls come in the start and hello messages and are kept with the cards for the review', () => {
  const rolls = [11, 22, 33];
  const hello = matchReducer(initialMatchState, {
    type: 'hello', you: 1, phase: 'playing', settings: { mode: 'conj', tenses: ['present'] }, names: ['A', 'B'], cards: [1, 2, 3], rolls,
    startAt: 1, endsAt: 2, serverNow: 3, next: 1, scores: { you: 1, them: 0 }, answers: { you: [true], them: [] }, receivedAt: 0,
  });
  assert.deepEqual(hello.rolls, rolls);
  assert.deepEqual(reviewRows(hello).map(r => [r.rank, r.roll]), [[1, 11]]);
  const begun = matchReducer(hello, { type: 'start', cards: [4, 5], rolls: [44, 55], startAt: 9, endsAt: 99, serverNow: 8, receivedAt: 0 });
  assert.deepEqual(begun.rolls, [44, 55]);
  const meaning = matchReducer(begun, { type: 'start', cards: [4, 5], startAt: 9, endsAt: 99, serverNow: 8, receivedAt: 0 });
  assert.equal(meaning.rolls, null); // a meaning match has none
  assert.equal(meaning.rolls === null && reviewRows({ ...meaning, answers: { you: [true], them: [] } })[0].roll, null);
});

test('the numbers the screen relies on match the rules in docs/specs/versus-game.md', () => {
  assert.deepEqual(VERSUS.TIMES.map(t => [t.seconds, t.lead]), [[30, 5], [60, 8], [120, 12], [300, 20], [1800, 40]]);
  assert.equal(VERSUS.DEFAULT_SECONDS, 30);
  assert.deepEqual(VERSUS.MODES.map(m => m.mode), ['meaning', 'conj', 'both', 'choice']);
  assert.equal(modeOf({ mode: 'conj' }).playing, 'verb conjugations');
  assert.equal(modeOf({}).mode, 'meaning'); // a match from before the choice existed
  assert.ok(VERSUS.LOCAL_GAP_MS > 500, 'we must wait longer than the 500 ms the server enforces');
  assert.deepEqual(VERSUS.BANDS, [100, 300, 500, 1000]);
  assert.ok(VERSUS.DEFAULT_BANDS.length > 0 && VERSUS.DEFAULT_BANDS.every(b => VERSUS.BANDS.includes(b)));
});

// ---------------------------------------------------------------- match state

const run = (events, from = initialMatchState) => events.reduce(matchReducer, from);
const at = (message, receivedAt = 0) => ({ ...message, receivedAt });
const CARDS = [5, 9, 12, 3];

const waiting = at({ type: 'hello', you: 1, phase: 'waiting', settings: { bands: [100, 300] }, names: ['Hana', null] });
const start = at({ type: 'start', cards: CARDS, startAt: 13000, endsAt: 43000, serverNow: 10000 }, 100);

test('hello while waiting: who you are and who is here; no cards yet', () => {
  const s = run([waiting]);
  assert.deepEqual([s.you, s.phase, s.names, s.cards, s.settings], [1, 'waiting', ['Hana', null], null, { bands: [100, 300] }]);
  assert.equal(currentRank(s), null);
  assert.equal(run([waiting, at({ type: 'joined', names: ['Hana', 'Player 2'] })]).names[1], 'Player 2');
});

test('start: the cards arrive, scores and position reset, and the clock offset is worked out', () => {
  const s = run([waiting, start]);
  assert.equal(s.phase, 'playing');
  assert.deepEqual([s.cards, s.next, s.scores], [CARDS, 0, { you: 0, them: 0 }]);
  assert.equal(s.offset, 9900); // the server said 10000 when our clock said 100
  assert.equal(currentRank(s), 5);
});

test('answering moves to the next card at once; scores come from the server', () => {
  let s = run([waiting, start, { type: 'answered', at: 14000 }]);
  assert.deepEqual([s.next, currentRank(s), s.lastAnswerAt, s.scores.you], [1, 9, 14000, 0]);
  s = run([at({ type: 'score', you: 1, them: 0 })], s);
  assert.deepEqual(s.scores, { you: 1, them: 0 });
  s = run([{ type: 'answered', at: 15000 }, { type: 'answered', at: 16000 }, { type: 'answered', at: 17000 }], s);
  assert.equal(currentRank(s), null); // ran out of cards: nothing to show
});

test('a refused answer: the message is kept, and the card the server expects wins over ours', () => {
  const ahead = run([waiting, start, { type: 'answered', at: 14000 }, { type: 'answered', at: 14700 }]);
  assert.equal(ahead.next, 2);
  const s = run([at({ type: 'error', message: 'Too fast.', next: 1 })], ahead);
  assert.deepEqual([s.error, s.next], ['Too fast.', 1]);
  assert.equal(run([at({ type: 'error', message: 'Unknown message.' })], ahead).next, 2); // no `next`: unchanged
});

test('a reconnect catches up: hello carries the cards, our position, the scores and the clock', () => {
  const s = run([
    waiting, start, { type: 'answered', at: 14000 },
    { type: 'connection', status: 'connecting' },
    at({ type: 'hello', you: 1, phase: 'playing', settings: {}, names: ['Hana', 'Player 2'], cards: CARDS, startAt: 13000, endsAt: 43000, serverNow: 20000, next: 3, scores: { you: 2, them: 1 } }, 5000),
    { type: 'connection', status: 'open' },
  ]);
  assert.deepEqual([s.next, s.scores, s.offset, s.connection, s.error], [3, { you: 2, them: 1 }, 15000, 'open', null]);
});

test('sudden death, then the end; hello after the end shows the result', () => {
  let s = run([waiting, start, at({ type: 'overtime', endsAt: 73000, serverNow: 43000 }, 33000)]);
  assert.deepEqual([s.phase, s.suddenEndsAt], ['sudden_death', 73000]);
  s = run([at({ type: 'end', result: 'win', reason: 'sudden_death', you: 3, them: 2 })], s);
  assert.deepEqual([s.phase, s.result, s.reason, s.scores], ['finished', 'win', 'sudden_death', { you: 3, them: 2 }]);

  const back = run([at({ type: 'hello', you: 2, phase: 'finished', settings: {}, names: ['A', 'B'], cards: CARDS, startAt: 1, endsAt: 2, serverNow: 3, next: 1, scores: { you: 0, them: 5 }, result: 'lose', reason: 'lead' })]);
  assert.deepEqual([back.phase, back.result, back.reason], ['finished', 'lose', 'lead']);
});

test('connection events: closed for a reason, and reset for a different match', () => {
  const closed = code => run([{ type: 'connection', status: 'closed', code }]);
  assert.deepEqual([closed(4000).connection, closed(4000).closedBecause], ['closed', 'replaced']);
  assert.equal(closed(4003).closedBecause, 'refused');
  assert.equal(closed(1006).closedBecause, null);
  assert.equal(run([{ type: 'connection', status: 'open' }]).closedBecause, null);
  assert.deepEqual(run([waiting, start, { type: 'reset' }]), initialMatchState);
  assert.equal(matchReducer(initialMatchState, { type: 'nonsense' }), initialMatchState);
});

test('ready: hello and ready messages set the flags; the start clears them', () => {
  assert.deepEqual(run([waiting]).ready, { you: false, them: false }); // a hello without flags means nobody
  const helloReady = at({ type: 'hello', you: 1, phase: 'waiting', settings: {}, names: ['A', 'B'], ready: { you: false, them: true } });
  assert.deepEqual(run([helloReady]).ready, { you: false, them: true });
  assert.deepEqual(run([waiting, { type: 'ready', you: true, them: false }]).ready, { you: true, them: false });
  assert.deepEqual(run([waiting, { type: 'ready', you: true, them: true }, start]).ready, { you: false, them: false });
});

test('a rematch starts in the same room: the last match\'s result, flags and answer time are forgotten', () => {
  const finished = run([
    waiting, start, { type: 'answered', at: 14000 },
    at({ type: 'end', result: 'win', reason: 'lead', you: 5, them: 0 }),
    { type: 'ready', you: true, them: true },
  ]);
  assert.equal(finished.phase, 'finished');
  assert.equal(finished.result, 'win');
  const again = matchReducer(finished, at({ type: 'start', cards: CARDS, startAt: 63000, endsAt: 93000, serverNow: 60000 }, 100));
  assert.deepEqual(
    [again.phase, again.result, again.reason, again.next, again.scores, again.ready, again.lastAnswerAt],
    ['playing', null, null, 0, { you: 0, them: 0 }, { you: false, them: false }, null],
  );
  assert.equal(again.startAt, 63000);
});

test('view: the 3-2-1, the 30 seconds, and nothing to answer until the clock starts', () => {
  const s = run([waiting, start]); // offset 9900: local 3100 = server 13000 = the moment play begins
  const v = ms => view(s, ms);
  assert.deepEqual([v(100).countdown, v(100).racing, v(100).canAnswer], [3, false, false]); // server 10000
  assert.equal(v(1100).countdown, 2);
  assert.equal(v(2100).countdown, 1);
  assert.deepEqual([v(3100).countdown, v(3100).racing, v(3100).secondsLeft, v(3100).canAnswer], [null, true, 30, true]);
  assert.equal(v(3101 + 10000).secondsLeft, 20);
  assert.equal(v(3100 + 30000).secondsLeft, 0); // the server decides what happens next
  assert.equal(v(3100 + 29999).secondsLeft, 1);
});

test('the length of the race: from the match settings, 30 seconds when there is none (an older match)', () => {
  assert.equal(timeOf({ seconds: 300 }).lead, 20);
  assert.equal(timeOf({ seconds: 1800 }).label, '30 minutes');
  assert.equal(timeOf({ bands: [100] }).seconds, 30);
  assert.equal(timeOf(undefined).seconds, 30);
  const long = { ...run([waiting, start]), settings: { bands: [100], dir: 'fr-en', seconds: 300 } };
  assert.equal(view(long, 3100).limit, 20); // the tug-of-war bar is 20 steps each way, and the clock starts from 5:00
  assert.equal(view({ ...long, endsAt: 13000 + 300000 }, 3100).secondsLeft, 300);
  const scores = { you: 4, them: 0 };
  assert.equal(view({ ...long, scores }, 3100).tug, 4);
  assert.equal(view({ ...long, scores: { you: 99, them: 0 } }, 3100).tug, 20); // stays on the bar
  const done = { you: 1, names: ['Hana', 'Gus'], phase: 'finished', result: 'win', reason: 'lead', scores: { you: 30, them: 9 }, settings: { seconds: 300 } };
  assert.equal(resultSummary(done).detail, 'You got 20 answers ahead of Gus.');
  assert.match(resultSummary({ ...done, result: 'draw', reason: 'sudden_death' }).detail, /^Drawing after 5 minutes,/);
});

test('view: the gap between our own answers, the lead, and the tug-of-war marker staying on the bar', () => {
  let s = run([waiting, start, { type: 'answered', at: 5000 }]);
  assert.equal(view(s, 5000 + VERSUS.LOCAL_GAP_MS - 1).canAnswer, false);
  assert.equal(view(s, 5000 + VERSUS.LOCAL_GAP_MS).canAnswer, true);

  const tug = scores => view(run([waiting, start, at({ type: 'score', ...scores })]), 5000).tug;
  assert.equal(tug({ you: 3, them: 1 }), 2);
  assert.equal(tug({ you: 0, them: 2 }), -2);
  assert.equal(tug({ you: 9, them: 0 }), 5); // never beyond the ends of the bar
  assert.equal(tug({ you: 0, them: 9 }), -5);
  assert.equal(view(run([waiting, start, at({ type: 'score', you: 4, them: 1 })]), 5000).lead, 3);
});

test('view: sudden death has no timer but you can answer; after the end you cannot', () => {
  let s = run([waiting, start, at({ type: 'overtime', endsAt: 73000, serverNow: 43000 }, 33000)]);
  const v = view(s, 34000);
  assert.deepEqual([v.suddenDeath, v.secondsLeft, v.racing, v.canAnswer], [true, null, true, true]);
  s = run([at({ type: 'end', result: 'draw', reason: 'sudden_death', you: 0, them: 0 })], s);
  assert.deepEqual([view(s, 99999).finished, view(s, 99999).canAnswer], [true, false]);
  assert.equal(view(initialMatchState, 1000).canAnswer, false); // nothing before hello
});

test('you are always "me": the names are ordered from your own seat', () => {
  const names = ['Hana', 'Gus'];
  assert.deepEqual(seatNames({ you: 1, names }), ['Hana', 'Gus']);
  assert.deepEqual(seatNames({ you: 2, names }), ['Gus', 'Hana']);
});

test('the tug-of-war line, and the clock', () => {
  assert.equal(leadText(0), 'Drawing');
  assert.equal(leadText(1), 'You are 1 ahead');
  assert.equal(leadText(4), 'You are 4 ahead');
  assert.equal(leadText(-2), 'You are 2 behind');
  assert.equal(formatClock(30), '0:30');
  assert.equal(formatClock(9), '0:09');
  assert.equal(formatClock(0), '0:00');
  assert.equal(formatClock(75), '1:15');
});

test('how a finished match is described, from each side', () => {
  const finished = (you, result, reason, scores) => ({ you, names: ['Hana', 'Gus'], phase: 'finished', result, reason, scores });
  const say = state => resultSummary(state);

  assert.deepEqual(say(finished(1, 'win', 'lead', { you: 7, them: 2 })), { headline: 'You won!', detail: 'You got 5 answers ahead of Gus.' });
  assert.deepEqual(say(finished(2, 'lose', 'lead', { you: 2, them: 7 })), { headline: 'You lost', detail: 'Hana got 5 answers ahead of you.' });
  assert.deepEqual(say(finished(1, 'win', 'time', { you: 4, them: 3 })), { headline: 'You won!', detail: 'You were ahead when time ran out, 4 to 3.' });
  assert.deepEqual(say(finished(1, 'lose', 'time', { you: 3, them: 4 })), { headline: 'You lost', detail: 'Gus was ahead when time ran out, 4 to 3.' });
  assert.deepEqual(say(finished(1, 'win', 'forfeit', { you: 0, them: 3 })), { headline: 'You won!', detail: 'Gus left the match.' });
  assert.deepEqual(say(finished(1, 'lose', 'forfeit', { you: 3, them: 0 })), { headline: 'You lost', detail: 'You left the match.' });
  assert.match(say(finished(1, 'win', 'sudden_death', { you: 3, them: 2 })).detail, /you got the first correct answer in sudden death/);
  assert.match(say(finished(1, 'lose', 'sudden_death', { you: 2, them: 3 })).detail, /Gus got the first correct answer in sudden death/);
  assert.deepEqual(say(finished(2, 'draw', 'sudden_death', { you: 0, them: 0 })), {
    headline: "It's a draw", detail: 'Drawing after 30 seconds, and nobody got a correct answer in sudden death.',
  });
});

// ---------------------------------------------------------------- the socket client

class FakeSocket {
  static all = [];
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    FakeSocket.all.push(this);
  }
  send(data) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 3;
  }
  // what the network does:
  opens() {
    this.readyState = 1;
    this.onopen();
  }
  says(data) {
    this.onmessage({ data: typeof data === 'string' ? data : JSON.stringify(data) });
  }
  drops(code = 1006, reason = '') {
    this.readyState = 3;
    this.onclose({ code, reason });
  }
}

function client() {
  FakeSocket.all = [];
  const messages = [];
  const connection = [];
  const link = connectToMatch({
    url: 'ws://x/games/ABC234/ws',
    onMessage: m => messages.push(m),
    onConnection: e => connection.push(e),
    WebSocketImpl: FakeSocket,
  });
  return { link, messages, connection, sockets: FakeSocket.all };
}

test('socketUrl swaps http for ws and https for wss, and says which language site we are on', () => {
  assert.equal(socketUrl('https://api.robdev.uk', 'ABC234', 'es'), 'wss://api.robdev.uk/games/ABC234/ws?lang=es');
  assert.equal(socketUrl('http://localhost:8789', 'ABC234', 'fr'), 'ws://localhost:8789/games/ABC234/ws?lang=fr');
});

// ---------------------------------------------------------------- invite links

test('a match code is found in the query string, in any letter case, and nothing else is accepted', () => {
  assert.equal(codeFromSearch('?match=ABC234'), 'ABC234');
  assert.equal(codeFromSearch('?x=1&match=abc234'), 'ABC234');
  assert.equal(codeFromSearch('?match=%20abc234%20'), 'ABC234');
  for (const bad of ['', '?', '?match=', '?match=ABC23', '?match=ABC2345', '?match=ABC0O1', '?match=ABCIL2', '?other=ABC234']) {
    assert.equal(codeFromSearch(bad), null, bad);
  }
});

test('an invite link is this site with ?match=CODE; for another language it is that language\'s site', () => {
  assert.equal(matchLink('ABC234', { origin: 'https://fr.robdev.uk', pathname: '/' }), 'https://fr.robdev.uk/?match=ABC234');
  assert.equal(matchLink('ABC234', { origin: 'http://localhost:8788', pathname: '/' }), 'http://localhost:8788/?match=ABC234');
  assert.equal(matchLink('ABC234', 'es.robdev.uk'), 'https://es.robdev.uk/?match=ABC234');
  assert.equal(codeFromSearch(new URL(matchLink('XYZ789', 'it.robdev.uk')).search), 'XYZ789'); // what we hand out, we accept
});

test('the join box accepts a bare code in any case, or a whole pasted link, and nothing else', () => {
  assert.equal(codeFromText('ABC234'), 'ABC234');
  assert.equal(codeFromText('  abc234 '), 'ABC234');
  assert.equal(codeFromText('https://es.robdev.uk/?match=abc234'), 'ABC234');
  assert.equal(codeFromText(matchLink('XYZ789', 'it.robdev.uk')), 'XYZ789'); // what we hand out, we accept
  for (const bad of ['', '   ', 'ABC23', 'ABC2345', 'ABC0O1', 'https://es.robdev.uk/', 'https://es.robdev.uk/?match=ABC23']) {
    assert.equal(codeFromText(bad), null, bad);
  }
});

test('being turned away for the wrong language says which language the match is for', () => {
  const s = run([at({ type: 'error', message: 'This match is for another language.', lang: 'fr' })]);
  assert.deepEqual([s.error, s.errorLang], ['This match is for another language.', 'fr']);
  assert.equal(run([at({ type: 'error', message: 'Too fast.', next: 1 })]).errorLang, null);
  assert.equal(run([at({ type: 'error', message: 'x', lang: 'fr' }), waiting]).errorLang, null); // a hello clears it
});

test('reconnect delays grow, then give up', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(reconnectDelay), [250, 500, 1000, 2000, 4000]);
  assert.equal(reconnectDelay(8), null);
});

test('the client connects, passes messages on as JSON, ignores pong and junk, and sends answers', () => {
  const { link, messages, connection, sockets } = client();
  assert.equal(sockets[0].url, 'ws://x/games/ABC234/ws');
  assert.equal(link.send({ type: 'answer', n: 0, correct: true }), false); // not open yet
  sockets[0].opens();
  sockets[0].says({ type: 'hello', you: 1 });
  sockets[0].says('pong');
  sockets[0].says('not json {');
  assert.deepEqual(messages, [{ type: 'hello', you: 1 }]);
  assert.deepEqual(connection, [{ status: 'open' }]);
  assert.equal(link.send({ type: 'answer', n: 0, correct: true }), true);
  assert.equal(sockets[0].sent[0], '{"type":"answer","n":0,"correct":true}');
  link.close();
});

test('an unexpected drop is retried after a delay, then the attempts start from the beginning again', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  try {
    const { link, connection, sockets } = client();
    sockets[0].opens();
    sockets[0].drops(1006);
    assert.deepEqual(connection.at(-1), { status: 'connecting' });
    assert.equal(sockets.length, 1);
    mock.timers.tick(249);
    assert.equal(sockets.length, 1);
    mock.timers.tick(1);
    assert.equal(sockets.length, 2); // reconnected after 250 ms
    sockets[1].drops(1006); // never opened: a longer wait
    mock.timers.tick(499);
    assert.equal(sockets.length, 2);
    mock.timers.tick(1);
    assert.equal(sockets.length, 3);
    sockets[2].opens(); // success resets the count
    sockets[2].drops(1006);
    mock.timers.tick(250);
    assert.equal(sockets.length, 4);
    link.close();
  } finally {
    mock.timers.reset();
  }
});

test('after eight failed attempts it gives up and says so', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  try {
    const { connection, sockets } = client();
    for (let i = 0; i < 9; i++) {
      sockets.at(-1).drops(1006);
      mock.timers.tick(5000);
    }
    assert.equal(sockets.length, 9); // the first plus eight retries
    assert.deepEqual(connection.at(-1), { status: 'closed', code: 1006, reason: 'Lost the connection.' });
  } finally {
    mock.timers.reset();
  }
});

test('closes the server chose are final: no reconnecting', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  try {
    for (const code of [4000, 4003, 1000]) {
      const { connection, sockets } = client();
      sockets[0].opens();
      sockets[0].drops(code, 'because');
      mock.timers.tick(10000);
      assert.equal(sockets.length, 1, `code ${code}`);
      assert.deepEqual(connection.at(-1), { status: 'closed', code, reason: 'because' });
    }
  } finally {
    mock.timers.reset();
  }
});

test('close() stops everything: no reconnect, no pings', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  try {
    const { link, connection, sockets } = client();
    sockets[0].opens();
    link.close();
    sockets[0].drops(1006);
    mock.timers.tick(60000);
    assert.equal(sockets.length, 1);
    assert.equal(connection.some(e => e.status === 'connecting'), false);
    assert.equal(sockets[0].sent.length, 0);
  } finally {
    mock.timers.reset();
  }
});

test('while connected it pings every 20 seconds to keep the connection alive', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  try {
    const { link, sockets } = client();
    sockets[0].opens();
    mock.timers.tick(20000);
    mock.timers.tick(20000);
    assert.deepEqual(sockets[0].sent, ['ping', 'ping']);
    link.close();
  } finally {
    mock.timers.reset();
  }
});

test('the head-to-head record: told by the server, a first meeting is 0 and 0, draws only when there are some', () => {
  const room = matchReducer(matchReducer(initialMatchState, waiting), { type: 'joined', names: ['Hana', 'Gus'] });
  assert.equal(room.history, null);
  assert.equal(headToHead(room), null, 'nothing until the server says');
  const none = matchReducer(room, { type: 'history', you: 0, them: 0, draws: 0 });
  assert.deepEqual(headToHead(none), { you: 0, them: 0, drawsText: null });
  const some = matchReducer(room, { type: 'history', you: 5, them: 2, draws: 0 });
  assert.deepEqual(headToHead(some), { you: 5, them: 2, drawsText: null });
  assert.equal(headToHead(matchReducer(some, { type: 'history', you: 5, them: 2, draws: 1 })).drawsText, '1 draw');
  assert.equal(headToHead(matchReducer(some, { type: 'history', you: 5, them: 2, draws: 3 })).drawsText, '3 draws');
  assert.deepEqual([winsText(0), winsText(1), winsText(2)], ['0 wins', '1 win', '2 wins']);
  // it survives a rematch starting, and is forgotten when the room is left
  assert.deepEqual(matchReducer(some, { type: 'start', cards: [1], startAt: 1, endsAt: 2, serverNow: 1, receivedAt: 1 }).history, some.history);
  assert.equal(matchReducer(some, { type: 'reset' }).history, null);
  // the counts are always yours first, whichever seat you are in (the server sends them from your side)
  const guestSide = matchReducer(matchReducer(initialMatchState, { type: 'hello', you: 2, phase: 'waiting', settings: {}, names: ['Hana', 'Gus'] }), { type: 'history', you: 2, them: 5, draws: 0 });
  assert.deepEqual(headToHead(guestSide), { you: 2, them: 5, drawsText: null });
});

test('the review: your typed answers are kept here, the server gives right/wrong for both, and unreached cards are null', () => {
  let s = matchReducer(initialMatchState, at({ type: 'hello', you: 1, phase: 'waiting', settings: {}, names: ['Hana', 'Gus'] }));
  assert.deepEqual(reviewRows(s), [], 'nothing before the match is over');
  s = matchReducer(s, at({ type: 'start', cards: [10, 11, 12, 13], startAt: 1, endsAt: 2, serverNow: 1 }));
  s = matchReducer(s, { type: 'answered', at: 100, typed: 'go' });
  s = matchReducer(s, { type: 'answered', at: 900, typed: '' }); // skipped
  assert.deepEqual(s.typed, { 0: 'go', 1: '' });
  s = matchReducer(s, at({ type: 'end', result: 'lose', reason: 'time', you: 1, them: 3, answers: { you: [true, false], them: [true, true, false] } }));
  assert.deepEqual(reviewRows(s), [
    { n: 0, rank: 10, roll: null, you: true, them: true, typed: 'go' },
    { n: 1, rank: 11, roll: null, you: false, them: true, typed: '' },
    { n: 2, rank: 12, roll: null, you: null, them: false, typed: null }, // you never got to this card, so nothing typed
  ]);
  // a rematch forgets all of it
  const again = matchReducer(s, at({ type: 'start', cards: [1], startAt: 1, endsAt: 2, serverNow: 1 }));
  assert.deepEqual([again.typed, again.answers, reviewRows(again)], [{}, null, []]);
  // a reload mid-review: the server's hello still has the lists, but what you typed is gone
  const reloaded = matchReducer(initialMatchState, at({ type: 'hello', you: 1, phase: 'finished', settings: {}, names: ['Hana', 'Gus'], cards: [10, 11], startAt: 1, endsAt: 2, serverNow: 1, next: 1, scores: { you: 1, them: 0 }, result: 'win', reason: 'time', answers: { you: [true], them: [] } }));
  assert.deepEqual(reviewRows(reloaded), [{ n: 0, rank: 10, roll: null, you: true, them: null, typed: null }]);
});
