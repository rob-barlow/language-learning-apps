// Multiple choice questions in the regular quiz: the options a card offers, and how the setting is stored.

import test from 'node:test';
import assert from 'node:assert/strict';
import { CHOICE_COUNT, choiceOptions, makeCard } from '../src/lib/card.js';
import { DEFAULT_SETTINGS } from '../src/lib/constants.js';
import { meanings } from '../src/lib/text.js';
import fr from '../src/languages/fr/index.js';
import it from '../src/languages/it/index.js';
import es from '../src/languages/es/index.js';

const settings = (extra = {}) => ({ ...DEFAULT_SETTINGS, format: 'choice', ...extra });

test('multiple choice is off by default, and a typed card has no options', () => {
  assert.equal(DEFAULT_SETTINGS.format, 'typed');
  const card = makeCard(fr.verbs[0], DEFAULT_SETTINGS, 1, fr);
  assert.equal(card.format, undefined);
  assert.equal(card.options, undefined);
});

test('multiple choice applies to meaning questions only', () => {
  const conj = makeCard(fr.verbs[0], settings({ mode: 'conj' }), 1, fr);
  assert.equal(conj.mode, 'conj');
  assert.equal(conj.format, undefined);
});

for (const [code, language] of Object.entries({ fr, it, es })) {
  for (const dir of ['fr-en', 'en-fr']) {
    test(`${code} ${dir}: every verb gets four different options, one right, none sharing its meaning`, () => {
      for (const verb of language.verbs) {
        const card = makeCard(verb, settings({ dir, bands: [100] }), 1, language);
        assert.equal(card.format, 'choice');
        assert.equal(card.options.length, CHOICE_COUNT);
        assert.equal(new Set(card.options).size, CHOICE_COUNT, `${verb.verb}: ${card.options}`);
        // the right option is the answer the card would show, in the place answerIndex says
        assert.equal(card.options[card.answerIndex], dir === 'fr-en' ? verb.english : verb.verb);
        // and no other option is also a right answer
        const mine = new Set(meanings(verb.english));
        card.options.forEach((option, i) => {
          if (i === card.answerIndex) return;
          const other = language.verbs.find(v => (dir === 'fr-en' ? v.english : v.verb) === option);
          assert.ok(other, `${verb.verb}: option "${option}" is a verb of this language`);
          assert.notEqual(other.verb, verb.verb);
          assert.ok(!meanings(other.english).some(m => mine.has(m)), `${verb.verb} / ${other.verb} share a meaning`);
        });
      }
    });
  }
}

test('the wrong options come from the ranks being practised, and the right one lands in every place over many cards', () => {
  const verb = fr.verbs[5];
  const places = new Set();
  for (let i = 0; i < 200; i++) {
    const { options, answerIndex } = choiceOptions(verb, 'fr-en', fr, settings({ bands: [100] }));
    places.add(answerIndex);
    for (const option of options) {
      const v = fr.verbs.find(x => x.english === option);
      assert.ok(v.rank <= 100, `${option} is rank ${v.rank}`);
    }
  }
  assert.deepEqual([...places].sort(), [0, 1, 2, 3]); // shuffled, not always first
});

test('a tiny selection still gets four options by looking further', () => {
  const { options } = choiceOptions(fr.verbs[0], 'fr-en', fr, { bands: [], pile: 'always' });
  assert.equal(options.length, CHOICE_COUNT);
});
