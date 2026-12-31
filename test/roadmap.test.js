import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOCK_SIZE, buildBlocks, frontierIndex, windowBlocks, overallPercent, buildGroups, scopeTo, knownCount, practiceSettings, groupsShown,
} from '../src/lib/roadmap.js';
import { parseHash, practiceHash, nextHash, testHash, groupHash } from '../src/lib/route.js';
import { decksOf } from '../src/decks/index.js';
import { knowledgeByItem } from '../src/lib/knowledge.js';
import { FAMILIAR, KNOWN } from '../src/lib/knowledgeSettings.js';

const verbs = n => Array.from({ length: n }, (_, i) => ({ rank: i + 1, verb: `v${i + 1}`, english: `to v${i + 1}` }));
// A digest in which each listed verb was typed right from English on two days: Known.
const known = (...names) => names.flatMap(verb => ['2026-12-01', '2026-12-02'].map(day => ({ item: verb, tier: 'typed-en-fr', day, right: true, wrong: false })));
const familiar = (...names) => names.map(verb => ({ item: verb, tier: 'typed-fr-en', day: '2026-12-02', right: true, wrong: false }));
const TODAY = '2026-12-05';
// the Verbs deck of a made-up language with these verbs
const deckOf = items => decksOf({ verbs: items }).verbs;
const blocksFor = (n, rows = []) => buildBlocks(deckOf(verbs(n)), knowledgeByItem(rows, [], TODAY));

test('verbs fall into blocks of ten ranks, 1-10, 11-20 ...', () => {
  const blocks = blocksFor(100);
  assert.equal(blocks.length, 10);
  assert.deepEqual([blocks[0].from, blocks[0].to, blocks[1].from, blocks[9].to], [1, 10, 11, 100]);
  assert.ok(blocks.every(b => b.items.length === BLOCK_SIZE));
  assert.equal(blocksFor(25).at(-1).items.length, 5, 'a short last block');
});

test('a block with no history is 0%; its percent is the average score of its verbs', () => {
  assert.equal(blocksFor(20)[0].percent, 0);
  const blocks = blocksFor(20, known('v1', 'v2', 'v3', 'v4', 'v5')); // five Known (100) and five New (0)
  assert.equal(blocks[0].percent, 50);
  assert.equal(blocks[1].percent, 0);
});

test('every verb carries its level, and what is shown can be lower than what was earned', () => {
  const rows = known('v1');
  const stale = buildBlocks(deckOf(verbs(10)), knowledgeByItem(rows, [], '2027-01-30'))[0].items[0]; // unseen for 60 days
  assert.deepEqual([stale.level, stale.shown, stale.decayed], [KNOWN, FAMILIAR, true]);
  const claimed = buildBlocks(deckOf(verbs(10)), knowledgeByItem([], [{ item: 'v2', day: '2026-12-04' }], TODAY))[0].items[1];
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
  assert.equal(frontierIndex(buildBlocks(deckOf(verbs(20)), knowledgeByItem(known(...all), [], TODAY))), 1, 'all Known: the last block');
  // Known verbs unseen for 40 days show as Familiar, which still counts, so the frontier does not move back
  assert.equal(frontierIndex(buildBlocks(deckOf(verbs(20)), knowledgeByItem(known(...all), [], '2027-01-15'))), 1);
  // Familiar verbs do not decay at all
  assert.equal(frontierIndex(buildBlocks(deckOf(verbs(20)), knowledgeByItem(familiar(...all), [], '2027-06-01'))), 1);
});

test('a short last block needs only the verbs it has', () => {
  const blocks = blocksFor(13, familiar('v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v11', 'v12', 'v13'));
  assert.equal(frontierIndex(blocks), 1, 'block 1 is done, the 3-verb block needs all 3 and has them: the last block stays');
});

test('the window: the block before, the frontier and two ahead', () => {
  const blocks = blocksFor(1000);
  assert.deepEqual(windowBlocks(blocks, 3).map(b => `${b.from}-${b.to}`), ['21-30', '31-40', '41-50', '51-60']);
});

test('the window is cut short at either end of the path', () => {
  const blocks = blocksFor(100);
  assert.deepEqual(windowBlocks(blocks, 0).map(b => b.from), [1, 11, 21]);
  assert.deepEqual(windowBlocks(blocks, 1).map(b => b.from), [1, 11, 21, 31]);
  assert.deepEqual(windowBlocks(blocks, 9).map(b => b.from), [81, 91]);
  assert.deepEqual(windowBlocks(blocksFor(10), 0).map(b => b.from), [1]);
});

test('the overall percent is the average of every verb, so a short block counts for less', () => {
  assert.equal(overallPercent(blocksFor(60)), 0);
  assert.equal(overallPercent(blocksFor(60, known(...Array.from({ length: 10 }, (_, i) => `v${i + 51}`)))), 17); // 10 of 60
  // 15 verbs: a block of 10 (New) and a block of 5 (all Known): 5 of 15
  assert.equal(overallPercent(blocksFor(15, known('v11', 'v12', 'v13', 'v14', 'v15'))), 33);
});

test('blocks are grouped in hundreds, each with the average of its verbs', () => {
  const groups = buildGroups(blocksFor(250, known(...Array.from({ length: 100 }, (_, i) => `v${i + 1}`))));
  assert.deepEqual(groups.map(g => [g.from, g.to, g.blocks.length, g.percent]), [[1, 100, 10, 100], [101, 200, 10, 0], [201, 250, 5, 0]]);
});

test('a group is weighed by its verbs, so a short last block counts for less', () => {
  // 105 verbs: the second group is one block of 5; its 5 verbs are Known, the rest of the path is New
  const [, tail] = buildGroups(blocksFor(105, known('v101', 'v102', 'v103', 'v104', 'v105')));
  assert.deepEqual([tail.from, tail.to, tail.percent], [101, 105, 100]);
  const mixed = buildGroups(blocksFor(100, known('v1', 'v2', 'v3', 'v4', 'v5')))[0];
  assert.equal(mixed.percent, 5, '5 Known verbs of 100');
});

test('a small language is one group', () => {
  const groups = buildGroups(blocksFor(30));
  assert.deepEqual(groups.map(g => [g.from, g.to]), [[1, 30]]);
});

test('how many verbs are known (as shown)', () => {
  assert.equal(knownCount(blocksFor(20, known('v1', 'v15'))), 2);
  assert.equal(knownCount(blocksFor(20, familiar('v1'))), 0);
});

test('practising a block asks exactly its ranks, in meaning mode, always guided, whatever the other settings say', () => {
  const settings = { mode: 'conj', dir: 'en-fr', format: 'choice', bands: [100, 300], custom: null, hideKnown: true, guided: false, tenses: ['presente'] };
  const range = { from: 31, to: 40 };
  const effective = practiceSettings(settings, range);
  assert.deepEqual([effective.mode, effective.bands, effective.custom, effective.hideKnown, effective.guided], ['meaning', [], range, false, true]);
  assert.equal(practiceSettings(settings, null), settings);
  assert.deepEqual(settings.bands, [100, 300], 'the player\'s own settings are not changed');
});

test('addresses: the path, free practice, and a block', () => {
  assert.deepEqual(parseHash(''), { page: 'path', range: null, next: false, within: null });
  assert.deepEqual(parseHash('#/'), { page: 'path', range: null, next: false, within: null });
  assert.deepEqual(parseHash('#/nonsense'), { page: 'path', range: null, next: false, within: null });
  assert.deepEqual(parseHash('#/practice'), { page: 'practice', range: null, next: false, within: null });
  assert.deepEqual(parseHash('#/practice/next'), { page: 'practice', range: null, next: true, within: null });
  assert.deepEqual(parseHash('#/practice/31-40'), { page: 'practice', range: { from: 31, to: 40 }, next: false, within: null });
  assert.deepEqual(parseHash('#/practice/40-31'), { page: 'practice', range: null, next: false, within: null });
  assert.deepEqual(parseHash('#/practice/0-5'), { page: 'practice', range: null, next: false, within: null });
  assert.equal(practiceHash({ from: 31, to: 40 }), '#/practice/31-40');
  assert.equal(practiceHash(null), '#/practice');
  assert.deepEqual(parseHash(practiceHash({ from: 1, to: 10 })).range, { from: 1, to: 10 });
});

test('a sitting limited to a group is as big as the group, with every unfinished verb of it', () => {
  const blocks = blocksFor(250);
  const group = scopeTo(verbs(250), blocks, { from: 1, to: 100 });
  assert.deepEqual([group.size, group.maxNew, group.weakIn], [100, 100, 'all']);
  assert.equal(scopeTo(verbs(250), blocks, { from: 201, to: 300 }).size, 50, 'the short last group');
  assert.equal(scopeTo(verbs(250), blocks).size, undefined, 'the whole path keeps the usual size');
});

test('a sitting limited to a group: only its verbs and blocks, and the frontier of that group', () => {
  // 250 verbs; the first 100 are Familiar, so the whole path's frontier is block 101-110 and the group 201-250 starts at its own first block
  const blocks = blocksFor(250, familiar(...Array.from({ length: 100 }, (_, i) => `v${i + 1}`)));
  const all = scopeTo(verbs(250), blocks);
  assert.equal(all.items.length, 250);
  assert.equal(blocks[all.frontier].from, 101);
  const group = scopeTo(verbs(250), blocks, { from: 201, to: 300 }); // the short last group: 201-250
  assert.deepEqual([group.items[0].rank, group.items.at(-1).rank, group.blocks.length], [201, 250, 5]);
  assert.equal(group.blocks[group.frontier].from, 201);
  const first = scopeTo(verbs(250), blocks, { from: 1, to: 100 });
  assert.equal(first.blocks[first.frontier].from, 91, 'a finished group stays on its last block');
});

test('the address of a sitting in a group', () => {
  assert.deepEqual(parseHash('#/practice/next/101-200'), { page: 'practice', range: null, next: true, within: { from: 101, to: 200 } });
  assert.deepEqual(parseHash('#/practice/next'), { page: 'practice', range: null, next: true, within: null });
  assert.equal(parseHash('#/practice/next/200-101').within, null, 'a backwards range is the ordinary sitting');
  assert.equal(nextHash({ from: 101, to: 200 }), '#/practice/next/101-200');
  assert.equal(nextHash(null), '#/practice/next');
});

test('the address of a vocab test', () => {
  assert.equal(testHash({ from: 31, to: 40 }), '#/test/31-40');
  assert.deepEqual(parseHash('#/test/31-40'), { page: 'practice', range: null, next: false, within: null, test: { from: 31, to: 40 } });
  assert.deepEqual(parseHash('#/test/101-200').test, { from: 101, to: 200 });
  assert.equal(parseHash('#/test/40-31').page, 'path', 'a range that makes no sense is the home page');
  assert.equal(parseHash('#/test').page, 'path');
});

test('"View all" shows the groups before, the current and the next, and the one after greyed out', () => {
  const blocks = blocksFor(1000, new Map());
  const groups = buildGroups(blocks);
  const frontierIn = from => blocks.findIndex(b => b.from === from);
  // working on 301-400: 1-600 is listed, and only 501-600 is greyed out
  const shown = groupsShown(groups, frontierIn(341));
  assert.deepEqual(shown.map(g => [g.from, g.locked]), [[1, false], [101, false], [201, false], [301, false], [401, false], [501, true]]);
  // at the start: the first, the second, and the third greyed out
  assert.deepEqual(groupsShown(groups, 0).map(g => [g.from, g.locked]), [[1, false], [101, false], [201, true]]);
  // near the end there is nothing to grey out
  assert.deepEqual(groupsShown(groups, frontierIn(951)).slice(-2).map(g => [g.from, g.locked]), [[801, false], [901, false]]);
});

test('the address of the page of a group', () => {
  assert.equal(groupHash({ from: 301, to: 400 }), '#/group/301-400');
  assert.deepEqual(parseHash('#/group/301-400'), { page: 'group', range: null, next: false, within: null, group: { from: 301, to: 400 } });
  assert.equal(parseHash('#/group/400-301').page, 'path', 'a range that makes no sense is the home page');
});

test('the Games page has its own address, and nothing else is mistaken for it', () => {
  assert.equal(parseHash('#/games').page, 'games');
  assert.equal(parseHash('#/scoreboard').page, 'scoreboard');
  assert.equal(parseHash('#/progress').page, 'progress');
  assert.equal(parseHash('#/games/extra').page, 'path');
  assert.equal(parseHash('#/').page, 'path');
});
