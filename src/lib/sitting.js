// "Practise next" and guided questions (decision 0011, section 5): which verbs a sitting holds, and how each is asked.
// Pure: the knowledge map in, a plan out.

import { shuffle } from './draw.js';
import { dayNumber, knowledgeOf } from './knowledge.js';
import { CLAIMED_DUE_GAP_DAYS, DUE_GAP_DAYS, FAMILIAR, KNOWN, LEARNING, NEW, SITTING } from './knowledgeSettings.js';

// The question ladder, easiest first. A verb is asked at one rung, moves up after a right answer and down after a wrong
// one. It never blocks a level: it only shapes what is asked. ('fr-en' is the language into English, 'en-fr' the other
// way, as everywhere in the app.)
export const LADDER = [
  { format: 'choice', dir: 'fr-en' },
  { format: 'choice', dir: 'en-fr' },
  { format: 'typed', dir: 'fr-en' },
  { format: 'typed', dir: 'en-fr' },
];
export const TOP_RUNG = LADDER.length - 1;

// Where a verb's questions start, from how well it is known (the level as shown, so a stale one counts lower).
export function startRung(level) {
  if (level >= KNOWN) return TOP_RUNG; // typed, English into the language
  if (level >= FAMILIAR) return 2; // typed, language into English
  if (level >= LEARNING) return 1; // multiple choice, English into the language
  return 0; // New and Seen: multiple choice, language into English
}

// A verb's progress in a practice session counts steps: the step its next question is at (0 to 3, the rung), and 4 once
// it is right at the top step. So every right answer adds one and every wrong one takes one off, never below 0.
export const STEPS = LADDER.length;
export const stepsAfter = (rung, correct) => (correct ? rung + 1 : Math.max(rung - 1, 0));

export const nextRung = (rung, correct) => (correct ? Math.min(rung + 1, TOP_RUNG) : Math.max(rung - 1, 0));

// A verb stays in one sitting for at most this many questions, so a verb that will not stick cannot hold it up.
export const MAX_ATTEMPTS = 8;

// What follows an answer in a sitting. `item` is { verb, rung, attempts }. -> { next, finished }:
// `next` is the item to ask again later (one rung up after a right answer, one down after a wrong one), or null; a
// verb is finished when it is right at the top rung, or has used up its attempts.
export function afterAnswer(item, correct) {
  const attempts = (item.attempts ?? 0) + 1;
  if (correct && item.rung === TOP_RUNG) return { next: null, finished: true };
  if (attempts >= MAX_ATTEMPTS) return { next: null, finished: true };
  return { next: { ...item, rung: nextRung(item.rung, correct), attempts }, finished: false };
}

// The order a sitting asks its verbs in. planSitting sorts by rank on ties, so asked as planned the verbs would come in
// runs like 141, 142, 143 and a player learns the sequence instead of the words. planSitting stays ordered (the path page
// previews it and must not change on every render); the shuffle happens when a sitting starts. `random` as in draw.js.
export const askingOrder = (plan, random = Math.random) => shuffle([...plan], random);

// A wrong answer comes round again after this many other cards: a random number in this range, so it cannot be counted
// down to. `random` returns [0, 1).
export const REQUEUE_RANGE = { min: 3, max: 6 };
export const requeueGap = (random = Math.random) =>
  REQUEUE_RANGE.min + Math.floor(random() * (REQUEUE_RANGE.max - REQUEUE_RANGE.min + 1));

// How long a verb at this level waits before it is due: a Known verb the player only claimed is not hurried.
const dueGap = k => (k.claimed && k.shown === KNOWN ? CLAIMED_DUE_GAP_DAYS : DUE_GAP_DAYS[k.shown]);

// Whether a verb is due for a review: seen before, and not seen for the gap its level calls for. `k` is knowledgeOf's
// result and `now` a day number.
const isDue = (k, now) => k.shown !== NEW && (k.lastSeen === null || now - dayNumber(k.lastSeen) >= dueGap(k));

// How many of `verbs` (items of `deck`) are due for a review on `today`.
export const dueCount = (deck, verbs, knowledge, today) =>
  verbs.filter(verb => isDue(knowledgeOf(knowledge, deck.keyOf(verb), today), dayNumber(today))).length;

// The verbs for one sitting, in the order they are asked first:
//   1. verbs due for a review (oldest first), any rank
//   2. the weakest verbs (lowest score) of the frontier block, those not yet Known; with `weakIn: 'all'`, of all `verbs`
//   3. new verbs, in rank order, at most `maxNew`
// up to `size` verbs in all. `verbs` are items of `deck` (all of them, or those of one group). `blocks` and `frontier`
// come from lib/roadmap.js; `today` is a UTC day string.
// -> [{ verb, rung, kind: 'due' | 'weak' | 'new' }]
export function planSitting({ deck, verbs, knowledge, blocks, frontier, today, size = SITTING.verbs, maxNew = SITTING.newVerbs, weakIn = 'frontier' }) {
  const now = dayNumber(today);
  const { keyOf } = deck;
  const info = verbs.map(verb => ({ verb, k: knowledgeOf(knowledge, keyOf(verb), today) }));
  const picked = new Set();
  const plan = [];
  const add = (entry, kind) => {
    picked.add(keyOf(entry.verb));
    // A due review starts from the level earned, not the one shown: a Known verb that merely looks Familiar after a long
    // gap is asked cold (English into the language), because a language -> English warm-up first would remind the
    // player and spoil the check (decision 0019). A verb that really fell after a miss starts lower, as before.
    plan.push({ verb: entry.verb, rung: startRung(kind === 'due' ? entry.k.level : entry.k.shown), kind });
  };

  const due = info
    .filter(({ k }) => isDue(k, now))
    .sort((a, b) => (a.k.lastSeen ?? '').localeCompare(b.k.lastSeen ?? '') || a.verb.rank - b.verb.rank);
  for (const entry of due) if (plan.length < size) add(entry, 'due');

  const inFrontier = new Set((weakIn === 'all' ? verbs : (blocks[frontier]?.verbs ?? []).map(m => m.verb)).map(keyOf));
  const weak = info
    .filter(({ verb, k }) => inFrontier.has(keyOf(verb)) && !picked.has(keyOf(verb)) && k.shown !== NEW && k.shown < KNOWN)
    .sort((a, b) => a.k.score - b.k.score || a.verb.rank - b.verb.rank);
  for (const entry of weak) if (plan.length < size) add(entry, 'weak');

  let fresh = 0;
  const newVerbs = info.filter(({ verb, k }) => k.shown === NEW && !picked.has(keyOf(verb))).sort((a, b) => a.verb.rank - b.verb.rank);
  for (const entry of newVerbs) {
    if (plan.length >= size || fresh >= maxNew) break;
    add(entry, 'new');
    fresh += 1;
  }
  return plan;
}
