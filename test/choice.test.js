// Multiple choice questions in the regular quiz: the options a card offers, and how the setting is stored.

import test from 'node:test';
import assert from 'node:assert/strict';
import { CHOICE_COUNT, cardFromDeal, choiceOptions, makeCard, seededRandom } from '../src/lib/card.js';
import { VERSUS, modeOf } from '../src/lib/versus.js';
import { DEFAULT_SETTINGS } from '../src/lib/constants.js';
import { answerMeanings, verbLabel } from '../src/lib/text.js';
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
        assert.equal(card.options[card.answerIndex], dir === 'fr-en' ? verb.english : verbLabel(verb));
        // and no other option is also a right answer
        const mine = new Set(answerMeanings(verb));
        card.options.forEach((option, i) => {
          if (i === card.answerIndex) return;
          const other = language.verbs.find(v => (dir === 'fr-en' ? v.english : verbLabel(v)) === option);
          assert.ok(other, `${verb.verb}: option "${option}" is a verb of this language`);
          assert.notEqual(other.verb, verb.verb);
          assert.ok(!answerMeanings(other).some(m => mine.has(m)), `${verb.verb} / ${other.verb} share a meaning`);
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
  const { options } = choiceOptions(fr.verbs[0], 'fr-en', fr, { bands: [] });
  assert.equal(options.length, CHOICE_COUNT);
});

// ---------------------------------------------------------------- 1v1: the roll picks the options

test('a seeded random source repeats: same seed, same numbers; another seed, other numbers; all within [0, 1)', () => {
  const take = seed => { const r = seededRandom(seed); return Array.from({ length: 20 }, () => r()); };
  assert.deepEqual(take(42), take(42));
  assert.notDeepEqual(take(42), take(43));
  assert.ok(take(7).every(n => n >= 0 && n < 1));
});

const MATCH = { mode: 'choice', dir: 'fr-en', bands: [100, 300] };
const ROLLS = [0, 1, 5, 99, 12345, 999999999];

for (const [code, language] of Object.entries({ fr, it, es })) {
  for (const dir of ['fr-en', 'en-fr']) {
    test(`${code} ${dir}: the same rank and roll give both players the same options in the same order`, () => {
      for (const rank of [1, 2, 13, 250, 700, 1000]) {
        for (const roll of ROLLS) {
          const one = cardFromDeal(rank, roll, language, 0, { ...MATCH, dir });
          const two = cardFromDeal(rank, roll, language, 0, { ...MATCH, dir });
          assert.equal(one.format, 'choice');
          assert.deepEqual(one.options, two.options);
          assert.equal(one.answerIndex, two.answerIndex);
          assert.equal(one.options.length, CHOICE_COUNT);
          assert.equal(one.options[one.answerIndex], dir === 'fr-en' ? one.v.english : one.v.verb);
        }
      }
    });
  }
}

test('different rolls give different options for the same verb, and the right one lands in every place', () => {
  const seen = new Set();
  const places = new Set();
  for (let roll = 0; roll < 200; roll++) {
    const card = cardFromDeal(5, roll, fr, 0, MATCH);
    seen.add(card.options.join('|'));
    places.add(card.answerIndex);
  }
  assert.ok(seen.size > 20, 'the roll chooses the wrong options');
  assert.deepEqual([...places].sort(), [0, 1, 2, 3]);
});

test('a multiple choice match with no roll falls back to a typed meaning card, and the options keep the usual rules', () => {
  const none = cardFromDeal(1, null, fr, 0, MATCH);
  assert.equal(none.format, undefined);
  assert.deepEqual([none.mode, none.dir], ['meaning', 'fr-en']);
  for (const roll of ROLLS) {
    const card = cardFromDeal(6, roll, fr, 0, MATCH);
    assert.equal(new Set(card.options).size, CHOICE_COUNT);
  }
});

test('multiple choice is one of the 1v1 kinds of question, and says what is being played', () => {
  assert.deepEqual(VERSUS.MODES.map(m => m.mode), ['meaning', 'conj', 'both', 'choice']);
  assert.equal(modeOf({ mode: 'choice' }).playing, 'multiple choice verbs');
});
