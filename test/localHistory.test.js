import test from 'node:test';
import assert from 'node:assert/strict';
import {
  tierOf, answerEvent, addAnswer, rowsFromEvents, trim, toDigest, mergeDigests, uploadPayloads, readSaved, inDeck,
  LOCAL_DAYS_PER_VERB_TIER, MAX_LOCAL_ROWS, MAX_UPLOAD_ROWS,
} from '../src/lib/localHistory.js';
import fr from '../src/languages/fr/index.js';
import { knowledgeByItem } from '../src/lib/knowledge.js';
import { SEEN, LEARNING, FAMILIAR } from '../src/lib/knowledgeSettings.js';

const card = (over = {}) => ({ v: { verb: 'aller' }, mode: 'meaning', dir: 'fr-en', ...over });
const ev = (over = {}) => ({ deck: 'verbs', item: 'aller', tier: 'typed-fr-en', day: '2026-12-01', correct: true, correction: false, ...over });

test('the tier comes from how the card was answered; conjugation is not tracked', () => {
  assert.equal(tierOf(card()), 'typed-fr-en');
  assert.equal(tierOf(card({ dir: 'en-fr' })), 'typed-en-fr');
  assert.equal(tierOf(card({ format: 'choice' })), 'choice');
  assert.equal(tierOf(card({ format: 'choice', dir: 'en-fr' })), 'choice');
  assert.equal(tierOf(card({ mode: 'conj', tense: 'presente' })), null);
  assert.equal(answerEvent(card({ mode: 'conj' }), true, false, '2026-12-01', fr), null);
  assert.deepEqual(answerEvent(card(), 1, 0, '2026-12-01', fr), ev());
});

test('answers on the same verb, tier and day share a row; other days and tiers do not', () => {
  let rows = [];
  for (const e of [ev(), ev({ correct: false }), ev({ day: '2026-12-02' }), ev({ tier: 'choice' })]) rows = addAnswer(rows, e);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], { deck: 'verbs', item: 'aller', tier: 'typed-fr-en', day: '2026-12-01', ok: 1, miss: 1 });
});

test("'Count as correct' cancels one miss and earns nothing; with no miss it does nothing", () => {
  let rows = addAnswer([], ev({ correct: false }));
  rows = addAnswer(rows, ev({ correct: true, correction: true }));
  assert.deepEqual(toDigest(rows), [{ item: 'aller', tier: 'typed-fr-en', day: '2026-12-01', right: false, wrong: false }]);

  assert.deepEqual(addAnswer([], ev({ correction: true })), []);
  const two = rowsFromEvents([ev({ correct: false }), ev({ correct: false }), ev({ correction: true })]);
  assert.equal(two[0].miss, 1, 'only one miss is cancelled');
});

test('addAnswer does not change the rows it was given', () => {
  const rows = rowsFromEvents([ev()]);
  const copy = JSON.parse(JSON.stringify(rows));
  addAnswer(rows, ev());
  addAnswer(rows, ev({ correction: true }));
  assert.deepEqual(rows, copy);
});

test('a corrected miss leaves the verb Seen, not Learning or Familiar', () => {
  const rows = rowsFromEvents([ev({ correct: false }), ev({ correction: true })]);
  const map = knowledgeByItem(toDigest(rows), [], '2026-12-02');
  assert.equal(map.get('aller').level, SEEN);
  const typedOnce = knowledgeByItem(toDigest(rowsFromEvents([ev()])), [], '2026-12-02');
  assert.equal(typedOnce.get('aller').level, FAMILIAR);
  const choiceOnce = knowledgeByItem(toDigest(rowsFromEvents([ev({ tier: 'choice' })])), [], '2026-12-02');
  assert.equal(choiceOnce.get('aller').level, LEARNING);
});

test('trim keeps the newest 20 days of each verb and tier, and caps the total', () => {
  const day = n => `2026-11-${String(n).padStart(2, '0')}`;
  const many = Array.from({ length: 25 }, (_, i) => ({ deck: 'verbs', item: 'aller', tier: 'choice', day: day(i + 1), ok: 1, miss: 0 }));
  const kept = trim(many);
  assert.equal(kept.length, LOCAL_DAYS_PER_VERB_TIER);
  assert.equal(kept.at(-1).day, day(6)); // days 6..25 survive
  const wide = Array.from({ length: MAX_LOCAL_ROWS + 10 }, (_, i) => ({ deck: 'verbs', item: `v${i}`, tier: 'choice', day: '2026-11-01', ok: 1, miss: 0 }));
  assert.equal(trim(wide).length, MAX_LOCAL_ROWS);
});

test('mergeDigests combines rows for the same verb, tier and day', () => {
  const a = [{ item: 'aller', tier: 'choice', day: '2026-12-01', right: true, wrong: false }];
  const b = [
    { item: 'aller', tier: 'choice', day: '2026-12-01', right: false, wrong: true },
    { item: 'voir', tier: 'choice', day: '2026-12-01', right: true, wrong: false },
  ];
  const merged = mergeDigests(a, b);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged.find(r => r.item === 'aller'), { ...a[0], wrong: true });
  assert.equal(a[0].wrong, false, 'the inputs are not changed');
});

test('the upload carries the newest usable rows (up to the API limit) and the claims', () => {
  const rows = [
    { deck: 'verbs', item: 'a', tier: 'choice', day: '2026-12-01', ok: 0, miss: 0 }, // a corrected miss: nothing to store
    { deck: 'verbs', item: 'b', tier: 'choice', day: '2026-12-01', ok: 1, miss: 0 },
  ];
  const claims = [{ deck: 'verbs', item: 'c', day: '2026-12-01' }];
  assert.deepEqual(uploadPayloads(rows, claims), [{
    deck: 'verbs',
    rows: [{ item: 'b', tier: 'choice', day: '2026-12-01', right: true, wrong: false }],
    claims: [{ item: 'c', day: '2026-12-01' }],
  }]);
  const lots = Array.from({ length: MAX_UPLOAD_ROWS + 5 }, (_, i) => ({ deck: 'verbs', item: `v${i}`, tier: 'choice', day: '2026-12-01', ok: 1, miss: 0 }));
  assert.equal(uploadPayloads(lots, [])[0].rows.length, MAX_UPLOAD_ROWS);
});

test('a history saved before decks (when items were called verbs) is read in the new shape, as Verbs; junk is not a history', () => {
  const old = { rows: [{ verb: 'aller', tier: 'choice', day: '2026-12-01', ok: 1, miss: 0 }], claims: [{ verb: 'voir', day: '2026-12-02' }] };
  assert.deepEqual(readSaved(old), {
    rows: [{ deck: 'verbs', item: 'aller', tier: 'choice', day: '2026-12-01', ok: 1, miss: 0 }],
    claims: [{ deck: 'verbs', item: 'voir', day: '2026-12-02' }],
  });
  assert.deepEqual(readSaved(readSaved(old)), readSaved(old), 'reading it twice changes nothing');
  assert.equal(readSaved(null), null);
  assert.equal(readSaved({ rows: [] }), null);
});

test('the same text in two decks is two items: rows, trimming and the upload keep them apart', () => {
  const phrase = ev({ deck: 'phrases', item: 'aller' });
  const rows = rowsFromEvents([ev(), phrase, phrase]);
  assert.deepEqual(rows.map(r => [r.deck, r.ok]), [['verbs', 1], ['phrases', 2]]);
  assert.equal(trim(rows).length, 2);
  assert.deepEqual(inDeck('phrases', rows).map(r => r.ok), [2]);

  const payloads = uploadPayloads(rows, [{ deck: 'phrases', item: 'x', day: '2026-12-01' }]);
  assert.deepEqual(payloads.map(p => [p.deck, p.rows.length, p.claims.length]), [['verbs', 1, 0], ['phrases', 1, 1]]);
  assert.deepEqual(uploadPayloads([], []), [], 'nothing to offer: no payloads');
});
