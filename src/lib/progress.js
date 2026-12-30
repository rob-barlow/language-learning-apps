// The numbers behind the Progress page, worked out from the answer history (the same digest the levels use, see
// lib/knowledge.js). Pure: history in, numbers out. Days are UTC days, 'YYYY-MM-DD'.
//
// The digest says which verbs were answered each day, not how many answers there were, so "practised" here means
// verbs, not answers. A signed-out player's history is capped in the browser (lib/localHistory.js), so their older
// weeks may be missing; signed in, the account's history is used.

import { dayNumber, verbKnowledge } from './knowledge.js';
import { DECAY_DAYS, FAMILIAR, KNOWN, LEVELS } from './knowledgeSettings.js';

const DAY_MS = 86400000;
const dayString = n => new Date(n * DAY_MS).toISOString().slice(0, 10);
export const addDays = (day, n) => dayString(dayNumber(day) + n);

// How many verbs were Familiar or better, and Known or better, at the end of each day, and how many reached Known that
// day. The last day is `today`, so the last point matches the figures shown today (same level, including the "needs a
// quick check" step down). Oldest first, at most `maxDays` points and at least 15 (so "a week ago" exists), or [] when
// there is no history at all.
//
// Fast on purpose: a verb's level only changes on a day it was answered, so each verb is worked out once per such day
// (not once per day shown) and then carried forward, with the step down for not being seen applied on the day it starts.
export function levelTimeline(digest, claims, today, maxDays = 84) {
  const first = [...digest.map(r => r.day), ...claims.map(c => c.day)].sort()[0];
  if (first === undefined) return [];
  const length = Math.max(15, Math.min(maxDays, dayNumber(today) - dayNumber(first) + 1));
  const start = dayNumber(today) - length + 1;

  const byVerb = new Map();
  const bucket = verb => byVerb.get(verb) || byVerb.set(verb, { rows: [], claim: null }).get(verb);
  for (const row of digest) bucket(row.verb).rows.push(row);
  for (const claim of claims) bucket(claim.verb).claim = claim;

  const known = new Array(length).fill(0);
  const familiar = new Array(length).fill(0);
  const gained = new Array(length).fill(0);
  for (const { rows, claim } of byVerb.values()) {
    // the level this verb had on each day it changed, and since when it has not been seen
    const changeDays = [...new Set([...rows.map(r => r.day), ...(claim ? [claim.day] : [])])].sort();
    const states = changeDays.map(day => {
      const k = verbKnowledge(rows.filter(r => r.day <= day), claim && claim.day <= day ? claim : null, day);
      return { from: dayNumber(day), level: k.level, lastSeen: k.lastSeen === null ? null : dayNumber(k.lastSeen) };
    });
    let at = -1; // the last state that has begun
    let wasKnown = false;
    for (let i = 0; i < length; i++) {
      const n = start + i;
      while (at + 1 < states.length && states[at + 1].from <= n) at += 1;
      let level = 0;
      if (at >= 0) {
        const s = states[at];
        level = s.level;
        if (s.lastSeen !== null && DECAY_DAYS[level] !== undefined && n - s.lastSeen >= DECAY_DAYS[level]) level -= 1;
      }
      const isKnown = level >= KNOWN;
      if (isKnown) known[i] += 1;
      if (level >= FAMILIAR) familiar[i] += 1;
      if (isKnown && !wasKnown) gained[i] += 1;
      wasKnown = isKnown;
    }
  }
  return known.map((k, i) => ({ day: dayString(start + i), known: k, familiar: familiar[i], gained: gained[i] }));
}

// The days a player practised, as a Set.
const practisedDays = digest => new Set(digest.map(r => r.day));

// Days in a row with some practice: the current run (still alive if today has none yet but yesterday did) and the best
// one in the history.
export function streaks(digest, today) {
  const days = practisedDays(digest);
  let current = 0;
  for (let d = days.has(today) ? today : addDays(today, -1); days.has(d); d = addDays(d, -1)) current += 1;
  let best = 0;
  let run = 0;
  let previous = null;
  for (const d of [...days].sort()) {
    run = previous !== null && dayNumber(d) - dayNumber(previous) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = d;
  }
  return { current, best };
}

// How many different verbs were practised in the 7 days up to and including `today`.
export function verbsPractisedThisWeek(digest, today) {
  const from = addDays(today, -6);
  return new Set(digest.filter(r => r.day >= from && r.day <= today).map(r => r.verb)).size;
}

// The calendar of one month ('YYYY-MM'): a row per week, Monday first, days outside the month left out. -> { weeks, max }
// where a week is 7 cells { day, count, inMonth, future } and a cell's `count` is how many different verbs were practised
// that day. `max` is the busiest day in the whole history, so the shading means the same in every month.
export function monthCalendar(digest, month, today) {
  const perDay = new Map();
  for (const r of digest) (perDay.get(r.day) || perDay.set(r.day, new Set()).get(r.day)).add(r.verb);
  const max = Math.max(0, ...[...perDay.values()].map(set => set.size));
  const monday = n => n - ((new Date(n * DAY_MS).getUTCDay() + 6) % 7);
  const first = dayNumber(`${month}-01`);
  const last = dayNumber(addMonths(month, 1) + '-01') - 1;
  const weeks = [];
  for (let start = monday(first); start <= last; start += 7) {
    weeks.push(Array.from({ length: 7 }, (_, d) => {
      const n = start + d;
      const day = dayString(n);
      return { day, count: perDay.get(day)?.size ?? 0, inMonth: n >= first && n <= last, future: n > dayNumber(today) };
    }));
  }
  return { weeks, max };
}

// 'YYYY-MM' plus (or minus) some months.
export function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

// How many of the deck's items are at each level now: [{ level, name, count }], weakest first. A verb with no history is New.
export function levelCounts(deck, knowledge) {
  const counts = LEVELS.map(() => 0);
  for (const v of deck.items) counts[knowledge.get(deck.keyOf(v))?.shown ?? 0] += 1;
  return LEVELS.map((name, level) => ({ level, name, count: counts[level] }));
}
