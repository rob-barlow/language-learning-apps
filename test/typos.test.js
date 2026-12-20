// Small spelling slips on meaning cards (decision 0010): "beleive" counts for "believe", but never in conjugation, never
// for short words, and never when what was typed is a real answer to some other card.

import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPO_MIN_LENGTH, feedbackFor, grade, isCorrect } from '../src/lib/grade.js';
import { meanings, withinOneEdit } from '../src/lib/text.js';
import fr from '../src/languages/fr/index.js';
import it from '../src/languages/it/index.js';
import es from '../src/languages/es/index.js';

const verb = (language, name) => language.verbs.find(v => v.verb === name);
const meaning = (language, name, dir) => ({ v: verb(language, name), mode: 'meaning', dir });

test('one edit apart: a letter added, left out, changed, or two neighbours swapped', () => {
  for (const [a, b] of [
    ['believe', 'believe'], ['believe', 'beleive'], ['believe', 'belive'], ['believe', 'believee'], ['believe', 'beliave'],
    ['believe', 'xbelieve'], ['believe', 'believex'], ['believe', 'elieve'], ['believe', 'believ'], ['ab', 'ba'], ['a', ''],
  ]) {
    assert.ok(withinOneEdit(a, b), `${a} / ${b}`);
    assert.ok(withinOneEdit(b, a), `${b} / ${a}`);
  }
  for (const [a, b] of [
    ['believe', 'beleave'], ['believe', 'blive'], ['believe', 'beliefs'], ['believe', 'bel'], ['abc', 'cba'], ['abcd', 'badc'],
    ['believe', 'believing'], ['ab', 'xy'], ['a', 'abc'],
  ]) {
    assert.ok(!withinOneEdit(a, b), `${a} / ${b}`);
    assert.ok(!withinOneEdit(b, a), `${b} / ${a}`);
  }
});

test('a small slip counts, in either direction, with or without "to", and accents are no extra edit', () => {
  const croire = meaning(fr, 'croire', 'fr-en'); // to believe, to think
  for (const typed of ['beleive', 'belive', 'believee', 'to beleive', ' Belive ', 'thnik', 'to thnik']) {
    assert.equal(grade(typed, croire, fr), 'typo', typed);
  }
  assert.equal(grade('believe', croire, fr), 'ok'); // exactly right is still ok, not typo
  assert.equal(grade('beleave', croire, fr), 'bad'); // two edits
  const manger = meaning(fr, 'manger', 'en-fr');
  assert.equal(grade('mangre', manger, fr), 'typo'); // swapped letters
  assert.equal(grade('mangr', manger, fr), 'typo'); // a letter left out
  assert.equal(grade('manger', manger, fr), 'ok');
  const ecrire = meaning(fr, 'écrire', 'en-fr');
  assert.equal(grade('ecrie', ecrire, fr), 'typo'); // missing accent and a missing letter: still one edit
  assert.equal(grade('ecrire', ecrire, fr), 'near'); // the accent alone is as before
  assert.equal(grade('', croire, fr), null); // nothing typed is still nothing
});

test('a short answer never gets a slip: one edit in a short word is another word', () => {
  assert.equal(TYPO_MIN_LENGTH, 5);
  const go = { v: { verb: 'aller', english: 'to go' }, mode: 'meaning', dir: 'fr-en' };
  for (const typed of ['goo', 'g', 'do', 'ho', 'og', 'to gp']) assert.equal(grade(typed, go, fr), 'bad', typed);
  const make = { v: { verb: 'faire', english: 'to make, to do' }, mode: 'meaning', dir: 'fr-en' };
  for (const typed of ['mak', 'maek', 'makee', 'dp']) assert.equal(grade(typed, make, fr), 'bad', typed); // 4 and 2 letters
  const five = { v: { verb: 'aimer', english: 'to love' }, mode: 'meaning', dir: 'fr-en' };
  assert.equal(grade('loev', five, fr), 'bad'); // "love" has 4 letters
  const six = { v: { verb: 'lancer', english: 'to throw' }, mode: 'meaning', dir: 'fr-en' };
  assert.equal(grade('thorw', six, fr), 'typo'); // "throw" has 5
});

test('conjugation is never forgiven: one letter is the answer', () => {
  const card = { v: verb(fr, 'manger'), mode: 'conj', dir: 'fr-en', tense: 'present', person: 0, expected: 'je mange' };
  for (const typed of ['je manges', 'manges', 'je mang', 'je mnage', 'je mangee', 'je mangé']) {
    assert.ok(['bad', 'near'].includes(grade(typed, card, fr)), typed);
    assert.notEqual(grade(typed, card, fr), 'typo', typed);
  }
  assert.equal(grade('manges', card, fr), 'bad');
});

test('a typed answer that is a real answer to some other verb is wrong, not a typo', () => {
  // Over every pair of real answers one edit apart (and at least 5 letters long): typing one for the other's card is 'bad'.
  for (const [code, language] of Object.entries({ fr, it, es })) {
    const strip = language.strip;
    const pairs = [];
    for (const dir of ['fr-en', 'en-fr']) {
      // (answer, the verb it belongs to), in the direction's own terms
      const answers = language.verbs.flatMap(v => (dir === 'fr-en' ? meanings(v.english) : [v.verb.toLowerCase()]).map(a => [strip(a), a, v]));
      const long = answers.filter(([s]) => s.length >= TYPO_MIN_LENGTH);
      const byLength = new Map();
      for (const entry of long) byLength.set(entry[0].length, [...(byLength.get(entry[0].length) ?? []), entry]);
      for (const [a, , x] of long) {
        for (const length of [a.length - 1, a.length, a.length + 1]) {
          for (const [b, original, y] of byLength.get(length) ?? []) {
            if (x !== y && a !== b && withinOneEdit(a, b)) pairs.push({ dir, x, typed: original });
          }
        }
      }
    }
    assert.ok(pairs.length > 10, `${code}: the data has near-miss pairs to test with (${pairs.length})`);
    for (const { dir, x, typed } of pairs) {
      const result = grade(typed, { v: x, mode: 'meaning', dir }, language);
      assert.notEqual(result, 'typo', `${code} ${dir}: "${typed}" is a real answer to another verb, but was forgiven as a typo for ${x.verb}`);
    }
  }
});

test('a typo counts as correct, with its own feedback', () => {
  assert.equal(isCorrect('typo'), true);
  assert.equal(isCorrect('bad'), false);
  assert.deepEqual(feedbackFor('typo'), { label: 'Nearly — check the spelling', tone: 'near', tip: null });
});

test('every verb: dropping a middle letter of a long answer is a typo, in all three languages, unless it is another real word', () => {
  for (const [code, language] of Object.entries({ fr, it, es })) {
    let forgiven = 0;
    for (const v of language.verbs) {
      const card = { v, mode: 'meaning', dir: 'en-fr' };
      const word = v.verb.toLowerCase();
      if (word.length < TYPO_MIN_LENGTH + 1 || /[\s'-]/.test(word)) continue;
      const slip = word.slice(0, 3) + word.slice(4);
      const result = grade(slip, card, language);
      assert.ok(['typo', 'bad', 'near', 'ok'].includes(result));
      if (result === 'typo') forgiven++;
    }
    assert.ok(forgiven > 100, `${code}: most long verbs forgive a dropped letter (${forgiven})`);
  }
});
