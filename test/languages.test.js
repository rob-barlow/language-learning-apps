// Checks every language's configuration and verb data, and that the marking logic accepts
// every correct answer in every language. Run with: npm test
//
// Add a language folder under src/languages/ and add its code to CODES below.

import test from 'node:test';
import assert from 'node:assert/strict';
import { grade } from '../src/lib/grade.js';
import { makeCard } from '../src/lib/card.js';
import { meanings } from '../src/lib/text.js';
import { LANGUAGES as SCOREBOARD_TABS } from '../src/lib/constants.js';

import fr from '../src/languages/fr/index.js';
import it from '../src/languages/it/index.js';
import es from '../src/languages/es/index.js';
import hi from '../src/languages/hi/index.js';
import { decksOf } from '../src/decks/index.js';

// The languages with conjugation data. Hindi (meaning questions only) is tested in hindi.test.js.
const LANGUAGES = { fr, it, es };
const ALL_LANGUAGES = { ...LANGUAGES, hi };

// What languages-api accepts as a verb (see its src/config.js): the whole list must be saveable.
const API_VERB_PATTERN = /^[\p{L}\p{M}'’ -]{1,64}$/u;

for (const [code, language] of Object.entries(LANGUAGES)) {
  const { verbs } = language;
  // The French data predates this check and has gaps (e.g. the impersonal "falloir" has null forms).
  const mayHaveGaps = code === 'fr';
  // Defective verbs have tenses that don't exist (Spanish "soler" has no compound tenses or future).
  const DEFECTIVE = { fr: [], it: [], es: ['soler'] }[code];

  test(`${code}: configuration is complete`, () => {
    assert.equal(language.code, code);
    for (const field of ['name', 'title', 'tagline', 'storageKey', 'credit']) {
      assert.ok(typeof language[field] === 'string' && language[field], `${field} must be a non-empty string`);
    }
    assert.equal(language.persons.length, 6);
    assert.ok(language.tenses.length > 0);
    // every tense says in a sentence or two what it is for (shown under its conjugation table)
    for (const t of language.tenses) assert.match(t.about ?? '', /^.{20,300}$/, `${code}: ${t.key} needs an about note`);
    assert.ok(language.pronouns instanceof RegExp);
    assert.equal(typeof language.strip, 'function');
    assert.ok(language.participle.label);
    assert.ok(language.tiers.length > 0 && language.tiers.every(n => n <= verbs.length), 'tiers must not exceed the verbs available');
  });

  test(`${code}: verb data is well formed`, () => {
    assert.ok(verbs.length >= 100);
    const names = new Set();
    verbs.forEach((v, i) => {
      const where = `${code} #${i + 1} ${v.verb}`;
      assert.equal(v.rank, i + 1, `${where}: ranks must run 1, 2, 3, ... in order`);
      assert.ok(!names.has(v.verb), `${where}: listed twice`);
      names.add(v.verb);
      assert.match(v.verb, API_VERB_PATTERN, `${where}: the API would reject this verb`);
      const defective = DEFECTIVE.includes(v.verb);
      for (const field of ['english', 'example', 'example_en', ...(defective ? [] : ['past_participle'])]) {
        assert.ok(typeof v[field] === 'string' && v[field].trim(), `${where}: ${field} is empty`);
      }
      assert.ok(meanings(v.english).length > 0, `${where}: english has no usable meaning`);
      if (language.participle.auxiliary && !defective) assert.ok(v.auxiliary, `${where}: auxiliary is missing`);
      if (v.source !== undefined) assert.match(v.source, /^tatoeba\.org #\d+/, `${where}: source should name the Tatoeba sentence`);
      for (const { key } of language.tenses) {
        const forms = v.conjugations[key];
        assert.ok(Array.isArray(forms) && forms.length === language.persons.length, `${where}: ${key} needs one form per person`);
        assert.ok(forms.every(f => typeof f === 'string' || (mayHaveGaps && f === null)), `${where}: ${key} forms must be strings`);
        const emptyRow = defective && forms.every(f => !f);
        if (!mayHaveGaps && !emptyRow) {
          assert.ok(forms.every(Boolean), `${where}: ${key} has an empty form`);
          assert.ok(forms.every(f => language.pronouns.test(f)), `${where}: ${key} forms should start with a pronoun: ${forms}`);
        }
      }
    });
  });

  test(`${code}: every correct answer is marked correct`, () => {
    for (const v of verbs) {
      // meaning questions, both directions
      for (const dir of ['fr-en', 'en-fr']) {
        const card = makeCard(v, { mode: 'meaning', dir }, 1, decksOf(language).verbs);
        const answer = dir === 'fr-en' ? meanings(v.english)[0] : v.verb;
        assert.equal(grade(answer, card, language), 'ok', `${v.verb} ${dir}: "${answer}"`);
      }
      // conjugation questions: the exact form, the form without its pronoun, and without accents
      for (const { key } of language.tenses) {
        v.conjugations[key].forEach((form, person) => {
          if (!form) return;
          const card = { ...makeCard(v, { mode: 'conj', dir: 'fr-en' }, 1, decksOf(language).verbs), tense: key, person, expected: form };
          assert.equal(grade(form, card, language), 'ok', `${v.verb} ${key}[${person}]: "${form}"`);
          const bare = form.replace(language.pronouns, '');
          // the whole pronoun comes off ("ils parlent" -> "parlent", not "s parlent"): what is taken ends at a space or apostrophe
          assert.match(form.slice(0, form.length - bare.length), /[\s'’]$/, `${v.verb} ${key}[${person}] pronoun not taken off whole: "${form}" -> "${bare}"`);
          assert.equal(grade(bare, card, language), 'ok', `${v.verb} ${key}[${person}] without pronoun: "${bare}"`);
          assert.notEqual(grade(language.strip(form), card, language), 'bad', `${v.verb} ${key}[${person}] without accents`);
        });
      }
    }
  });
}

test('Spanish: ñ is not treated as an accent', () => {
  const card = { mode: 'meaning', dir: 'en-fr', v: { verb: 'soñar', english: 'to dream' } };
  assert.equal(grade('soñar', card, es), 'ok');
  assert.equal(grade('sonar', card, es), 'bad'); // a different verb, not a missing accent
  assert.equal(grade('sonar', { ...card, v: { verb: 'sonar', english: 'to sound' } }, es), 'ok');
});

test('Italian: the pronoun is optional, accents are "near"', () => {
  const card = { mode: 'conj', dir: 'fr-en', expected: 'lui è andato', v: { english: 'to go' } };
  assert.equal(grade('lui è andato', card, it), 'ok');
  assert.equal(grade('lei è andato', card, it), 'ok'); // any pronoun is dropped
  assert.equal(grade('è andato', card, it), 'ok');
  assert.equal(grade('e andato', card, it), 'near');
});

test('the scoreboard tabs list every language, with the names each site uses', () => {
  assert.deepEqual(
    SCOREBOARD_TABS.map(({ code, name }) => ({ code, name })),
    Object.values(ALL_LANGUAGES).map(l => ({ code: l.code, name: l.name })),
  );
});

test('each language site has the address it is deployed at (wrangler*.jsonc), used for 1v1 invite links', () => {
  for (const { code, host } of SCOREBOARD_TABS) assert.equal(host, `${code}.robdev.uk`);
});
