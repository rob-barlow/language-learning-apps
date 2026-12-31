// How well a player knows an item (a verb, for now), worked out from their answer history (decision 0011, section 1).
// Pure: history in, level out; nothing is stored, so changing a rule needs no migration.
//
// The input is a *digest*, not raw answers: one row per item, tier and UTC day, saying whether the player got the
// item right and/or wrong with that tier that day. (The API builds it with "Count as correct" already applied, and
// signed-out players keep the same shape in the browser.) A day is a UTC day, written 'YYYY-MM-DD'.
//
//   row:   { item, tier, day, right, wrong }     tier is one of TIERS (knowledgeSettings.js)
//   claim: { item, day }                         "I already know this" (at most one per item)
//
// An item with no rows and no claim is New.

import {
  NEW, SEEN, LEARNING, FAMILIAR, KNOWN, SECURE, MASTERED, LEVELS, LEVEL_SCORE, TIERS, MASTERED_GAP_DAYS, SECURE_COLD_DAYS,
  DECAY_DAYS,
} from './knowledgeSettings.js';

const DAY_MS = 86400000;

// 'YYYY-MM-DD' to a whole number of days, so gaps are plain subtraction.
export function dayNumber(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`Bad day "${day}" (want YYYY-MM-DD)`);
  return Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
}

const dayString = n => new Date(n * DAY_MS).toISOString().slice(0, 10);

// Today as a UTC day string. The one place that reads the clock; everything else takes `today` as an argument.
export const utcToday = (now = new Date()) => now.toISOString().slice(0, 10);

// What one verb's history says about each day, oldest first:
//   { day, answered, choiceRight, typedRight, enRight, cold, typedWrong, choiceWrong }.
// enRight is typed-correct from English into the language (the strongest evidence). cold is enRight on a day when
// English into the language was the *only* way the verb was asked (decision 0019): the digest has no order within a
// day, so a verb asked any other way that day, even afterwards, is not cold. A wrong multiple-choice answer only shows
// the verb was seen: it never lowers a level, but it does mean the verb was seen that day.
const blankDay = n => ({ day: n, answered: false, choiceRight: false, typedRight: false, enRight: false, cold: false, typedWrong: false, choiceWrong: false, tiers: new Set() });

function groupByDay(rows) {
  const days = new Map();
  for (const row of rows) {
    if (!TIERS.includes(row.tier)) throw new Error(`Unknown tier "${row.tier}"`);
    const n = dayNumber(row.day);
    const d = days.get(n) || blankDay(n);
    d.answered = true;
    d.tiers.add(row.tier);
    const typed = row.tier !== 'choice';
    if (row.right) {
      if (typed) d.typedRight = true; else d.choiceRight = true;
      if (row.tier === 'typed-en-fr') d.enRight = true;
    }
    if (row.wrong) { if (typed) d.typedWrong = true; else d.choiceWrong = true; }
    days.set(n, d);
  }
  for (const d of days.values()) d.cold = d.enRight && d.tiers.size === 1;
  return days;
}

// The knowledge of one verb. `claim` is { day } or null. Returns
//   level      the earned level (a LEVELS index)
//   shown      the level to display: one lower when a Known, Secure or Mastered verb has gone unseen too long ("needs a quick check")
//   decayed    whether shown is lower than level
//   score      0-100 for progress bars, from the shown level
//   claimed    true while the level rests on "I already know this" (until a typed answer is right after the claim)
//   lastSeen   the last day the unseen and due clocks were reset, or null: a correct answer, a typed miss or a claim.
//              A wrong multiple-choice answer does not reset them (it is a guess, and teaches nothing the
//              verb's level relies on), so a verb only ever missed that way has no lastSeen: treat it as due now.
export function verbKnowledge(rows = [], claim = null, today = utcToday()) {
  const todayNumber = dayNumber(today);
  const days = groupByDay(rows);
  if (claim) {
    const n = dayNumber(claim.day);
    if (!days.has(n)) days.set(n, blankDay(n));
    days.get(n).claim = true;
  }

  let level = NEW;
  let choiceDays = 0;      // days with a multiple-choice success
  let typedDays = 0;       // days with a typed success
  let enDays = 0;          // days with a typed English -> language success
  let coldDays = 0;        // cold English -> language successes in a row (a typed miss starts again)
  let lastTypedRight = null;
  let claimed = false;
  let lastSeen = null;

  for (const d of [...days.values()].sort((a, b) => a.day - b.day)) {
    // A claim comes first in its day: what the player did afterwards counts normally.
    if (d.claim) {
      if (level < KNOWN) level = KNOWN;
      claimed = true;
      lastSeen = d.day;
    }
    if (d.answered) level = Math.max(level, SEEN);
    if (d.choiceRight || d.typedRight || d.typedWrong) lastSeen = d.day;

    // A day with a typed miss earns no success credit: the retry is practice, and the verb comes round again on
    // another day. The miss itself may still drop Known or Mastered below.
    const credit = !d.typedWrong;

    if (credit && d.choiceRight) {
      choiceDays += 1;
      level = Math.max(level, choiceDays >= 2 ? FAMILIAR : LEARNING);
    }

    if (credit && d.typedRight) {
      typedDays += 1;
      if (d.enRight) enDays += 1;
      const gap = lastTypedRight === null ? null : d.day - lastTypedRight;
      if (d.cold) coldDays += 1;
      if (level >= SECURE && !claimed && d.cold && gap !== null && gap >= MASTERED_GAP_DAYS) level = MASTERED;
      else if (level >= KNOWN && coldDays >= SECURE_COLD_DAYS) level = Math.max(level, SECURE);
      else if (typedDays >= 2 && enDays >= 1) level = Math.max(level, KNOWN);
      else level = Math.max(level, FAMILIAR);
      lastTypedRight = d.day;
      claimed = false;
    }

    // One step down, once a day, however many misses.
    if (d.typedWrong) coldDays = 0;
    if (d.typedWrong && level >= KNOWN) level -= 1;
    if (level < KNOWN) claimed = false;
  }

  let shown = level;
  if (lastSeen !== null && DECAY_DAYS[level] !== undefined && todayNumber - lastSeen >= DECAY_DAYS[level]) shown = level - 1;

  return {
    level,
    shown,
    decayed: shown < level,
    score: LEVEL_SCORE[shown],
    claimed,
    lastSeen: lastSeen === null ? null : dayString(lastSeen),
  };
}

// The rows and the claim of each item: a Map of item -> { rows, claim } (claim is null when there is none).
export function groupByItem(rows, claims) {
  const byItem = new Map();
  const bucket = item => byItem.get(item) || byItem.set(item, { rows: [], claim: null }).get(item);
  for (const row of rows) bucket(row.item).rows.push(row);
  for (const claim of claims) bucket(claim.item).claim = claim;
  return byItem;
}

// Every item at once: the `rows` and `claims` of one deck in, a Map of item -> verbKnowledge out. An item that is not
// in the map is New (use knowledgeOf to get that without a special case).
export function knowledgeByItem(rows = [], claims = [], today = utcToday()) {
  return new Map([...groupByItem(rows, claims)].map(([item, { rows: r, claim }]) => [item, verbKnowledge(r, claim, today)]));
}

export const knowledgeOf = (map, item, today = utcToday()) => map.get(item) || verbKnowledge([], null, today);

export const levelName = level => LEVELS[level];
