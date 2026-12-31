import test from 'node:test';
import assert from 'node:assert/strict';
import { verbKnowledge, knowledgeByItem, knowledgeOf, dayNumber, utcToday, levelName } from '../src/lib/knowledge.js';
import {
  NEW, SEEN, LEARNING, FAMILIAR, KNOWN, SECURE, MASTERED, LEVELS, LEVEL_SCORE, TIERS, DECAY_DAYS, DUE_GAP_DAYS,
  MASTERED_GAP_DAYS, SECURE_COLD_DAYS, CLAIMED_DUE_GAP_DAYS,
} from '../src/lib/knowledgeSettings.js';

// Short helpers: a day is 'YYYY-MM-DD'; `d(n)` is January n of a year with no surprises, so gaps are easy to read.
const d = n => `2025-01-${String(n).padStart(2, '0')}`;
const later = (n, days) => new Date(Date.parse(`${d(n)}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const right = (tier, day) => ({ item: 'go', tier, day, right: true, wrong: false });
const wrong = (tier, day) => ({ item: 'go', tier, day, right: false, wrong: true });
const choice = day => right('choice', day);
const toEn = day => right('typed-fr-en', day);
const fromEn = day => right('typed-en-fr', day);
// Cold successes (typed English -> language, nothing else asked that day) on 3 days: Secure. A 21-day gap and one more: Mastered.
const secure = [fromEn(d(1)), fromEn(d(2)), fromEn(d(3))];
const mastered = [...secure, fromEn(later(3, 21))];
const levelOf = (rows, claim = null, today = d(31)) => verbKnowledge(rows, claim, today).level;

test('the levels, their scores and the evidence tiers', () => {
  assert.deepEqual(LEVELS, ['New', 'Seen', 'Learning', 'Familiar', 'Known', 'Secure', 'Mastered']);
  assert.deepEqual(LEVEL_SCORE, [0, 10, 30, 60, 100, 100, 100]);
  assert.deepEqual(TIERS, ['choice', 'typed-fr-en', 'typed-en-fr']);
  assert.equal(levelName(KNOWN), 'Known');
});

test('the tuning numbers keep their relationships: a verb is due again before it decays', () => {
  assert.ok(DUE_GAP_DAYS[KNOWN] < DECAY_DAYS[KNOWN]);
  assert.ok(DUE_GAP_DAYS[SECURE] < DECAY_DAYS[SECURE]);
  assert.ok(DUE_GAP_DAYS[MASTERED] < DECAY_DAYS[MASTERED]);
  assert.ok(CLAIMED_DUE_GAP_DAYS < DECAY_DAYS[KNOWN], 'a claimed Known verb is due before it decays');
  assert.ok(MASTERED_GAP_DAYS <= DECAY_DAYS[SECURE], 'a Secure verb can reach Mastered before it decays');
  assert.equal(SECURE_COLD_DAYS, 3);
  // longer gaps for stronger levels
  const gaps = [SEEN, LEARNING, FAMILIAR, KNOWN, SECURE, MASTERED].map(l => DUE_GAP_DAYS[l]);
  assert.deepEqual(gaps, [...gaps].sort((a, b) => a - b));
  assert.deepEqual(LEVEL_SCORE, [...LEVEL_SCORE].sort((a, b) => a - b));
});

test('an empty history is New, scores 0, and never decays', () => {
  const k = verbKnowledge([], null, d(31));
  assert.deepEqual(k, { level: NEW, shown: NEW, decayed: false, score: 0, claimed: false, lastSeen: null });
  assert.equal(knowledgeOf(new Map(), 'go', d(31)).level, NEW);
});

test('answered but never right is Seen', () => {
  assert.equal(levelOf([wrong('choice', d(1))]), SEEN);
  assert.equal(levelOf([wrong('typed-en-fr', d(1)), wrong('typed-fr-en', d(2))]), SEEN);
});

test('one multiple-choice success is Learning; on two separate days it is Familiar', () => {
  assert.equal(levelOf([choice(d(1))]), LEARNING);
  assert.equal(levelOf([choice(d(1)), choice(d(2))]), FAMILIAR);
});

test('a typed success once is Familiar, on either direction', () => {
  assert.equal(levelOf([toEn(d(1))]), FAMILIAR);
  assert.equal(levelOf([fromEn(d(1))]), FAMILIAR);
});

test('repeats in one day count as one success: it takes separate days', () => {
  // choice-right and typed-right several times in one day: one day's worth
  assert.equal(levelOf([choice(d(1)), toEn(d(1)), fromEn(d(1))]), FAMILIAR);
  assert.equal(levelOf([choice(d(1)), choice(d(1))]), LEARNING);
  // typed on 2 days, including from English, is Known
  assert.equal(levelOf([fromEn(d(1)), toEn(d(2))]), KNOWN);
});

test('Known needs two typed days with at least one from English into the language', () => {
  assert.equal(levelOf([toEn(d(1)), toEn(d(2))]), FAMILIAR, 'typed into English only: not Known');
  assert.equal(levelOf([toEn(d(1)), toEn(d(2)), fromEn(d(3))]), KNOWN);
  assert.equal(levelOf([fromEn(d(1)), fromEn(d(1))]), FAMILIAR, 'one day only');
});

test('multiple choice alone can reach Familiar but never Known, however often', () => {
  const rows = Array.from({ length: 10 }, (_, i) => choice(d(i + 1)));
  assert.equal(levelOf(rows), FAMILIAR);
});

test('multiple choice does not add to the typed days Known needs', () => {
  assert.equal(levelOf([choice(d(1)), fromEn(d(2))]), FAMILIAR);
});

test('Secure: cold English -> language successes on 3 separate days, after Known', () => {
  assert.equal(levelOf([fromEn(d(1)), fromEn(d(2))]), KNOWN, 'two cold days are Known');
  assert.equal(levelOf(secure), SECURE);
  assert.equal(levelOf([fromEn(d(1)), fromEn(d(2)), fromEn(d(2)), fromEn(d(2))]), KNOWN, 'repeats in a day are one day');
});

test('a day is cold only if the verb was asked no other way that day: a language -> English or choice answer spoils it', () => {
  const warm = day => [toEn(day), fromEn(day)];
  assert.equal(levelOf([fromEn(d(1)), fromEn(d(2)), ...warm(d(3))]), KNOWN, 'primed by typed language -> English');
  assert.equal(levelOf([fromEn(d(1)), fromEn(d(2)), choice(d(3)), fromEn(d(3))]), KNOWN, 'primed by multiple choice');
  assert.equal(levelOf([fromEn(d(1)), fromEn(d(2)), wrong('choice', d(3)), fromEn(d(3))]), KNOWN, 'a wrong choice answer is still a sighting');
  // A day that is not cold neither counts nor breaks the run: the cold days do not have to be neighbours.
  assert.equal(levelOf([fromEn(d(1)), fromEn(d(2)), ...warm(d(3)), fromEn(d(4))]), SECURE);
});

test('a typed miss starts the cold run again', () => {
  const rows = [fromEn(d(1)), fromEn(d(2)), wrong('typed-fr-en', d(3)), fromEn(d(4)), fromEn(d(5))];
  assert.equal(levelOf(rows), KNOWN, 'two cold days since the miss');
  assert.equal(levelOf([...rows, fromEn(d(6))]), SECURE, 'the third cold day since the miss');
});

test('only English -> language can be cold: language -> English alone never makes Secure', () => {
  assert.equal(levelOf([fromEn(d(1)), toEn(d(2)), toEn(d(3)), toEn(d(4))]), KNOWN);
});

test('Mastered: Secure, then a cold success 21 or more days after the last typed success', () => {
  assert.equal(levelOf([...secure, fromEn(later(3, 20))], null, later(3, 20)), SECURE, '20 days is not enough');
  assert.equal(levelOf(mastered, null, later(3, 21)), MASTERED);
  assert.equal(levelOf([...secure, toEn(later(3, 21))], null, later(3, 21)), SECURE, 'a language -> English answer is not cold');
  assert.equal(levelOf([...secure, choice(later(3, 40))], null, later(3, 40)), SECURE, 'multiple choice cannot master');
  assert.equal(levelOf([fromEn(d(1)), toEn(d(2)), fromEn(later(2, 21))], null, later(2, 21)), KNOWN, 'Known alone cannot jump to Mastered');
});

test('a typed miss lowers Known to Familiar, Secure to Known and Mastered to Secure; other levels do not fall', () => {
  assert.equal(levelOf([fromEn(d(1)), toEn(d(2)), wrong('typed-en-fr', d(3))]), FAMILIAR);
  assert.equal(levelOf([...mastered, wrong('typed-fr-en', later(3, 22))], null, later(3, 22)), SECURE);
  assert.equal(levelOf([...secure, wrong('typed-fr-en', d(4))]), KNOWN, 'Secure falls to Known, and must earn its cold days again');
  assert.equal(levelOf([...secure, wrong('typed-fr-en', d(4)), fromEn(d(5))]), KNOWN);
  assert.equal(levelOf([toEn(d(1)), wrong('typed-fr-en', d(2))]), FAMILIAR, 'Familiar stays');
  assert.equal(levelOf([choice(d(1)), wrong('typed-fr-en', d(2))]), LEARNING, 'Learning stays');
  assert.equal(levelOf([wrong('typed-fr-en', d(1))]), SEEN);
});

test('a wrong multiple-choice answer never lowers a level', () => {
  assert.equal(levelOf([fromEn(d(1)), toEn(d(2)), wrong('choice', d(3))]), KNOWN);
});

test('a verb falls at most one level a day, however many misses', () => {
  const rows = [...mastered, wrong('typed-fr-en', later(3, 22)), wrong('typed-en-fr', later(3, 22))];
  assert.equal(levelOf(rows, null, later(3, 22)), SECURE);
});

test('a miss stands for its day: a success later the same day does not undo it', () => {
  const rows = [fromEn(d(1)), toEn(d(2)), wrong('typed-fr-en', d(3)), toEn(d(3))];
  assert.equal(levelOf(rows), FAMILIAR);
});

test('a day with a typed miss earns no success credit, so it cannot climb', () => {
  const missThenRight = [wrong('typed-en-fr', d(1)), fromEn(d(1))];
  // the retry that day is practice: nothing earned, still only Seen
  assert.equal(levelOf(missThenRight), SEEN);
  assert.equal(levelOf([...missThenRight, choice(d(1))]), SEEN, 'multiple choice that day earns nothing either');
  // a one-day-apart pair of days where the first is a miss day only counts the second
  assert.equal(levelOf([...missThenRight, toEn(d(2))]), FAMILIAR);
  assert.equal(levelOf([...missThenRight, toEn(d(2)), toEn(d(3))]), FAMILIAR, 'needs from-English as well');
  assert.equal(levelOf([...missThenRight, fromEn(d(2)), toEn(d(3))]), KNOWN);
  // a Familiar verb does not fall, and does not climb, on a miss day
  assert.equal(levelOf([toEn(d(1)), ...missThenRight.map(r => ({ ...r, day: d(2) }))]), FAMILIAR);
  // a verb already Known still drops one step
  assert.equal(levelOf([fromEn(d(1)), toEn(d(2)), ...missThenRight.map(r => ({ ...r, day: d(3) }))]), FAMILIAR);
});

test('one typed success on a later day restores the lost step', () => {
  const rows = [fromEn(d(1)), toEn(d(2)), wrong('typed-fr-en', d(3))];
  assert.equal(levelOf([...rows, toEn(d(4))]), KNOWN);
  assert.equal(levelOf([...rows, choice(d(4))]), FAMILIAR, 'multiple choice does not restore it');
});

test('restoring Mastered also needs its 21-day gap and a cold answer', () => {
  const rows = [...mastered, wrong('typed-fr-en', later(3, 22))];
  assert.equal(levelOf([...rows, fromEn(later(3, 23))], null, later(3, 23)), SECURE, 'too soon after the last success');
  assert.equal(levelOf([...rows, fromEn(later(3, 21 + 22))], null, later(3, 43)), MASTERED);
});

test('the order of rows in the input does not matter', () => {
  const rows = [fromEn(d(1)), toEn(d(2)), wrong('typed-fr-en', d(3)), toEn(d(4))];
  assert.equal(levelOf([...rows].reverse()), levelOf(rows));
  assert.equal(levelOf(rows), KNOWN);
});

test('a digest row with right and wrong together is a miss day', () => {
  const both = { item: 'go', tier: 'typed-en-fr', day: d(1), right: true, wrong: true };
  assert.equal(levelOf([both]), SEEN);
  assert.equal(levelOf([both, toEn(d(2))]), FAMILIAR);
});

test('decay is display-only and one step: Known unseen 30 days shows Familiar, Secure 60 shows Known, Mastered 90 shows Secure', () => {
  const known = [fromEn(d(1)), toEn(d(2))];
  let k = verbKnowledge(known, null, later(2, 29));
  assert.deepEqual([k.level, k.shown, k.decayed, k.score], [KNOWN, KNOWN, false, 100]);
  k = verbKnowledge(known, null, later(2, 30));
  assert.deepEqual([k.level, k.shown, k.decayed, k.score], [KNOWN, FAMILIAR, true, 60]);
  k = verbKnowledge(known, null, later(2, 500));
  assert.equal(k.shown, FAMILIAR, 'capped at one step');

  assert.equal(verbKnowledge(secure, null, later(3, 59)).shown, SECURE);
  k = verbKnowledge(secure, null, later(3, 60));
  assert.deepEqual([k.shown, k.decayed, k.score], [KNOWN, true, 100]);

  assert.equal(verbKnowledge(mastered, null, later(3, 21 + 89)).shown, MASTERED);
  k = verbKnowledge(mastered, null, later(3, 21 + 90));
  assert.deepEqual([k.shown, k.decayed, k.score], [SECURE, true, 100]);
});

test('lower levels do not decay', () => {
  assert.equal(verbKnowledge([toEn(d(1))], null, later(1, 400)).decayed, false);
});

test('a correct answer or a typed miss resets the unseen clock; a wrong multiple-choice answer does not', () => {
  const known = [fromEn(d(1)), toEn(d(2))];
  const at = (extra, days) => verbKnowledge([...known, ...extra], null, later(2, days));
  assert.equal(at([wrong('choice', later(2, 25))], 30).decayed, true, 'a wrong guess leaves the clock alone');
  assert.equal(at([wrong('choice', later(2, 25))], 30).lastSeen, d(2));
  assert.equal(at([choice(later(2, 25))], 30).decayed, false, 'a correct choice answer resets it');
  assert.equal(at([choice(later(2, 25))], 55).decayed, true);
  // a typed miss resets it (and drops the level a step, so check lastSeen)
  assert.equal(at([wrong('typed-fr-en', later(2, 25))], 30).lastSeen, later(2, 25));
  // a verb only ever missed by guessing has no clock
  assert.equal(verbKnowledge([wrong('choice', d(1))], null, d(9)).lastSeen, null);
});

test('a claim sets Known, never Mastered, and is marked claimed', () => {
  const k = verbKnowledge([], { day: d(5) }, d(6));
  assert.deepEqual(k, { level: KNOWN, shown: KNOWN, decayed: false, score: 100, claimed: true, lastSeen: d(5) });
});

test('a claim decays like any Known verb', () => {
  const k = verbKnowledge([], { day: d(5) }, later(5, 30));
  assert.deepEqual([k.shown, k.decayed, k.claimed], [FAMILIAR, true, true]);
});

test('a claim does not lower a verb that is already stronger, and keeps earned evidence', () => {
  assert.equal(levelOf(mastered, { day: later(3, 25) }, later(3, 25)), MASTERED);
});

test('after a claim a typed success clears the marker and a typed miss drops it to Familiar', () => {
  let k = verbKnowledge([toEn(d(6))], { day: d(5) }, d(7));
  assert.deepEqual([k.level, k.claimed], [KNOWN, false]);
  k = verbKnowledge([wrong('typed-fr-en', d(6))], { day: d(5) }, d(7));
  assert.deepEqual([k.level, k.claimed], [FAMILIAR, false]);
  // then one typed success on a later day restores Known only when two typed days have been earned
  k = verbKnowledge([wrong('typed-fr-en', d(6)), toEn(d(7))], { day: d(5) }, d(8));
  assert.equal(k.level, FAMILIAR);
  // multiple choice leaves the claim as it is
  k = verbKnowledge([choice(d(6))], { day: d(5) }, d(7));
  assert.deepEqual([k.level, k.claimed], [KNOWN, true]);
});

test('a claim cannot jump to Mastered on one typed answer', () => {
  const k = verbKnowledge([toEn(later(5, 100))], { day: d(5) }, later(5, 100));
  assert.equal(k.level, KNOWN);
});

test('answers from before a claim still count, and a claim made later wins over a lower level', () => {
  const k = verbKnowledge([wrong('typed-fr-en', d(1))], { day: d(2) }, d(3));
  assert.equal(k.level, KNOWN);
});

test('knowledgeByItem groups a whole language; a verb with no history is New', () => {
  const rows = [
    { item: 'go', tier: 'typed-en-fr', day: d(1), right: true, wrong: false },
    { item: 'go', tier: 'typed-fr-en', day: d(2), right: true, wrong: false },
    { item: 'eat', tier: 'choice', day: d(1), right: false, wrong: true },
  ];
  const map = knowledgeByItem(rows, [{ item: 'see', day: d(3) }], d(4));
  assert.equal(map.get('go').level, KNOWN);
  assert.equal(map.get('eat').level, SEEN);
  assert.deepEqual([map.get('see').level, map.get('see').claimed], [KNOWN, true]);
  assert.equal(knowledgeOf(map, 'sleep', d(4)).level, NEW);
});

test('bad input is refused loudly', () => {
  assert.throws(() => verbKnowledge([{ item: 'go', tier: 'speech', day: d(1), right: true }], null, d(2)), /tier/);
  assert.throws(() => verbKnowledge([choice('1 Jan')], null, d(2)), /Bad day/);
  assert.throws(() => verbKnowledge([], null, 'today'), /Bad day/);
  assert.equal(dayNumber('1970-01-02'), 1);
  assert.match(utcToday(new Date('2025-03-04T23:59:59Z')), /^2025-03-04$/);
});
