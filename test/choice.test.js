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
import { decksOf } from '../src/decks/index.js';

const settings = (extra = {}) => ({ ...DEFAULT_SETTINGS, format: 'choice', ...extra });

test('multiple choice is off by default, and a typed card has no options', () => {
  assert.equal(DEFAULT_SETTINGS.format, 'typed');
  const card = makeCard(fr.verbs[0], DEFAULT_SETTINGS, 1, decksOf(fr).verbs);
  assert.equal(card.format, undefined);
  assert.equal(card.options, undefined);
});

test('multiple choice applies to meaning questions only', () => {
  const conj = makeCard(fr.verbs[0], settings({ mode: 'conj' }), 1, decksOf(fr).verbs);
  assert.equal(conj.mode, 'conj');
  assert.equal(conj.format, undefined);
});

for (const [code, language] of Object.entries({ fr, it, es })) {
  for (const dir of ['fr-en', 'en-fr']) {
    test(`${code} ${dir}: every verb gets four different options, one right, none sharing its meaning`, () => {
      for (const verb of language.verbs) {
        const card = makeCard(verb, settings({ dir, bands: [100] }), 1, decksOf(language).verbs);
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
    const { options, answerIndex } = choiceOptions(verb, 'fr-en', decksOf(fr).verbs, settings({ bands: [100] }));
    places.add(answerIndex);
    for (const option of options) {
      const v = fr.verbs.find(x => x.english === option);
      assert.ok(v.rank <= 100, `${option} is rank ${v.rank}`);
    }
  }
  assert.deepEqual([...places].sort(), [0, 1, 2, 3]); // shuffled, not always first
});

test('a tiny selection still gets four options by looking further', () => {
  const { options } = choiceOptions(fr.verbs[0], 'fr-en', decksOf(fr).verbs, { bands: [] });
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

// A sitting's multiple choice cards draw the wrong options from the sitting's own verbs, and vary between askings.
const wrongOf = (verb, dir, extra, random) => {
  const { options, answerIndex } = choiceOptions(verb, dir, decksOf(fr).verbs, settings({ bands: [100] }), random, extra);
  return options.filter((_, i) => i !== answerIndex);
};
const textOf = (v, dir) => (dir === 'fr-en' ? v.english : v.verb);

test('with a session, the wrong options are verbs of that session', () => {
  const session = fr.verbs.slice(200, 208); // far from the first hundred, so a draw from the ranks would show
  const verb = session[0];
  const allowed = new Set(session.slice(1).map(v => textOf(v, 'fr-en')));
  for (let i = 0; i < 100; i++) {
    const wrong = wrongOf(verb, 'fr-en', { session }, Math.random);
    assert.equal(wrong.length, CHOICE_COUNT - 1);
    for (const w of wrong) assert.ok(allowed.has(w), `${w} is not a verb of the session`);
  }
});

test('the wrong options change between askings, and a verb is not offered with the same set twice in a row when it can be avoided', () => {
  const session = fr.verbs.slice(10, 20);
  const verb = session[0];
  const sets = new Set();
  let avoid;
  for (let i = 0; i < 30; i++) {
    const wrong = wrongOf(verb, 'fr-en', { session, avoid }, Math.random);
    if (avoid) assert.ok(wrong.some(w => !avoid.includes(w)), 'the same three options came round again');
    sets.add([...wrong].sort().join('|'));
    avoid = wrong;
  }
  assert.ok(sets.size > 3, `only ${sets.size} different sets over 30 askings`);
});

test('avoid prefers the verbs not shown last time, but still fills the card when the session is small', () => {
  const session = fr.verbs.slice(30, 36); // the verb and five others
  const verb = session[0];
  const last = session.slice(1, 4).map(v => v.english); // the options last time
  for (let i = 0; i < 50; i++) {
    const wrong = wrongOf(verb, 'fr-en', { session, avoid: last }, Math.random);
    // the two session verbs not shown last time are always in
    for (const v of session.slice(4)) assert.ok(wrong.includes(v.english), `${v.english} (not shown last time) was left out`);
  }
  const small = fr.verbs.slice(30, 32); // only one other verb: it is used, the rest come from the ranks
  const wrong = wrongOf(small[0], 'fr-en', { session: small }, Math.random);
  assert.equal(new Set(wrong).size, CHOICE_COUNT - 1);
  assert.ok(wrong.includes(small[1].english));
});

test('a session verb that shares a meaning with the answer is never offered', () => {
  const session = fr.verbs.slice(40, 50);
  const verb = session[0];
  const twin = { ...fr.verbs[60], verb: 'twin', english: verb.english }; // same meaning, other verb
  for (let i = 0; i < 100; i++) {
    const wrong = wrongOf(verb, 'fr-en', { session: [...session, twin] }, Math.random);
    assert.ok(!wrong.includes(verb.english));
  }
});

test('the session can be given as a function, worked out only for a multiple choice card', () => {
  let calls = 0;
  const session = () => { calls++; return fr.verbs.slice(70, 80); };
  const typed = makeCard(fr.verbs[70], settings({ format: 'typed' }), 1, decksOf(fr).verbs, { session });
  assert.equal(calls, 0);
  assert.equal(typed.format, undefined);
  const card = makeCard(fr.verbs[70], settings({}), 1, decksOf(fr).verbs, { session });
  assert.equal(calls, 1);
  assert.equal(card.format, 'choice');
});

test('without a session the options are drawn as before (a 1v1 race, which deals them by seed)', () => {
  const a = choiceOptions(fr.verbs[5], 'fr-en', decksOf(fr).verbs, settings({ bands: [100] }), seededRandom(42));
  const b = choiceOptions(fr.verbs[5], 'fr-en', decksOf(fr).verbs, settings({ bands: [100] }), seededRandom(42));
  assert.deepEqual(a, b);
});
