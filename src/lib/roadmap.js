// The roadmap: the verbs in blocks of ten ranks, how well each block is known, and which blocks to show (decision 0011,
// section 3). Pure: verbs and the knowledge map in, plain objects out.

import { FAMILIAR, KNOWN, FRONTIER_FAMILIAR_NEEDED } from './knowledgeSettings.js';
import { knowledgeOf } from './knowledge.js';
import { inRange } from './draw.js';

export const BLOCK_SIZE = 10;

// How many blocks ahead of the frontier are shown (the block just behind it is always shown too).
export const BLOCKS_AHEAD = 2;

// The deck's items in blocks of BLOCK_SIZE ranks, 1-10, 11-20 and so on, with how well each is known.
// `knowledge` is the Map from knowledgeByVerb, keyed by the deck's keys (an item it lacks is New). Each block:
//   { index, from, to, items: [{ item, rank, level, shown, decayed, claimed }], percent }
// `percent` is the average score of the block's items, which is what its progress bar shows.
export function buildBlocks(deck, knowledge) {
  const byBlock = new Map();
  for (const item of deck.items) {
    const index = Math.floor((item.rank - 1) / BLOCK_SIZE);
    if (!byBlock.has(index)) byBlock.set(index, []);
    const k = knowledgeOf(knowledge, deck.keyOf(item));
    byBlock.get(index).push({ item, rank: item.rank, level: k.level, shown: k.shown, decayed: k.decayed, claimed: k.claimed, score: k.score });
  }
  return [...byBlock.keys()].sort((a, b) => a - b).map((index, position) => {
    const members = byBlock.get(index).sort((a, b) => a.rank - b.rank);
    const percent = Math.round(members.reduce((sum, m) => sum + m.score, 0) / members.length);
    return { index: position, from: members[0].rank, to: members.at(-1).rank, items: members.map(({ score, ...m }) => m), percent };
  });
}

// The block to work on: the first where fewer than 8 of its 10 verbs are Familiar or better (as shown, so a verb that
// has gone unseen too long counts one level lower). A short last block needs 8 or all of its verbs, whichever is fewer.
// When every block is done, the last one.
export function frontierIndex(blocks) {
  const at = blocks.findIndex(b => b.items.filter(m => m.shown >= FAMILIAR).length < Math.min(FRONTIER_FAMILIAR_NEEDED, b.items.length));
  return at === -1 ? blocks.length - 1 : at;
}

// What to list by default: the block before the frontier, the frontier, and the next BLOCKS_AHEAD. (The rest of the path
// is reached with "View all", see buildGroups.)
export function windowBlocks(blocks, frontier) {
  return blocks.slice(Math.max(0, frontier - 1), frontier + BLOCKS_AHEAD + 1);
}

// The average score of every verb in these blocks, as a block's own percent is: each block counts by its verbs, so a short
// last block counts for less.
export function overallPercent(blocks) {
  const count = blocks.reduce((n, b) => n + b.items.length, 0);
  return Math.round(blocks.reduce((sum, b) => sum + b.percent * b.items.length, 0) / count);
}

// "View all" lists the blocks in groups of GROUP_SIZE ranks (1-100, 101-200, ...), each a dropdown with an overall percentage,
// so a long path is never shown as hundreds of rows.
export const GROUP_SIZE = 100;

// -> [{ index, from, to, percent, blocks }]. `percent` weighs each block by its verbs, so it is the average score of every
// verb in the group, as a block's is (a short last block counts for less).
export function buildGroups(blocks) {
  const byGroup = new Map();
  for (const block of blocks) {
    const index = Math.floor((block.from - 1) / GROUP_SIZE);
    if (!byGroup.has(index)) byGroup.set(index, []);
    byGroup.get(index).push(block);
  }
  return [...byGroup.keys()].sort((x, y) => x - y).map((key, position) => {
    const members = byGroup.get(key);
    const count = members.reduce((n, b) => n + b.items.length, 0);
    const percent = Math.round(members.reduce((sum, b) => sum + b.percent * b.items.length, 0) / count);
    return { index: position, from: members[0].from, to: members.at(-1).to, percent, blocks: members };
  });
}

// Which groups "View all" shows (decision 0012): every group before the current one (the one holding the frontier
// block), the current one, the next, and the one after that greyed out (`locked`), so the player never sees more than
// two hundreds ahead. Working on 301-400 shows 1-600, with 501-600 greyed out.
export function groupsShown(groups, frontier) {
  const current = Math.max(0, groups.findIndex(g => g.blocks.some(b => b.index === frontier)));
  return groups.slice(0, current + 3).map((group, i) => ({ ...group, locked: i === current + 2 }));
}

// What a sitting plans from (the arguments of planSitting in lib/sitting.js). Without `within` ({ from, to }) that is the
// whole path, in the usual sitting size. With it, a group of 100 from "View all": only the verbs of those ranks, and the
// sitting is as big as the group, with every unfinished verb of it in and no cap on new ones ("or just complete all the
// verbs they need to learn"; the player leaves when they like).
export function scopeTo(items, blocks, within = null) {
  if (!within) return { items, blocks, frontier: frontierIndex(blocks) };
  const scoped = blocks.filter(b => b.from >= within.from && b.to <= within.to);
  const inside = items.filter(item => inRange(item, within));
  return { items: inside, blocks: scoped, frontier: frontierIndex(scoped), size: inside.length, maxNew: inside.length, weakIn: 'all' };
}

export const knownCount = blocks => blocks.reduce((n, b) => n + b.items.filter(m => m.shown >= KNOWN).length, 0);

// The settings that make the quiz ask exactly the verbs of a range of ranks, in meaning mode (the only thing that builds
// the levels), always guided (the question ladder picks how each verb is asked), whatever the player's own Vocab, "hide
// Known" and Guided choices are. Without a range, the settings as they are.
export const practiceSettings = (settings, range) =>
  range ? { ...settings, mode: 'meaning', bands: [], custom: { from: range.from, to: range.to }, sub: null, hideKnown: false, guided: true } : settings;
