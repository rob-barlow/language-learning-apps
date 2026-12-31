import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LADDER, TOP_RUNG, MAX_ATTEMPTS, startRung, nextRung, afterAnswer, planSitting, dueCount, STEPS, stepsAfter, askingOrder, requeueGap, REQUEUE_RANGE,
} from '../src/lib/sitting.js';
import { buildBlocks, frontierIndex } from '../src/lib/roadmap.js';
import { decksOf } from '../src/decks/index.js';
import { knowledgeByItem } from '../src/lib/knowledge.js';
import { NEW, SEEN, LEARNING, FAMILIAR, KNOWN, SECURE, MASTERED, DUE_GAP_DAYS, DECAY_DAYS, CLAIMED_DUE_GAP_DAYS } from '../src/lib/knowledgeSettings.js';

const verbs = Array.from({ length: 100 }, (_, i) => ({ rank: i + 1, verb: `v${i + 1}`, english: `to v${i + 1}` }));
const deck = decksOf({ verbs }).verbs; // the Verbs deck of a made-up language with these verbs
const TODAY = '2026-12-14';
const ago = n => new Date(Date.UTC(2026, 11, 14 - n)).toISOString().slice(0, 10);
const row = (verb, tier, day, right = true) => ({ item: `v${verb}`, tier, day: ago(day), right, wrong: !right });
const typedOnce = (verb, day) => row(verb, 'typed-fr-en', day); // Familiar
const knownRows = (verb, day = 5) => [row(verb, 'typed-en-fr', day + 1), row(verb, 'typed-fr-en', day)]; // Known, last seen `day` ago
const plan = (rows, claims = [], opts = {}) => {
  const knowledge = knowledgeByItem(rows, claims, TODAY);
  const blocks = buildBlocks(deck, knowledge);
  return planSitting({ deck, items: verbs, knowledge, blocks, frontier: frontierIndex(blocks), today: TODAY, ...opts });
};
const names = p => p.map(i => i.item.verb);

test('the ladder: choice, then typed into English, then typed into the language', () => {
  assert.deepEqual(LADDER, [
    { format: 'choice', dir: 'fr-en' }, { format: 'choice', dir: 'en-fr' },
    { format: 'typed', dir: 'fr-en' }, { format: 'typed', dir: 'en-fr' },
  ]);
  assert.equal(TOP_RUNG, 3);
});

test('a verb starts on the rung that fits what the player knows', () => {
  assert.deepEqual([NEW, SEEN, LEARNING, FAMILIAR, KNOWN, SECURE, MASTERED].map(startRung), [0, 0, 1, 2, 3, 3, 3]);
});

test('a right answer climbs a rung and a wrong one drops a rung, within the ladder', () => {
  assert.equal(nextRung(0, true), 1);
  assert.equal(nextRung(3, true), 3);
  assert.equal(nextRung(2, false), 1);
  assert.equal(nextRung(0, false), 0);
});

test('afterAnswer: a verb comes round again one rung up or down, and is finished at the top', () => {
  assert.deepEqual(afterAnswer({ item: 'a', rung: 0 }, true), { next: { item: 'a', rung: 1, attempts: 1 }, finished: false });
  assert.deepEqual(afterAnswer({ item: 'a', rung: 2, attempts: 3 }, false), { next: { item: 'a', rung: 1, attempts: 4 }, finished: false });
  assert.deepEqual(afterAnswer({ item: 'a', rung: TOP_RUNG }, true), { next: null, finished: true });
  assert.equal(afterAnswer({ item: 'a', rung: TOP_RUNG }, false).next.rung, TOP_RUNG - 1, 'a miss at the top drops a rung');
});

test('a verb that will not stick leaves the sitting after MAX_ATTEMPTS questions', () => {
  let entry = { item: 'a', rung: 0 };
  let asked = 0;
  while (entry) {
    asked += 1;
    entry = afterAnswer(entry, false).next;
  }
  assert.equal(asked, MAX_ATTEMPTS);
});

test('a brand-new player gets five new verbs, in rank order, on the easiest rung', () => {
  const p = plan([]);
  assert.deepEqual(names(p), ['v1', 'v2', 'v3', 'v4', 'v5']);
  assert.ok(p.every(i => i.kind === 'new' && i.rung === 0));
});

test('due verbs come first, oldest first, whatever their rank', () => {
  // v50 last seen 30 days ago and v3 5 days ago, both Familiar (due after 2 days), v7 seen today
  const p = plan([typedOnce(50, 30), typedOnce(3, 5), typedOnce(7, 0)], [], { maxNew: 0 });
  assert.deepEqual(names(p).slice(0, 2), ['v50', 'v3']);
  assert.equal(p[0].kind, 'due');
  assert.notEqual(p.find(i => i.item.verb === 'v7').kind, 'due', 'v7 was seen today: it can only come in as one of the weakest');
});

test('nothing is due before its gap: a Known verb waits 3 days (it needs cold answers on separate days to become Secure)', () => {
  assert.equal(DUE_GAP_DAYS[KNOWN], 3);
  assert.ok(!names(plan(knownRows(2, 2), [], { maxNew: 0 })).includes('v2'));
  assert.ok(names(plan(knownRows(2, 3), [], { maxNew: 0 })).includes('v2'));
});

test('a Secure verb waits 21 days', () => {
  assert.equal(DUE_GAP_DAYS[SECURE], 21);
  // three cold days in a row, the last `day` days ago
  const secureRows = day => [row(2, 'typed-en-fr', day + 2), row(2, 'typed-en-fr', day + 1), row(2, 'typed-en-fr', day)];
  assert.ok(!names(plan(secureRows(20), [], { maxNew: 0 })).includes('v2'));
  assert.ok(names(plan(secureRows(21), [], { maxNew: 0 })).includes('v2'));
});

test('a verb Known only by a claim is not due for 21 days, not 3', () => {
  const claimedOn = n => [{ item: 'v2', day: ago(n) }];
  assert.ok(!names(plan([], claimedOn(5), { maxNew: 0 })).includes('v2'));
  assert.ok(names(plan([], claimedOn(CLAIMED_DUE_GAP_DAYS), { maxNew: 0 })).includes('v2'));
});

test('a Known verb past its due gap starts on the typed rung', () => {
  assert.ok(DECAY_DAYS[KNOWN] > DUE_GAP_DAYS[KNOWN]);
  const p = plan(knownRows(2, DUE_GAP_DAYS[KNOWN] + 2), [], { maxNew: 0 });
  const item = p.find(i => i.item.verb === 'v2');
  assert.deepEqual([item.kind, item.rung], ['due', TOP_RUNG]);
});

test('a Known verb unseen long enough to show as Familiar is still asked cold, on the top rung', () => {
  const p = plan(knownRows(2, DECAY_DAYS[KNOWN] + 10), [], { maxNew: 0 });
  const item = p.find(i => i.item.verb === 'v2');
  assert.deepEqual([item.kind, item.rung], ['due', TOP_RUNG]);
});

test('a verb that really fell to Familiar after a miss starts on the typed language -> English rung', () => {
  const rows = [...knownRows(2, 10), row(2, 'typed-fr-en', 5, false)];
  const item = plan(rows, [], { maxNew: 0 }).find(i => i.item.verb === 'v2');
  assert.deepEqual([item.kind, item.rung], ['due', 2]);
});

test('after due verbs come the weakest of the frontier block, then new verbs', () => {
  // v1-v4 Familiar and seen today (not due): the frontier is block 1; v1 is stronger than v5 (Seen) and v6 (Learning)
  const rows = [
    typedOnce(1, 0), typedOnce(2, 0), typedOnce(3, 0), typedOnce(4, 0),
    row(5, 'choice', 0, false), // Seen: but a wrong choice answer does not reset the due clock, so it is due
    row(6, 'choice', 0), // Learning, seen today
  ];
  const p = plan(rows);
  assert.deepEqual(p.map(i => [i.item.verb, i.kind]), [
    ['v5', 'due'], ['v6', 'weak'], ['v1', 'weak'], ['v2', 'weak'], ['v3', 'weak'], ['v4', 'weak'],
    ['v7', 'new'], ['v8', 'new'], ['v9', 'new'], ['v10', 'new'], ['v11', 'new'],
  ]);
});

test('a sitting holds at most 15 verbs and at most 5 of them new', () => {
  const rows = Array.from({ length: 20 }, (_, i) => typedOnce(i + 1, 10)); // twenty due Familiar verbs
  const p = plan(rows);
  assert.equal(p.length, 15);
  assert.ok(p.every(i => i.kind === 'due'), 'due verbs fill the sitting, so no new ones');
  const few = plan(Array.from({ length: 3 }, (_, i) => typedOnce(i + 1, 10)));
  assert.equal(few.filter(i => i.kind === 'new').length, 5);
  assert.equal(few.length, 8);
});

test('Known verbs that are not due, and claimed ones, are left alone', () => {
  const p = names(plan([...knownRows(1, 1)], [{ item: 'v2', day: ago(1) }], { maxNew: 0 }));
  assert.deepEqual(p, []);
});

test('each verb appears once', () => {
  const rows = [typedOnce(1, 30), row(2, 'choice', 1, false)];
  const p = names(plan(rows));
  assert.equal(new Set(p).size, p.length);
});

test('when everything is learned and nothing is due there is nothing to plan', () => {
  const rows = verbs.flatMap(v => knownRows(v.rank, 1));
  assert.deepEqual(plan(rows), []);
});

test('a sitting for a whole group takes every unfinished verb, not just the frontier block, and as many new as it has', () => {
  const rows = [typedOnce(50, 0)]; // Familiar and seen today: not due, and far from the frontier block (1-10)
  assert.ok(!names(plan(rows)).includes('v50'), 'the usual sitting leaves it for later');
  const all = plan(rows, [], { size: 100, maxNew: 100, weakIn: 'all' });
  assert.equal(all.find(i => i.item.verb === 'v50').kind, 'weak');
  assert.equal(all.length, 100, 'one entry per verb of the group, new ones included');
  assert.equal(all.filter(i => i.kind === 'new').length, 99);
});

test('dueCount: seen verbs past their gap are due, new verbs and ones seen today are not', () => {
  const knowledge = knowledgeByItem([
    ...knownRows(1, 30), // Known, last seen 30 days ago: due (gap 21)
    ...knownRows(2, 1), // Known, seen yesterday: not due
  ], [], TODAY);
  assert.equal(dueCount(deck, verbs.slice(0, 5), knowledge, TODAY), 1, 'v3 to v5 are New');
  assert.equal(dueCount(deck, [], knowledge, TODAY), 0);
});

test('progress counts steps: a right answer adds one, a wrong one takes one off, never below 0', () => {
  assert.equal(STEPS, 4);
  assert.deepEqual([0, 1, 2, 3].map(r => stepsAfter(r, true)), [1, 2, 3, 4], 'step 1 to 2 counts, and the top step makes 4');
  assert.deepEqual([0, 1, 2, 3].map(r => stepsAfter(r, false)), [0, 0, 1, 2]);
});

// A small seeded generator, so a shuffle in a test can be repeated
const seeded = seed => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

test('askingOrder keeps exactly the planned verbs, leaves the plan alone, and is not in rank order', () => {
  const planned = plan([]); // all new: planned in rank order
  const before = names(planned);
  const asked = askingOrder(planned, seeded(1));
  assert.deepEqual(names(planned), before, 'the plan itself is not reordered');
  assert.deepEqual(names(asked).sort(), [...before].sort());
  assert.notDeepEqual(names(asked), before);
});

test('askingOrder gives different orders for different randomness', () => {
  const planned = plan([]);
  const a = names(askingOrder(planned, seeded(1)));
  const b = names(askingOrder(planned, seeded(2)));
  assert.notDeepEqual(a, b);
});

test('the shuffle still covers every due verb', () => {
  const rows = [1, 2, 3].flatMap(n => knownRows(n, 30)); // Known and long unseen: due
  const planned = plan(rows);
  const due = planned.filter(i => i.kind === 'due').map(i => i.item.verb);
  assert.equal(due.length, 3);
  const asked = names(askingOrder(planned, seeded(7)));
  for (const v of due) assert.ok(asked.includes(v));
});

test('requeueGap is always within its range, and every value in it turns up', () => {
  const seen = new Set();
  const random = seeded(3);
  for (let i = 0; i < 500; i++) {
    const gap = requeueGap(random);
    assert.ok(gap >= REQUEUE_RANGE.min && gap <= REQUEUE_RANGE.max);
    seen.add(gap);
  }
  assert.equal(seen.size, REQUEUE_RANGE.max - REQUEUE_RANGE.min + 1);
  assert.equal(requeueGap(() => 0), REQUEUE_RANGE.min);
  assert.equal(requeueGap(() => 0.999999), REQUEUE_RANGE.max);
});
