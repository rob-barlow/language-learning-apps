// A player's answer history kept in the browser (decision 0011, section 2): the same *digest* the API serves, so the
// same knowledge function works for signed-out players. Pure functions, no storage here (see hooks/useKnowledge.js).
//
// A local row is { deck, item, tier, day, ok, miss }: counts, so "Count as correct" can cancel exactly one miss, as the API
// does. `deck` is a deck id (see decks/index.js). `toDigest` turns rows into the API's shape { item, tier, day, right, wrong },
// which has no deck: the API serves one deck at a time, and so does the code that reads this. Days are UTC days, 'YYYY-MM-DD'.
// Only meaning questions are tracked for now (conjugation gets its own decision).

import { DEFAULT_DECK, deckIdOf, keyOfCard } from '../decks/index.js';

// Kept small, because it lives in localStorage and is rewritten on every answer: about the latest 20 days of each
// verb and tier, and never more than this many rows. (The API has its own, larger caps.)
export const LOCAL_DAYS_PER_VERB_TIER = 20;
export const MAX_LOCAL_ROWS = 5000;
// What a first-sign-in upload may carry. These must match languages-api/src/config.js (HISTORY): the API refuses more.
export const MAX_UPLOAD_ROWS = 3000;
export const MAX_UPLOAD_CLAIMS = 1000;

// Rows and claims saved by older code named the item `verb` and had no deck (they were all verbs). Reads what
// localStorage held ({ rows, claims }, or anything else) in today's shape, or null when it is not a saved history.
export function readSaved(saved) {
  if (!saved || !Array.isArray(saved.rows) || !Array.isArray(saved.claims)) return null;
  const current = ({ verb, ...rest }) => ({ ...rest, deck: rest.deck ?? DEFAULT_DECK, item: rest.item ?? verb });
  return { rows: saved.rows.map(current), claims: saved.claims.map(current) };
}

// How a card was answered: 'choice', 'typed-fr-en' or 'typed-en-fr'; null for a question that isn't tracked.
export function tierOf(card) {
  if (card.mode !== 'meaning') return null;
  if (card.format === 'choice') return 'choice';
  return card.dir === 'en-fr' ? 'typed-en-fr' : 'typed-fr-en';
}

// What happened, ready to add to the history; null when the card isn't tracked.
export function answerEvent(card, correct, correction, day, language) {
  const tier = tierOf(card);
  return tier ? { deck: deckIdOf(card), item: keyOfCard(card, language), tier, day, correct: Boolean(correct), correction: Boolean(correction) } : null;
}

// `rows` plus one answer, as a new array. A correction ("Count as correct") cancels one miss that day for the same
// item (of the same deck) and tier and earns nothing; with no miss to cancel it changes nothing.
export function addAnswer(rows, { deck, item, tier, day, correct, correction }) {
  const at = rows.findIndex(r => r.deck === deck && r.item === item && r.tier === tier && r.day === day);
  if (correction && (at < 0 || rows[at].miss === 0)) return rows;
  const before = at < 0 ? { deck, item, tier, day, ok: 0, miss: 0 } : rows[at];
  const after = correction ? { ...before, miss: before.miss - 1 }
    : correct ? { ...before, ok: before.ok + 1 }
    : { ...before, miss: before.miss + 1 };
  if (at < 0) return [...rows, after];
  return rows.map((r, i) => (i === at ? after : r));
}

export const rowsFromEvents = events => events.reduce(addAnswer, []);

// Keeps the newest days: the latest LOCAL_DAYS_PER_VERB_TIER of each deck's item and tier, then the newest MAX_LOCAL_ROWS.
export function trim(rows) {
  const newestFirst = [...rows].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
  const seen = new Map();
  const kept = newestFirst.filter(r => {
    const key = `${r.deck}|${r.item}|${r.tier}`;
    const n = (seen.get(key) || 0) + 1;
    seen.set(key, n);
    return n <= LOCAL_DAYS_PER_VERB_TIER;
  });
  return kept.slice(0, MAX_LOCAL_ROWS);
}

export const toDigest = rows => rows.map(r => ({ item: r.item, tier: r.tier, day: r.day, right: r.ok > 0, wrong: r.miss > 0 }));

// Two digests as one: rows for the same item, tier and day are combined (right if either was, wrong if either was).
export function mergeDigests(a, b) {
  const byKey = new Map();
  for (const row of [...a, ...b]) {
    const key = `${row.item}|${row.tier}|${row.day}`;
    const before = byKey.get(key);
    byKey.set(key, before ? { ...before, right: before.right || row.right, wrong: before.wrong || row.wrong } : { ...row });
  }
  return [...byKey.values()];
}

// The rows and claims of one deck.
export const inDeck = (deck, list) => list.filter(x => x.deck === deck);

// What a first sign-in uploads, one payload per deck that has something (the API takes one deck at a time, and its
// limits are per deck): the newest rows that are right or wrong (a day whose only miss was corrected says nothing the
// API could store) up to the limit, and the claims. -> [{ deck, rows, claims }]
export function uploadPayloads(rows, claims) {
  const decks = [...new Set([...rows, ...claims].map(x => x.deck))];
  return decks
    .map(deck => {
      const usable = toDigest(trim(inDeck(deck, rows))).filter(r => r.right || r.wrong);
      usable.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
      const claimed = inDeck(deck, claims).map(({ item, day }) => ({ item, day }));
      return { deck, rows: usable.slice(0, MAX_UPLOAD_ROWS), claims: claimed.slice(0, MAX_UPLOAD_CLAIMS) };
    })
    .filter(p => p.rows.length > 0 || p.claims.length > 0);
}
