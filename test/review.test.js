// The review tool's logic (tools/reports/review-lib.mjs): grouping, checking, deciding, and writing the data file.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addExtra, formatList, groupReports, inspect, planDecision, renderExtras } from '../tools/reports/review-lib.mjs';
import fr from '../src/languages/fr/index.js';
import it from '../src/languages/it/index.js';
import es from '../src/languages/es/index.js';

const languages = { fr, it, es };
const meaning = (id, user, typed, extra = {}) => ({ id, user_sub: user, lang: 'fr', verb: 'aller', mode: 'meaning', dir: 'fr-en', tense: null, person: null, typed, status: 'new', ...extra });
const conj = (id, user, typed, extra = {}) => ({ id, user_sub: user, lang: 'fr', verb: 'être', mode: 'conj', dir: null, tense: 'present', person: 1, typed, status: 'new', ...extra });

test('reports of the same card and answer form one group, counted by different players', () => {
  const groups = groupReports([
    meaning(4, 'a', 'travel'), meaning(7, 'b', 'travel'), meaning(9, 'a', 'depart'), conj(5, 'a', 'tu es là'),
  ]);
  assert.equal(groups.length, 3);
  const travel = groups.find(g => g.typed === 'travel');
  assert.deepEqual([travel.id, travel.ids, travel.players, travel.key], [4, [4, 7], 2, 'aller|meaning|fr-en']);
  assert.equal(groups.find(g => g.typed === 'tu es là').key, 'être|conj|present|1');
});

test('the group number is the lowest id and does not change when more players report', () => {
  const before = groupReports([meaning(4, 'a', 'travel')]);
  const after = groupReports([meaning(4, 'a', 'travel'), meaning(12, 'b', 'travel')]);
  assert.equal(before[0].id, 4);
  assert.equal(after[0].id, 4);
});

test('different languages, directions, tenses and people are separate groups; most-reported comes first', () => {
  const groups = groupReports([
    meaning(1, 'a', 'x'), meaning(2, 'a', 'x', { lang: 'es' }), meaning(3, 'a', 'x', { dir: 'en-fr' }),
    conj(4, 'a', 'x'), conj(5, 'a', 'x', { person: 2 }), conj(6, 'a', 'x', { tense: 'imparfait' }),
    meaning(7, 'b', 'popular'), meaning(8, 'c', 'popular'),
  ]);
  assert.equal(groups.length, 7);
  assert.equal(groups.filter(g => g.lang === 'fr')[0].typed, 'popular'); // 2 players beat 1
  assert.equal(groups[0].lang, 'es'); // grouped by language, in alphabetical order
});

test('rejected reports are not listed, but a new report of a rejected answer says so', () => {
  assert.equal(groupReports([meaning(1, 'a', 'travel', { status: 'rejected' })]).length, 0);
  const [g] = groupReports([meaning(1, 'a', 'travel', { status: 'rejected' }), meaning(2, 'b', 'travel')]);
  assert.deepEqual([g.ids, g.rejectedBefore], [[2], 1]);
});

test('inspect finds the expected answer, and flags answers that already count or cannot exist', () => {
  const [travel] = groupReports([meaning(1, 'a', 'travel')]);
  assert.deepEqual(inspect(travel, fr), { expected: aller().english, alreadyCounts: false });
  const [go] = groupReports([meaning(1, 'a', 'go')]);
  assert.equal(inspect(go, fr).alreadyCounts, true);
  const [near] = groupReports([meaning(1, 'a', 'allér', { dir: 'en-fr' })]);
  assert.equal(inspect(near, fr).alreadyCounts, true); // an accent slip is already accepted ("near")
  assert.match(inspect(groupReports([meaning(1, 'a', 'x', { verb: 'zzz' })])[0], fr).problem, /no "zzz" in its verbs deck/);
  assert.match(inspect(groupReports([conj(1, 'a', 'x', { tense: 'nope' })])[0], fr).problem, /no tense/);
  assert.match(inspect(groupReports([conj(1, 'a', 'x', { person: 5, verb: 'falloir' })])[0], fr).problem ?? '', /no present form|no "falloir"/);
});

test('accepting plans an addition and marks every report in the group', () => {
  const groups = groupReports([meaning(4, 'a', 'travel'), meaning(7, 'b', 'travel'), conj(5, 'a', 'tu es là')]);
  const plan = planDecision('accept', [4, 5], groups, languages);
  assert.deepEqual(plan.problems, []);
  assert.deepEqual(plan.additions, [
    { lang: 'fr', key: 'aller|meaning|fr-en', typed: 'travel' },
    { lang: 'fr', key: 'être|conj|present|1', typed: 'tu es là' },
  ]);
  assert.deepEqual(plan.markIds.sort((a, b) => a - b), [4, 5, 7]);
});

test('accepting something that already counts adds nothing but still marks it', () => {
  const groups = groupReports([meaning(4, 'a', 'go')]);
  const plan = planDecision('accept', [4], groups, languages);
  assert.deepEqual([plan.additions, plan.markIds, plan.notes.length], [[], [4], 1]);
});

test('rejecting adds nothing; an unknown number or an impossible card is a problem and nothing is planned for it', () => {
  const groups = groupReports([meaning(4, 'a', 'travel'), meaning(6, 'a', 'x', { verb: 'zzz' })]);
  const rejected = planDecision('reject', [4], groups, languages);
  assert.deepEqual([rejected.additions, rejected.markIds, rejected.problems], [[], [4], []]);
  assert.equal(planDecision('accept', [99], groups, languages).problems.length, 1);
  const bad = planDecision('accept', [6], groups, languages);
  assert.equal(bad.problems.length, 1);
  assert.deepEqual([bad.additions, bad.markIds], [[], []]);
});

test('adding an extra answer twice changes nothing and never edits the old object', () => {
  const base = { 'aller|meaning|fr-en': ['travel'] };
  assert.equal(addExtra(base, 'aller|meaning|fr-en', 'travel'), base);
  const more = addExtra(base, 'aller|meaning|fr-en', 'depart');
  assert.deepEqual(more['aller|meaning|fr-en'], ['travel', 'depart']);
  assert.deepEqual(base['aller|meaning|fr-en'], ['travel']);
  assert.deepEqual(addExtra({}, 'k', 'v'), { k: ['v'] });
});

test('the written file is sorted, readable, and imports back to the same data', async () => {
  const extras = { 'être|conj|present|1': ['tu es là'], "aller|meaning|fr-en": ["it's", 'travel'] };
  const text = renderExtras(extras);
  assert.ok(text.indexOf('aller|') < text.indexOf('être|'));
  assert.match(text, /^\/\/ Extra answers/);
  const back = (await import('data:text/javascript,' + encodeURIComponent(text))).default;
  assert.deepEqual(back, extras);
  assert.match(renderExtras({}), /export default \{\};\n$/);
});

test("each language's extra-answers.js is in the exact form the tool writes (so its diffs stay small)", () => {
  for (const code of Object.keys(languages)) {
    const onDisk = readFileSync(new URL(`../src/languages/${code}/extra-answers.js`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    assert.equal(onDisk, renderExtras(languages[code].extraAnswers), `${code}: re-run the tool or format the file like renderExtras does`);
  }
});

test('the list shows who, what, how many and what was expected', () => {
  const text = formatList(groupReports([meaning(4, 'a', 'travel'), meaning(7, 'b', 'travel')]), languages);
  assert.match(text, /French/);
  assert.match(text, /#4 {2}aller \(meaning, French → English\) {2}typed: "travel" {2}2 players {2}expected: /);
  assert.equal(formatList([], languages), 'No new reports.');
});

test('a report names its deck: its key starts with the deck (verbs keep theirs), and a deck the language lacks is not a real card', () => {
  const [phrase] = groupReports([meaning(1, 'a', 'x', { deck: 'phrases', verb: 'a pesar de', lang: 'es' })]);
  assert.deepEqual([phrase.deck, phrase.item, phrase.key], ['phrases', 'a pesar de', 'phrases|a pesar de|meaning|fr-en']);
  assert.match(inspect(phrase, es).problem, /es has no phrases deck/);
  assert.match(formatList([phrase], languages), /#1 {2}phrases: a pesar de \(meaning, Spanish → English\)/);
  assert.equal(groupReports([meaning(1, 'a', 'x', { deck: 'verbs' })])[0].key, 'aller|meaning|fr-en', 'a verbs report has the plain key');
  assert.equal(groupReports([meaning(1, 'a', 'x')])[0].deck, 'verbs', 'a row with no deck is a verbs report');
  const apart = groupReports([meaning(1, 'a', 'x', { deck: 'phrases' }), meaning(2, 'a', 'x')]);
  assert.deepEqual(apart.map(g => g.deck), ['phrases', 'verbs'], 'the same text in two decks is two groups, listed by deck');
});

function aller() {
  return fr.verbs.find(v => v.verb === 'aller');
}
