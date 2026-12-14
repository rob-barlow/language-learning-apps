// The roadmap: the verbs in blocks of ten ranks, how well each block is known, and which blocks to show (decision 0011,
// section 3). Pure: verbs and the knowledge map in, plain objects out.

import { FAMILIAR, KNOWN, FRONTIER_FAMILIAR_NEEDED, NEW } from './knowledgeSettings.js';
import { knowledgeOf } from './knowledge.js';

export const BLOCK_SIZE = 10;

// How many blocks ahead of the frontier are shown (the block just behind it is always shown too).
export const BLOCKS_AHEAD = 2;

// The verbs in blocks of BLOCK_SIZE ranks, 1-10, 11-20 and so on, with how well each is known.
// `knowledge` is the Map from knowledgeByVerb (a verb it lacks is New). Each block:
//   { index, from, to, verbs: [{ verb, rank, level, shown, decayed, claimed }], percent }
// `percent` is the average score of the block's verbs, which is what its progress bar shows.
export function buildBlocks(verbs, knowledge) {
  const byBlock = new Map();
  for (const verb of verbs) {
    const index = Math.floor((verb.rank - 1) / BLOCK_SIZE);
    if (!byBlock.has(index)) byBlock.set(index, []);
    const k = knowledgeOf(knowledge, verb.verb);
    byBlock.get(index).push({ verb, rank: verb.rank, level: k.level, shown: k.shown, decayed: k.decayed, claimed: k.claimed, score: k.score });
  }
  return [...byBlock.keys()].sort((a, b) => a - b).map((index, position) => {
    const members = byBlock.get(index).sort((a, b) => a.rank - b.rank);
    const percent = Math.round(members.reduce((sum, m) => sum + m.score, 0) / members.length);
    return { index: position, from: members[0].rank, to: members.at(-1).rank, verbs: members.map(({ score, ...m }) => m), percent };
  });
}

// The block to work on: the first where fewer than 8 of its 10 verbs are Familiar or better (as shown, so a verb that
// has gone unseen too long counts one level lower). A short last block needs 8 or all of its verbs, whichever is fewer.
// When every block is done, the last one.
export function frontierIndex(blocks) {
  const at = blocks.findIndex(b => b.verbs.filter(v => v.shown >= FAMILIAR).length < Math.min(FRONTIER_FAMILIAR_NEEDED, b.verbs.length));
  return at === -1 ? blocks.length - 1 : at;
}

// What to list, top to bottom: the block before the frontier, the frontier, and the next BLOCKS_AHEAD, with the blocks
// either side folded into one line each. With `showAll` every block is listed. Items are
//   { type: 'block', block } or { type: 'fold', side: 'before' | 'after', from, to, blocks, percent }
export function windowItems(blocks, frontier, showAll = false) {
  if (showAll) return blocks.map(block => ({ type: 'block', block }));
  const first = Math.max(0, frontier - 1);
  const last = Math.min(blocks.length - 1, frontier + BLOCKS_AHEAD);
  const items = [];
  if (first > 0) items.push(fold('before', blocks.slice(0, first)));
  for (let i = first; i <= last; i++) items.push({ type: 'block', block: blocks[i] });
  if (last < blocks.length - 1) items.push(fold('after', blocks.slice(last + 1)));
  return items;
}

function fold(side, folded) {
  const percent = Math.round(folded.reduce((sum, b) => sum + b.percent, 0) / folded.length);
  return { type: 'fold', side, from: folded[0].from, to: folded.at(-1).to, blocks: folded.length, percent };
}

// What is left to do in a block, for the "Next up" line: verbs never answered, verbs that need a quick check, and
// verbs seen but not yet Known (the rest to firm up).
export function blockTodo(block) {
  const todo = { toStart: 0, toCheck: 0, toFirmUp: 0 };
  for (const v of block.verbs) {
    if (v.decayed) todo.toCheck += 1;
    else if (v.shown === NEW) todo.toStart += 1;
    else if (v.shown < KNOWN) todo.toFirmUp += 1;
  }
  return todo;
}

export const knownCount = blocks => blocks.reduce((n, b) => n + b.verbs.filter(v => v.shown >= KNOWN).length, 0);

// The settings that make the quiz ask exactly the verbs of a range of ranks, in meaning mode (the only thing that builds
// the levels), whatever the player's own Verbs and Practise choices are. Without a range, the settings as they are.
export const practiceSettings = (settings, range) =>
  range ? { ...settings, mode: 'meaning', bands: [], custom: { from: range.from, to: range.to }, pile: 'all' } : settings;
