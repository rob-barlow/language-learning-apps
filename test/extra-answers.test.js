// Extra accepted answers: how the marking uses them, and that every language's list is valid.
// See docs/specs/answer-feedback.md.

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DECK, decksOf } from '../src/decks/index.js';
import { grade, extraKey, extraKeyFor, expectedText } from '../src/lib/grade.js';
import { norm } from '../src/lib/text.js';

import fr from '../src/languages/fr/index.js';
import it from '../src/languages/it/index.js';
import es from '../src/languages/es/index.js';

const LANGUAGES = { fr, it, es };
const aller = fr.verbs.find(v => v.verb === 'aller');
const etre = fr.verbs.find(v => v.verb === 'être');

const meaningCard = (v, dir) => ({ mode: 'meaning', dir, v });
const conjCard = (v, tense, person) => ({ mode: 'conj', v, tense, person, expected: v.conjugations[tense][person] });
const withExtras = extraAnswers => ({ ...fr, extraAnswers });

test('keys name the verb, the mode and the direction, or the tense and person', () => {
  assert.equal(extraKey(meaningCard(aller, 'fr-en'), fr), 'aller|meaning|fr-en');
  assert.equal(extraKey(conjCard(etre, 'present', 2), fr), 'être|conj|present|2');
});

test('a key outside the Verbs deck starts with the deck, so it cannot be mistaken for a verb', () => {
  assert.equal(extraKeyFor('verbs', 'aller', { mode: 'meaning', dir: 'fr-en' }), 'aller|meaning|fr-en');
  assert.equal(extraKeyFor('phrases', 'a pesar de', { mode: 'meaning', dir: 'en-fr' }), 'phrases|a pesar de|meaning|en-fr');
  assert.equal(extraKeyFor('phrases', 'echar de menos', { mode: 'conj', tense: 'presente', person: 0 }), 'phrases|echar de menos|conj|presente|0');
  assert.equal(extraKey({ ...meaningCard(aller, 'fr-en'), deck: 'verbs' }, fr), 'aller|meaning|fr-en', 'a card that names the Verbs deck gets the plain key');
});

test('without extras nothing changes', () => {
  assert.equal(grade('travel', meaningCard(aller, 'fr-en'), fr), 'bad');
  assert.equal(grade('travel', meaningCard(aller, 'fr-en'), { ...fr, extraAnswers: undefined }), 'bad');
});

test('an extra meaning counts, with "to" optional, case ignored and accents lenient', () => {
  const lang = withExtras({ 'aller|meaning|fr-en': ['travel', 'dépêcher'] });
  const card = meaningCard(aller, 'fr-en');
  assert.equal(grade('travel', card, lang), 'ok');
  assert.equal(grade('to travel', card, lang), 'ok');
  assert.equal(grade('  TRAVEL ', card, lang), 'ok');
  assert.equal(grade('depecher', card, lang), 'near');
  assert.equal(grade('banana', card, lang), 'bad');
});

test('an extra applies only to its own card and direction', () => {
  const lang = withExtras({ 'aller|meaning|fr-en': ['travel'] });
  assert.equal(grade('travel', meaningCard(etre, 'fr-en'), lang), 'bad');
  assert.equal(grade('travel', meaningCard(aller, 'en-fr'), lang), 'bad');
});

test('an extra answer in the other direction is a verb', () => {
  const lang = withExtras({ 'aller|meaning|en-fr': ['partir'] });
  assert.equal(grade('partir', meaningCard(aller, 'en-fr'), lang), 'ok');
  assert.equal(grade('aller', meaningCard(aller, 'en-fr'), lang), 'ok'); // the normal answer still works
});

test('an extra form counts for its own person only, with or without the pronoun', () => {
  const lang = withExtras({ 'être|conj|present|0': ['je suis là'] });
  assert.equal(grade('je suis là', conjCard(etre, 'present', 0), lang), 'ok');
  assert.equal(grade('suis là', conjCard(etre, 'present', 0), lang), 'ok');
  assert.equal(grade('je suis là', conjCard(etre, 'present', 1), lang), 'bad');
});

test('extras never make a right answer wrong or change what is shown', () => {
  const lang = withExtras({ 'aller|meaning|fr-en': ['travel'] });
  const card = meaningCard(aller, 'fr-en');
  assert.equal(grade('go', card, lang), 'ok');
  assert.equal(expectedText(card, lang), aller.english);
});

for (const [code, language] of Object.entries(LANGUAGES)) {
  test(`${code}: extra-answers.js is valid, minimal and tidy`, () => {
    const seen = new Set();
    for (const [key, list] of Object.entries(language.extraAnswers)) {
      // a key of a deck other than Verbs starts with the deck's id (see extraKeyFor)
      const parts = key.split('|');
      const deck = decksOf(language)[parts[0]] ?? decksOf(language)[DEFAULT_DECK];
      if (deck.id === parts[0]) parts.shift();
      const [itemKey, mode, third, fourth] = parts;
      const v = deck.items.find(x => deck.keyOf(x) === itemKey);
      assert.ok(v, `${key}: no such item in the ${deck.id} deck`);
      let card;
      if (mode === 'meaning') {
        assert.ok(['fr-en', 'en-fr'].includes(third) && fourth === undefined, `${key}: bad direction`);
        card = { ...meaningCard(v, third), deck: deck.id };
      } else {
        assert.ok(deck.conjugate, `${key}: the ${deck.id} deck has no conjugation cards`);
        const person = Number(fourth);
        assert.equal(mode, 'conj', `${key}: mode must be meaning or conj`);
        assert.ok(language.tenses.some(t => t.key === third), `${key}: unknown tense`);
        assert.ok(Number.isInteger(person) && v.conjugations[third]?.[person], `${key}: that person has no form`);
        card = { ...conjCard(v, third, person), deck: deck.id };
      }
      assert.equal(extraKey(card, language), key, `${key}: key is not in the canonical form`);
      assert.ok(Array.isArray(list) && list.length > 0, `${key}: needs a non-empty list`);
      for (const extra of list) {
        const where = `${key} -> "${extra}"`;
        assert.ok(typeof extra === 'string' && extra.length <= 100, `${where}: must be a string of at most 100 characters`);
        assert.equal(extra, norm(extra), `${where}: write it lower case, single-spaced, trimmed`);
        assert.ok(!seen.has(where), `${where}: listed twice`);
        seen.add(where);
        // Checked against the data alone (typo forgiveness off, so real alternate spellings like "recognise" stay valid), so an entry the normal rules already accept is flagged as redundant.
        assert.equal(grade(extra, card, { ...language, extraAnswers: undefined }, { forgiveTypos: false }), 'bad', `${where}: already accepted without it`);
      }
    }
  });
}
