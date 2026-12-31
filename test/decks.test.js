// The shape every word deck must have (docs/specs/vocab-decks.md, "Deck shape"), checked on every language's Verbs deck.
// A deck added later is run through the same checks.

import test from 'node:test';
import assert from 'node:assert/strict';
import { decksOf, deckOf } from '../src/decks/index.js';
import { makeCard } from '../src/lib/card.js';
import { grade } from '../src/lib/grade.js';
import { verbForms, verbLabel, answerMeanings } from '../src/lib/text.js';

import fr from '../src/languages/fr/index.js';
import it from '../src/languages/it/index.js';
import es from '../src/languages/es/index.js';
import hi from '../src/languages/hi/index.js';

const LANGUAGES = { fr, it, es, hi };

// What languages-api accepts as an item's key in any deck (ITEM_PATTERN in its src/config.js): letters and marks, so
// Devanagari is fine, but no commas, digits or "|" (which the extra-answers keys use to separate their parts).
const API_ITEM_PATTERN = /^[\p{L}\p{M}'’ -]{1,64}$/u;
// The decks the API accepts for each language (LANG_DECKS in the same file). Kept in step by hand, like the Hindi VERB_COUNT.
const API_LANG_DECKS = { fr: ['phrases', 'verbs'], it: ['verbs'], es: ['verbs'], hi: ['verbs'] };

// What the shared code relies on in any deck.
function checkDeck(deck, label) {
  assert.ok(typeof deck.id === 'string' && deck.id, `${label}: id`);
  assert.ok(Array.isArray(deck.items) && deck.items.length > 0, `${label}: has items`);
  const ranks = new Set();
  const keys = new Set();
  for (const item of deck.items) {
    const key = deck.keyOf(item);
    assert.ok(typeof key === 'string' && key, `${label}: every item has a key`);
    assert.match(key, API_ITEM_PATTERN, `${label}: the API would reject the key "${key}"`);
    assert.ok(!keys.has(key), `${label}: duplicate key ${key}`);
    keys.add(key);
    assert.ok(Number.isInteger(item.rank) && item.rank >= 1, `${label}: ${key} needs a whole rank from 1`);
    assert.ok(!ranks.has(item.rank), `${label}: duplicate rank ${item.rank}`);
    ranks.add(item.rank);
    assert.ok(deck.promptOf(item), `${label}: ${key} has a prompt`);
    assert.ok(deck.formsOf(item).length > 0, `${label}: ${key} has something to type`);
    assert.ok(deck.meaningsOf(item).length > 0, `${label}: ${key} has an English answer`);
    assert.ok(deck.englishOf(item), `${label}: ${key} has English to show`);
  }
}

for (const [code, language] of Object.entries(LANGUAGES)) {
  test(`${code}: every deck has the shape every deck needs, and the API accepts exactly these decks`, () => {
    const decks = decksOf(language);
    for (const [id, deck] of Object.entries(decks)) {
      assert.equal(deck.id, id);
      checkDeck(deck, `${code} ${id}`);
    }
    assert.deepEqual(Object.keys(decks).sort(), API_LANG_DECKS[code], 'languages-api src/config.js LANG_DECKS must match');
  });

  test(`${code}: the Verbs deck is the language's verbs, answered as the app always has`, () => {
    const deck = decksOf(language).verbs;
    assert.equal(deck.id, 'verbs');
    assert.equal(deck.items, language.verbs);
    for (const verb of language.verbs) {
      assert.equal(deck.keyOf(verb), verb.verb);
      assert.equal(deck.promptOf(verb), verbLabel(verb));
      assert.deepEqual(deck.formsOf(verb), verbForms(verb));
      assert.deepEqual(deck.meaningsOf(verb), answerMeanings(verb));
      assert.equal(deck.englishOf(verb), verb.english);
    }
  });
}

test('a language gets the same decks every time', () => {
  assert.equal(decksOf(fr), decksOf(fr));
  assert.notEqual(decksOf(fr), decksOf(es));
});

test('a reflexive-only verb is shown with its label but keyed by its infinitive', () => {
  const deck = decksOf(fr).verbs;
  const souvenir = deck.items.find(v => v.label === 'se souvenir');
  assert.ok(souvenir, 'French has "se souvenir"');
  assert.equal(deck.keyOf(souvenir), 'souvenir');
  assert.equal(deck.promptOf(souvenir), 'se souvenir');
  assert.ok(deck.formsOf(souvenir).includes('souvenir') && deck.formsOf(souvenir).includes('se souvenir'));
});

test('a card says which deck it belongs to; one that says nothing is a verbs card', () => {
  assert.equal(deckOf({ v: {} }, fr), decksOf(fr).verbs);
  assert.equal(deckOf({ v: {}, deck: 'verbs' }, fr), decksOf(fr).verbs);
  assert.equal(deckOf({ v: {}, deck: 'phrases' }, fr), decksOf(fr).phrases);
  assert.equal(deckOf({ v: {}, deck: 'phrases' }, es), undefined); // Spanish has no phrases yet
});

test('conjugate picks a tense, then a person, from forms the verb really has', () => {
  const deck = decksOf(fr).verbs;
  const verb = { conjugations: { present: ['a', '', 'c', '', '', ''], imparfait: ['', '', '', '', '', ''], passe_compose: ['', '', '', '', '', ''], futur_simple: ['', '', '', '', '', ''] } };
  const first = () => 0;
  assert.deepEqual(deck.conjugate(verb, { tenses: null, pick: first }), { tense: 'present', person: 0, expected: 'a' });
  const last = n => n - 1;
  assert.deepEqual(deck.conjugate(verb, { tenses: [], pick: last }), { tense: 'present', person: 2, expected: 'c' });
  // tenses the player picked that the verb lacks: it falls back to one it has
  assert.equal(deck.conjugate(verb, { tenses: ['imparfait'], pick: first }).tense, 'present');
});

test('a verb with no forms at all has nothing to conjugate, so its card is a meaning card', () => {
  const deck = decksOf(fr).verbs;
  const none = { rank: 1, verb: 'x', english: 'to x', conjugations: { present: [], imparfait: [], passe_compose: [], futur_simple: [] } };
  assert.equal(deck.conjugate(none, { tenses: null, pick: () => 0 }), null);
  assert.equal(makeCard(none, { mode: 'conj', dir: 'fr-en' }, 1, deck).mode, 'meaning');
});

test('a card is made for its deck, and a deck without conjugation never makes a conjugation card', () => {
  const deck = decksOf(fr).verbs;
  assert.equal(makeCard(fr.verbs[0], { mode: 'meaning', dir: 'fr-en' }, 1, deck).deck, 'verbs');
  const { conjugate, ...plain } = deck; // a deck like Phrases
  assert.equal(makeCard(fr.verbs[0], { mode: 'conj', dir: 'fr-en' }, 1, plain).mode, 'meaning');
});

test('fr: the Phrases deck asks for the phrase itself, and marks it as it marks a verb', () => {
  const deck = decksOf(fr).phrases;
  assert.deepEqual([deck.id, deck.items, deck.names.many, deck.conjugate], ['phrases', fr.phrases, 'phrases', undefined]);
  assert.deepEqual(deck.tiers, [100, 104], 'bands of a hundred ranks, the last ending at the highest rank');
  const need = fr.phrases.find(p => p.text === 'avoir besoin de');
  assert.deepEqual([deck.keyOf(need), deck.promptOf(need), deck.formsOf(need)], ['avoir besoin de', 'avoir besoin de', ['avoir besoin de']]);
  const into = makeCard(need, { mode: 'meaning', dir: 'fr-en' }, 1, deck);
  assert.equal(into.deck, 'phrases');
  assert.equal(grade('to need', into, fr), 'ok');
  assert.equal(grade('need', into, fr), 'ok', 'the "to" is optional, as for a verb');
  assert.equal(grade('to want', into, fr), 'bad');
  const out = makeCard(need, { mode: 'meaning', dir: 'en-fr' }, 2, deck);
  assert.equal(grade('avoir besoin de', out, fr), 'ok');
  assert.equal(grade('avoir faim', out, fr), 'bad');
  assert.equal(grade('avoir besoin du', out, fr), 'typo', 'one slip in a long phrase is forgiven, as in a verb');
  const cause = fr.phrases.find(p => p.text === 'à cause de');
  assert.equal(grade('a cause de', makeCard(cause, { mode: 'meaning', dir: 'en-fr' }, 3, deck), fr), 'near', 'a missing accent is near, as for a verb');
  const either = fr.phrases.find(p => p.text === 'bien que');
  assert.equal(grade('although', makeCard(either, { mode: 'meaning', dir: 'fr-en' }, 4, deck), fr), 'ok');
  assert.equal(makeCard(need, { mode: 'conj', tenses: null }, 5, deck).mode, 'meaning', 'a phrase is never a conjugation card');
});

test('a phrase asked in a multiple choice card has three other phrases as wrong options', () => {
  const deck = decksOf(fr).phrases;
  const card = makeCard(deck.items[0], { mode: 'meaning', dir: 'fr-en', format: 'choice', bands: [100] }, 1, deck);
  assert.equal(card.options.length, 4);
  assert.equal(card.options[card.answerIndex], deck.items[0].en);
  assert.equal(new Set(card.options).size, 4);
});
