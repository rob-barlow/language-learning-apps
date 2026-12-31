// The Progress page's numbers (src/lib/progress.js).

import test from 'node:test';
import assert from 'node:assert/strict';
import { knowledgeByItem } from '../src/lib/knowledge.js';
import { decksOf } from '../src/decks/index.js';
import { addDays, levelTimeline, streaks, verbsPractisedThisWeek, monthCalendar, addMonths, levelCounts } from '../src/lib/progress.js';

const row = (verb, day, tier = 'choice', right = true, wrong = false) => ({ item: verb, tier, day, right, wrong });
const TODAY = '2026-12-16'; // a Wednesday

test('addDays moves across month ends', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-12-16', -7), '2026-12-09');
});

test('no history: no timeline, no streak', () => {
  assert.deepEqual(levelTimeline([], [], TODAY), []);
  assert.deepEqual(streaks([], TODAY), { current: 0, best: 0 });
  assert.equal(verbsPractisedThisWeek([], TODAY), 0);
});

test('streaks: a run still counts when today has no practice yet, and the best run is kept', () => {
  const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-14', '2026-12-15'];
  const digest = days.map(d => row('a', d));
  assert.deepEqual(streaks(digest, TODAY), { current: 2, best: 4 }); // 14th and 15th; today is empty but not yet over
  assert.deepEqual(streaks([...digest, row('a', TODAY)], TODAY), { current: 3, best: 4 });
  assert.deepEqual(streaks(digest, '2026-12-18'), { current: 0, best: 4 }); // two days missed
});

test('verbs practised this week: different verbs in the last 7 days, once each', () => {
  const digest = [row('a', TODAY), row('a', '2026-12-15'), row('b', '2026-12-10'), row('c', '2026-12-09')];
  assert.equal(verbsPractisedThisWeek(digest, TODAY), 2); // the 10th is inside, the 9th is 7 days back
});

test('level timeline: a verb counts as Known from the day it got there, once', () => {
  // two typed successes on different days, one of them English -> language: Known (decision 0011)
  const digest = [row('a', '2026-11-20', 'typed-fr-en'), row('a', '2026-11-25', 'typed-en-fr'), row('b', '2026-12-10')];
  const points = levelTimeline(digest, [], TODAY);
  const at = day => points.find(p => p.day === day);
  assert.equal(points.at(-1).day, TODAY);
  assert.equal(points.at(-1).known, 1);
  assert.equal(at('2026-11-24').known, 0);
  assert.equal(at('2026-11-25').known, 1);
  assert.equal(at('2026-11-25').gained, 1);
  assert.equal(points.reduce((n, p) => n + p.gained, 0), 1); // never counted again
});

test('level timeline: a claim counts as Known from its day', () => {
  const points = levelTimeline([row('a', '2026-12-01')], [{ item: 'z', day: '2026-12-08' }], TODAY);
  assert.equal(points.at(-1).known, 1);
  assert.equal(points.find(p => p.day === '2026-12-07').known, 0);
  assert.equal(points.find(p => p.day === '2026-12-08').known, 1);
});

test('level timeline: a Known verb steps back when it is not seen for long, and counts again when answered', () => {
  const digest = [row('a', '2026-09-01', 'typed-fr-en'), row('a', '2026-09-02', 'typed-en-fr'), row('a', '2026-12-10', 'typed-fr-en')];
  const points = levelTimeline(digest, [], TODAY, 200);
  const at = day => points.find(p => p.day === day);
  assert.equal(at('2026-09-02').known, 1);
  assert.equal(at('2026-10-05').known, 0); // 30+ days unseen: shown one level lower
  assert.equal(at('2026-12-10').known, 1); // answered again
  assert.equal(at('2026-12-10').gained, 1);
});

test('level timeline: at most the asked number of days, at least 15', () => {
  const old = [row('a', '2025-01-01')];
  assert.equal(levelTimeline(old, [], TODAY, 84).length, 84);
  assert.equal(levelTimeline([row('a', TODAY)], [], TODAY).length, 15);
});

test('level timeline gives the same levels as working each day out from scratch', () => {
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tiers = ['choice', 'typed-fr-en', 'typed-en-fr'];
  const digest = [];
  for (let v = 0; v < 25; v++) {
    for (let k = 0; k < 14; k++) {
      if (rnd() < 0.5) digest.push(row(`v${v}`, addDays(TODAY, -Math.floor(rnd() * 150)), tiers[Math.floor(rnd() * 3)], rnd() < 0.8, rnd() < 0.3));
    }
  }
  digest.forEach(r => { if (!r.right && !r.wrong) r.right = true; });
  const claims = [{ item: 'v3', day: addDays(TODAY, -60) }, { item: 'v9', day: addDays(TODAY, -5) }];
  const points = levelTimeline(digest, claims, TODAY, 150);
  for (const p of points) {
    const map = knowledgeByItem(digest.filter(r => r.day <= p.day), claims.filter(c => c.day <= p.day), p.day);
    const shown = [...map.values()].map(k => k.shown);
    assert.equal(p.known, shown.filter(s => s >= 4).length, `known on ${p.day}`);
    assert.equal(p.familiar, shown.filter(s => s >= 3).length, `familiar on ${p.day}`);
  }
});

test('a month calendar has Monday-first weeks, leaves out days of other months, and counts verbs per day', () => {
  const digest = [row('a', TODAY), row('b', TODAY), row('a', '2026-12-14'), row('c', '2026-11-30')];
  const { weeks, max } = monthCalendar(digest, '2026-12', TODAY);
  assert.equal(weeks.length, 5); // 1 December 2026 is a Tuesday; the 31st a Thursday
  assert.equal(weeks[0][0].inMonth, false); // Monday 30 November
  assert.equal(weeks[0][1].day, '2026-12-01');
  assert.equal(weeks[0][1].inMonth, true);
  const on = day => weeks.flat().find(c => c.day === day);
  assert.equal(on('2026-12-14').count, 1);
  assert.equal(on(TODAY).count, 2);
  assert.equal(on('2026-12-17').future, true);
  assert.equal(on('2026-11-30').inMonth, false);
  assert.equal(max, 2);
});

test('a month calendar is shaded against the busiest day of the whole history', () => {
  const digest = [row('a', '2026-10-05'), row('b', '2026-10-05'), row('c', '2026-10-05'), row('a', TODAY)];
  assert.equal(monthCalendar(digest, '2026-12', TODAY).max, 3);
});

test('addMonths crosses years both ways', () => {
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(addMonths('2026-05', 0), '2026-05');
});

test('level counts: everything with no history is New, and the counts add up to the verbs', () => {
  const deck = decksOf({ verbs: [{ rank: 1, verb: 'a' }, { rank: 2, verb: 'b' }, { rank: 3, verb: 'c' }] }).verbs;
  const counts = levelCounts(deck, new Map([['a', { shown: 4 }], ['b', { shown: 1 }]]));
  assert.deepEqual(counts.map(c => c.count), [1, 1, 0, 0, 1, 0, 0]);
  assert.equal(counts[0].name, 'New');
});
