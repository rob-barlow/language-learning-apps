// The shape of every language's phrases.js (docs/specs/vocab-decks.md, "Data model"). A language is added to PHRASES when it
// gets a Phrases deck.

import test from 'node:test';
import assert from 'node:assert/strict';
import { norm } from '../src/lib/text.js';
import { PHRASE_SUBTYPES } from '../src/decks/phrases.js';

import fr from '../src/languages/fr/index.js';
import frPhrases from '../src/languages/fr/phrases.js';

const PHRASES = { fr: { language: fr, phrases: frPhrases } };
const SUBTYPES = PHRASE_SUBTYPES.map(s => s.id);
// What languages-api accepts as an item's key (ITEM_PATTERN in its src/config.js).
const API_ITEM_PATTERN = /^[\p{L}\p{M}'’ -]{1,64}$/u;
const MIN_PER_SUBTYPE = 5; // so every filter in the picker has something to practise

for (const [code, { language, phrases }] of Object.entries(PHRASES)) {
  test(`${code}: every phrase has the fields the Phrases deck needs`, () => {
    const texts = new Set();
    const ranks = new Set();
    for (const p of phrases) {
      const where = `${code} phrase #${p.rank} "${p.text}"`;
      assert.match(p.text, API_ITEM_PATTERN, `${where}: the API would reject this key`);
      assert.equal(p.text, norm(p.text), `${where}: write it lower case, single-spaced, trimmed`);
      assert.ok(!texts.has(p.text), `${where}: listed twice`);
      texts.add(p.text);
      assert.ok(Number.isInteger(p.rank) && p.rank >= 1, `${where}: needs a whole rank from 1`);
      assert.ok(!ranks.has(p.rank), `${where}: duplicate rank`);
      ranks.add(p.rank);
      assert.ok(SUBTYPES.includes(p.sub), `${where}: unknown subtype "${p.sub}"`);
      for (const field of ['en', 'example', 'example_en']) {
        assert.ok(typeof p[field] === 'string' && p[field].trim() === p[field] && p[field], `${where}: ${field} is missing or untidy`);
      }
      assert.ok(/[.!?]$/.test(p.example) && /[.!?]$/.test(p.example_en), `${where}: examples are whole sentences`);
    }
  });

  test(`${code}: a verbal phrase links to a real verb, and only a verbal phrase does`, () => {
    const verbs = new Set(language.verbs.map(v => v.verb));
    for (const p of phrases) {
      if (p.verb !== undefined) assert.ok(verbs.has(p.verb), `${code} "${p.text}": ${code} has no verb "${p.verb}"`);
      if (p.sub === 'verbal') assert.ok(p.verb, `${code} "${p.text}": a verbal phrase needs its verb`);
      else assert.equal(p.verb, undefined, `${code} "${p.text}": only a verbal phrase has a verb link`);
    }
  });

  test(`${code}: each subtype has enough phrases to practise, and the list is in rank order`, () => {
    for (const sub of SUBTYPES) {
      assert.ok(phrases.filter(p => p.sub === sub).length >= MIN_PER_SUBTYPE, `${code}: too few ${sub} phrases`);
    }
    assert.deepEqual(phrases.map(p => p.rank), phrases.map((_, i) => i + 1), `${code}: ranks run 1, 2, 3... in file order`);
  });
}
