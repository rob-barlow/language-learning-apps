// Hindi: the data, and the marking of the two scripts (decision: docs/specs/hindi.md). Run with: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import hi from '../src/languages/hi/index.js';
import { grade, expectedText, isCorrect } from '../src/lib/grade.js';
import { makeCard, describeCard, choiceOptions, CHOICE_COUNT } from '../src/lib/card.js';
import { meanings, verbLabel, verbForms } from '../src/lib/text.js';
import { VERSUS } from '../src/lib/versus.js';
import { decksOf } from '../src/decks/index.js';

// What languages-api accepts as a verb (see its src/config.js): letters and marks, so Devanagari is fine.
const API_VERB_PATTERN = /^[\p{L}\p{M}'’ -]{1,64}$/u;
const DEVANAGARI = /^[ऀ-ॿ]+$/;
const ROMAN = /^[a-zāīūṛṭḍṁṅñśṣ]+$/; // lower-case Latin with the marks the romanisation uses

const verbCard = (v, dir) => makeCard(v, { mode: 'meaning', dir }, 1, decksOf(hi).verbs);
const find = name => hi.verbs.find(v => v.verb === name);

test('hi: configuration is complete, and meaning only', () => {
  assert.equal(hi.code, 'hi');
  for (const field of ['name', 'title', 'tagline', 'storageKey', 'credit']) assert.ok(hi[field], `${field} is empty`);
  assert.deepEqual(hi.tenses, []);
  assert.deepEqual(hi.persons, []);
  assert.equal(typeof hi.strip, 'function');
  assert.ok(hi.tiers.length > 0 && hi.tiers.every(n => n <= hi.verbs.length), 'tiers must not exceed the verbs available');
});

test('hi: verb data is well formed', () => {
  assert.ok(hi.verbs.length >= 100);
  const seen = new Set();
  hi.verbs.forEach((v, i) => {
    const where = `hi #${i + 1} ${v.verb}`;
    assert.equal(v.rank, i + 1, `${where}: ranks must run 1, 2, 3, ... in order`);
    assert.ok(!seen.has(v.verb), `${where}: listed twice`);
    seen.add(v.verb);
    assert.match(v.verb, API_VERB_PATTERN, `${where}: the API would reject this verb`);
    assert.match(v.verb, DEVANAGARI, `${where}: verb must be Devanagari`);
    assert.ok(v.verb.endsWith('ना'), `${where}: an infinitive ends in ना`);
    assert.match(v.roman, ROMAN, `${where}: roman "${v.roman}" has unexpected characters`);
    assert.ok(v.roman.endsWith('nā'), `${where}: roman "${v.roman}" should end in nā`);
    assert.match(v.example, /[ऀ-ॿ]/, `${where}: example must be Devanagari`);
    assert.ok(/\p{L}/u.test(v.example_roman) && !/[ऀ-ॿ]/.test(v.example_roman), `${where}: example_roman must be Latin`);
    for (const field of ['english', 'example_en']) assert.ok(v[field]?.trim(), `${where}: ${field} is empty`);
    assert.ok(meanings(v.english).length > 0, `${where}: english has no usable meaning`);
    assert.ok(hi.tiers.includes(v.tier), `${where}: tier ${v.tier} is not one of the tiers`);
  });
  // two verbs may not share a romanisation, or typing it would be ambiguous
  const romans = hi.verbs.map(v => v.roman);
  assert.equal(new Set(romans).size, romans.length, 'two verbs have the same romanisation');
});

test('hi: a verb is shown with its romanisation, other languages without', () => {
  assert.equal(verbLabel(find('करना')), 'करना (karnā)');
  assert.equal(verbLabel({ verb: 'aller' }), 'aller');
  assert.deepEqual(verbForms(find('करना')), ['करना', 'karnā']);
  assert.deepEqual(verbForms({ verb: 'aller' }), ['aller']);
  const out = describeCard(verbCard(find('करना'), 'fr-en'), hi);
  assert.equal(out.prompt, 'करना (karnā)');
  assert.equal(expectedText(verbCard(find('करना'), 'en-fr'), hi), 'करना (karnā)');
});

test('hi: English to Hindi accepts the Devanagari or the romanisation', () => {
  const card = verbCard(find('करना'), 'en-fr');
  assert.equal(grade('करना', card, hi), 'ok');
  assert.equal(grade('karnā', card, hi), 'ok');
  assert.equal(grade('Karnā', card, hi), 'ok'); // case does not matter
  assert.equal(grade('karna', card, hi), 'near'); // without the long-vowel mark, like a missing accent
  assert.equal(grade('khana', card, hi), 'bad');
  assert.equal(grade('जाना', card, hi), 'bad');
});

test('hi: marks without dots and the other nasal sign count as near', () => {
  const read = verbCard(find('पढ़ना'), 'en-fr');
  assert.equal(grade('paṛhnā', read, hi), 'ok');
  assert.equal(grade('parhna', read, hi), 'near'); // no dot under the ṛ, no long mark
  assert.equal(grade('पढना', read, hi), 'near'); // ढ without the dot
  assert.equal(grade('पढ़ना', read, hi), 'ok');
  const reach = verbCard(find('पहुँचना'), 'en-fr');
  assert.equal(grade('पहुँचना', reach, hi), 'ok');
  assert.equal(grade('पहुंचना', reach, hi), 'near'); // anusvara for chandrabindu: a common spelling
  assert.equal(grade('pahuṁchnā', reach, hi), 'ok');
});

test('hi: Hindi to English marks the meanings as usual', () => {
  const card = verbCard(find('देखना'), 'fr-en');
  assert.equal(grade('to see', card, hi), 'ok');
  assert.equal(grade('watch', card, hi), 'ok');
  assert.equal(grade('eat', card, hi), 'bad');
});

test('hi: every verb, both directions, both scripts, is marked correct', () => {
  for (const v of hi.verbs) {
    for (const answer of [v.verb, v.roman]) {
      assert.equal(grade(answer, verbCard(v, 'en-fr'), hi), 'ok', `${v.verb}: "${answer}"`);
      assert.ok(isCorrect(grade(hi.strip(answer), verbCard(v, 'en-fr'), hi)), `${v.verb}: stripped "${answer}"`);
    }
    assert.equal(grade(meanings(v.english)[0], verbCard(v, 'fr-en'), hi), 'ok', `${v.verb}: first meaning`);
  }
});

test('hi: a typo is forgiven in either script, but never another verb', () => {
  const card = verbCard(find('खरीदना'), 'en-fr'); // kharīdnā
  assert.equal(grade('kharidnee', card, hi), 'bad'); // two letters wrong
  assert.equal(grade('kharidna', card, hi), 'near');
  assert.equal(grade('khareedna', card, hi), 'bad');
  assert.equal(grade('kharidne', card, hi), 'typo'); // one letter off after the marks are ignored
  // a real answer to another card is never a typo: bolnā and holnā-like pairs must not pass
  const speak = verbCard(find('बोलना'), 'en-fr');
  assert.equal(grade('खोलना', speak, hi), 'bad'); // बोलना is "to speak", खोलना is "to open"
  assert.equal(grade('kholna', speak, hi), 'bad');
});

test('hi: which verbs are the same once the marks are ignored', () => {
  // Typing without marks ("nikalna") is accepted as "near" for either of such a pair: a player who cannot type the
  // long-vowel mark cannot tell them apart. Known pairs are listed; a new one should be a conscious choice.
  const same = [];
  const forms = hi.verbs.map(v => ({ v, s: hi.strip(v.roman) }));
  for (const a of forms) for (const b of forms) if (a.v.rank < b.v.rank && a.s === b.s) same.push(`${a.v.roman}/${b.v.roman}`);
  assert.deepEqual(same, ['nikalnā/nikālnā']);
});

test('hi: multiple choice options show the label', () => {
  const v = find('खाना');
  const { options, answerIndex } = choiceOptions(v, 'en-fr', decksOf(hi).verbs, { bands: [100] });
  assert.equal(options.length, CHOICE_COUNT);
  assert.equal(options[answerIndex], 'खाना (khānā)');
  assert.ok(options.every(o => /\(.+\)$/.test(o)));
  const into = choiceOptions(v, 'fr-en', decksOf(hi).verbs, { bands: [100] });
  assert.equal(into.options[into.answerIndex], 'to eat');
});

test('hi: the 1v1 bands are the ones the verbs reach (the API has the same count in VERB_COUNT)', () => {
  assert.ok(hi.tiers.every(to => VERSUS.BANDS.includes(to)), 'every tier must be a 1v1 band');
  assert.equal(hi.verbs.length, 100, 'languages-api src/config.js VERB_COUNT.hi must match the number of verbs');
});
