// The path as the pages need it: the blocks and groups of the roadmap, and the plans a sitting can be made from. Everything
// here is worked out from the level of each verb (`knowledge`, the Map from useKnowledge), so it follows the answers.

import { useMemo } from 'react';
import language from '@language';
import { decksOf } from '../decks/index.js';
import { inRange } from '../lib/draw.js';
import { utcToday } from '../lib/knowledge.js';
import { buildBlocks, buildGroups, frontierIndex, scopeTo } from '../lib/roadmap.js';
import { dueCount, planSitting, startRung } from '../lib/sitting.js';

export function useRoadmap(knowledge) {
  const deck = decksOf(language).verbs;
  const blocks = useMemo(() => buildBlocks(deck, knowledge), [deck, knowledge]);
  const groups = useMemo(() => buildGroups(blocks), [blocks]);
  const frontier = frontierIndex(blocks);

  // The plan for a sitting over the whole path or, for a group of 100 from "View all", only that group's verbs and blocks.
  const planWithin = within => planSitting({ deck, ...scopeTo(deck.items, blocks, within), knowledge, today: utcToday() });

  // A block of the path is a sitting too: exactly its verbs, each starting at the ladder step its level suggests, and the
  // session ends when every one is right at the top step (step 4, typed English into the language).
  const blockPlan = range => (blocks.find(b => b.from === range.from && b.to === range.to)?.verbs ?? [])
    .map(m => ({ verb: m.verb, rung: startRung(m.shown), kind: 'block' }));

  // How many verbs of a group of 100 ({ from, to }) are due for a review.
  const dueOf = group => dueCount(deck, deck.items.filter(v => inRange(v, group)), knowledge, utcToday());

  // What "Practise next" would hold, shown on the path page. Always the whole path's plan, not the page's own, so the memo
  // is not redone when a block or group page is left.
  const nextPlan = useMemo(() => planWithin(null), [blocks]); // eslint-disable-line react-hooks/exhaustive-deps

  return { blocks, groups, frontier, planWithin, blockPlan, dueOf, nextPlan };
}
