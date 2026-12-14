import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOCK_SIZE, buildBlocks, frontierIndex, windowItems, blockTodo, knownCount, practiceSettings,
} from '../src/lib/roadmap.js';
import { parseHash, practiceHash } from '../src/lib/route.js';
import { knowledgeByVerb } from '../src/lib/knowledge.js';
import { FAMILIAR, KNOWN } from '../src/lib/knowledgeSettings.js';

const verbs = n => Array.from({ length: n }, (_, i) => ({ rank: i + 1, verb: `v${i + 1}`, english: `to v${i + 1}` }));
// A digest in which each listed verb was typed right from English on two days: Known.
const known = (...names) => names.flatMap(verb => ['2026-12-01', '2026-12-02'].map(day => ({ verb, tier: 'typed-en-fr', day, right: true, wrong: false })));
const familiar = (...names) => names.map(verb => ({ verb, tier: 'typed-fr-en', day: '2026-12-02', right: true, wrong: false }));
const TODAY = '2026-12-05';
const blocksFor = (n, rows = []) => buildBlocks(verbs(n), knowledgeByVerb(rows, [], TODAY));

test('verbs fall into blocks of ten ranks, 1-10, 11-20 ...', () => {
  const blocks = blocksFor(100);
  assert.equal(blocks.length, 10);
  assert.deepEqual([blocks[0].from, blocks[0].to, blocks[1].from, blocks[9].to], [1, 10, 11, 100]);
  assert.ok(blocks.every(b => b.verbs.length === BLOCK_SIZE));
  assert.equal(blocksFor(25).at(-1).verbs.length, 5, 'a short last block');
});

test('a block with no history is 0%; its percent is the average score of its verbs', () => {
  assert.equal(blocksFor(20)[0].percent, 0);
  const blocks = blocksFor(20, known('v1', 'v2', 'v3', 'v4', 'v5')); // five Known (85) and five New (0)
  assert.equal(blocks[0].percent, 43); // 425 / 10 rounded
  assert.equal(blocks[1].percent, 0);
});

test('every verb carries its level, and what is shown can be lower than what was earned', () => {
  const rows = known('v1');
  const stale = buildBlocks(verbs(10), knowledgeByVerb(rows, [], '2027-01-30'))[0].verbs[0]; // unseen for 60 days
  assert.deepEqual([stale.level, stale.shown, stale.decayed], [KNOWN, FAMILIAR, true]);
  const claimed = buildBlocks(verbs(10), knowledgeByVerb([], [{ verb: 'v2', day: '2026-12-04' }], TODAY))[0].verbs[1];
  assert.deepEqual([claimed.shown, claimed.claimed], [KNOWN, true]);
});

test('the frontier is the first block where fewer than 8 of 10 are Familiar or better', () => {
  const eight = Array.from({ length: 8 }, (_, i) => `v${i + 1}`);
  assert.equal(frontierIndex(blocksFor(30)), 0, 'a new player starts at the first block');
  assert.equal(frontierIndex(blocksFor(30, familiar(...eight.slice(0, 7)))), 0, 'seven is not enough');
  assert.equal(frontierIndex(blocksFor(30, familiar(...eight))), 1, 'eight is');
  const first20 = Array.from({ length: 20 }, (_, i) => `v${i + 1}`);
  assert.equal(frontierIndex(blocksFor(30, familiar(...first20))), 2);
});

test('the frontier skips back when verbs have gone stale, and rests on the last block when everything is done', () => {
  const all = Array.from({ length: 20 }, (_, i) => `v${i + 1}`);
  assert.equal(frontierIndex(buildBlocks(verbs(20), knowledgeByVerb(known(...all), [], TODAY))), 1, 'all Known: the last block');
  // Known verbs unseen for 40 days show as Familiar, which still counts, so the frontier does not move back
  assert.equal(frontierIndex(buildBlocks(verbs(20), knowledgeByVerb(known(...all), [], '2027-01-15'))), 1);
  // Familiar verbs do not decay at all
  assert.equal(frontierIndex(buildBlocks(verbs(20), knowledgeByVerb(familiar(...all), [], '2027-06-01'))), 1);
});

test('a short last block needs only the verbs it has', () => {
  const blocks = blocksFor(13, familiar('v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v11', 'v12', 'v13'));
  assert.equal(frontierIndex(blocks), 1, 'block 1 is done, the 3-verb block needs all 3 and has them: the last block stays');
});

test('the window: the block before, the frontier and two ahead, with a fold either side', () => {
  const blocks = blocksFor(1000);
  const items = windowItems(blocks, 3);
  assert.deepEqual(items.map(i => i.type === 'fold' ? `fold ${i.side} ${i.from}-${i.to}` : `${i.block.from}-${i.block.to}`),
    ['fold before 1-20', '21-30', '31-40', '41-50', '51-60', 'fold after 61-1000']);
  assert.equal(items[0].blocks, 2);
  assert.equal(items.at(-1).blocks, 94);
});

test('the window has no fold where there is nothing to fold', () => {
  const blocks = blocksFor(100);
  assert.deepEqual(windowItems(blocks, 0).map(i => i.type === 'fold' ? 'fold' : i.block.from), [1, 11, 21, 'fold']);
  assert.deepEqual(windowItems(blocks, 1).map(i => i.type === 'fold' ? 'fold' : i.block.from), [1, 11, 21, 31, 'fold']);
  assert.deepEqual(windowItems(blocks, 9).map(i => i.type === 'fold' ? 'fold' : i.block.from), ['fold', 81, 91]);
  assert.deepEqual(windowItems(blocksFor(30), 0).map(i => i.type), ['block', 'block', 'block']);
});

test('show all lists every block and no folds', () => {
  const items = windowItems(blocksFor(100), 4, true);
  assert.equal(items.length, 10);
  assert.ok(items.every(i => i.type === 'block'));
});

test('a fold shows the average of the blocks it hides', () => {
  const blocks = blocksFor(60, known(...Array.from({ length: 20 }, (_, i) => `v${i + 1}`)));
  const fold = windowItems(blocks, 3)[0];
  assert.deepEqual([fold.side, fold.from, fold.to, fold.percent], ['before', 1, 20, 85]);
});

test('what is left to do in a block: to start, to check, to firm up', () => {
  const rows = [...known('v1'), ...familiar('v2', 'v3', 'v4')];
  const fresh = buildBlocks(verbs(10), knowledgeByVerb(rows, [], TODAY))[0];
  assert.deepEqual(blockTodo(fresh), { toStart: 6, toCheck: 0, toFirmUp: 3 }); // v1 is Known: nothing left to do
  // 40 days later the Known verb needs a quick check; Familiar verbs do not decay
  const later = buildBlocks(verbs(10), knowledgeByVerb(rows, [], '2027-01-14'))[0];
  assert.deepEqual(blockTodo(later), { toStart: 6, toCheck: 1, toFirmUp: 3 });
});

test('how many verbs are known (as shown)', () => {
  assert.equal(knownCount(blocksFor(20, known('v1', 'v15'))), 2);
  assert.equal(knownCount(blocksFor(20, familiar('v1'))), 0);
});

test('practising a block asks exactly its ranks, in meaning mode, whatever the other settings say', () => {
  const settings = { mode: 'conj', dir: 'en-fr', format: 'choice', bands: [100, 300], custom: null, pile: 'dont', tenses: ['presente'] };
  const range = { from: 31, to: 40 };
  const effective = practiceSettings(settings, range);
  assert.deepEqual([effective.mode, effective.bands, effective.custom, effective.pile], ['meaning', [], range, 'all']);
  assert.deepEqual([effective.dir, effective.format], ['en-fr', 'choice'], 'direction and format stay the player\'s');
  assert.equal(practiceSettings(settings, null), settings);
  assert.deepEqual(settings.bands, [100, 300], 'the player\'s own settings are not changed');
});

test('addresses: the path, free practice, and a block', () => {
  assert.deepEqual(parseHash(''), { page: 'path', range: null });
  assert.deepEqual(parseHash('#/'), { page: 'path', range: null });
  assert.deepEqual(parseHash('#/nonsense'), { page: 'path', range: null });
  assert.deepEqual(parseHash('#/practice'), { page: 'practice', range: null });
  assert.deepEqual(parseHash('#/practice/31-40'), { page: 'practice', range: { from: 31, to: 40 } });
  assert.deepEqual(parseHash('#/practice/40-31'), { page: 'practice', range: null });
  assert.deepEqual(parseHash('#/practice/0-5'), { page: 'practice', range: null });
  assert.equal(practiceHash({ from: 31, to: 40 }), '#/practice/31-40');
  assert.equal(practiceHash(null), '#/practice');
  assert.deepEqual(parseHash(practiceHash({ from: 1, to: 10 })).range, { from: 1, to: 10 });
});
