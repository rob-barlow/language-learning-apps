// Run with: npm test   (Node's built-in test runner, no extra dependencies)

import test from 'node:test';
import assert from 'node:assert/strict';
import { norm, stripAccents, meanings, answerMeanings, verbLabel, verbForms, dropPronoun } from '../src/lib/text.js';
import fr from '../src/languages/fr/index.js';
import es from '../src/languages/es/index.js';
import { grade, expectedText, feedbackFor, isCorrect } from '../src/lib/grade.js';
import { inPool, drawFromDeck, bandsOf, bandsFromTier, customRange, rangeProblem } from '../src/lib/draw.js';
import { makeCard, describeCard } from '../src/lib/card.js';
import { decksOf } from '../src/decks/index.js';

const ETRE = {
  rank: 1, verb: 'être', english: 'to be, to exist (somewhere)',
  conjugations: {
    present: ['je suis', 'tu es', 'il est', 'nous sommes', 'vous êtes', 'ils sont'],
    imparfait: ['j’étais', 'tu étais', '', '', '', ''],
    passe_compose: ['', '', '', '', '', ''],
    futur_simple: ['je serai', '', '', '', '', ''],
  },
};
const meaningCard = (dir = 'fr-en') => makeCard(ETRE, { mode: 'meaning', dir }, 1, decksOf(fr).verbs);

test('text helpers', () => {
  assert.equal(stripAccents('été à la fête'), 'ete a la fete');
  assert.equal(stripAccents('soñar ñandú', 'ñ'), 'soñar ñandu'); // ñ is a letter, not an accent, in Spanish
  assert.equal(norm('  J’ÉTAIS   là '), "j'étais là");
  assert.deepEqual(meanings('to be, to exist (somewhere); to stay'), ['be', 'exist', 'stay']);
  // commas inside brackets are part of a note, not separate meanings
  assert.deepEqual(meanings('to strip, to rob, to go through (votes, mail)'), ['strip', 'rob', 'go through']);
  assert.deepEqual(meanings("to flee (s'enfuir: to run away, to escape)"), ['flee']);
  // a reflexive label before a colon is not an answer, only what follows it
  assert.deepEqual(meanings("to sit (someone) down; s'asseoir: to sit down"), ['sit down']);
  assert.deepEqual(meanings('se souvenir: to remember'), ['remember']);
  assert.deepEqual(meanings('to call back, to remind; se rappeler: to remember'), ['call back', 'remind', 'remember']);
  assert.equal(dropPronoun("j'étais", fr.pronouns), 'étais');
  assert.equal(dropPronoun('nous sommes', fr.pronouns), 'sommes');
  // a pronoun that starts with a shorter one ("ils" with "il", "ellas" with "ella") comes off whole
  assert.equal(dropPronoun('ils parlent', fr.pronouns), 'parlent');
  assert.equal(dropPronoun('elles parlent', fr.pronouns), 'parlent');
  assert.equal(dropPronoun('ellas hablan', es.pronouns), 'hablan');
  assert.equal(dropPronoun('ustedes hablan', es.pronouns), 'hablan');
});

test('grading: French → English', () => {
  const card = meaningCard('fr-en');
  assert.equal(grade('to be', card, fr), 'ok');
  assert.equal(grade('exist', card, fr), 'ok'); // any listed meaning, "to" optional, brackets ignored
  assert.equal(grade('banana', card, fr), 'bad');
  assert.equal(grade('   ', card, fr), null); // nothing typed
});

test('grading: English → French allows missing accents as "near"', () => {
  const card = meaningCard('en-fr');
  assert.equal(grade('être', card, fr), 'ok');
  assert.equal(grade('etre', card, fr), 'near');
  assert.equal(grade('avoir', card, fr), 'bad');
});

test('grading: conjugation makes the pronoun optional', () => {
  const card = { ...meaningCard(), mode: 'conj', expected: 'nous sommes' };
  assert.equal(grade('nous sommes', card, fr), 'ok');
  assert.equal(grade('sommes', card, fr), 'ok');
  const accented = { ...card, expected: 'vous êtes' };
  assert.equal(grade('vous etes', accented, fr), 'near');
  assert.equal(grade('vous serez', accented, fr), 'bad');
});

test('feedback labels; "skip" is shown in the "bad" colour', () => {
  assert.deepEqual(feedbackFor('ok'), { label: 'Correct!', tone: 'ok', tip: null });
  assert.deepEqual(feedbackFor('skip'), { label: 'The answer is', tone: 'bad', tip: null });
  assert.deepEqual(feedbackFor('bad'), { label: 'Not quite', tone: 'bad', tip: null });
  assert.equal(expectedText(meaningCard('fr-en'), fr), ETRE.english);
  assert.equal(expectedText(meaningCard('en-fr'), fr), 'être');
});

test('a missing accent is shown as correct, in green, with a reminder about accents', () => {
  assert.equal(grade('etre', meaningCard('en-fr'), fr), 'near');
  assert.deepEqual(feedbackFor('near'), { label: 'Correct!', tone: 'ok', tip: 'Remember the accents' });
});

test('isCorrect: near misses count, wrong answers and "I don\'t know" do not', () => {
  assert.equal(isCorrect('ok'), true);
  assert.equal(isCorrect('near'), true);
  assert.equal(isCorrect('bad'), false);
  assert.equal(isCorrect('skip'), false);
});

const TIERS = [100, 300, 500, 1000];

test('bandsOf: cuts the ranks at the tiers', () => {
  assert.deepEqual(bandsOf(TIERS), [{ from: 1, to: 100 }, { from: 101, to: 300 }, { from: 301, to: 500 }, { from: 501, to: 1000 }]);
});

test('bandsFromTier: an old "top N" setting becomes every band up to N', () => {
  assert.deepEqual(bandsFromTier('300', TIERS), [100, 300]);
  assert.deepEqual(bandsFromTier('1000', TIERS), TIERS);
});

test('customRange: whole numbers, smallest first, within the language', () => {
  assert.deepEqual(customRange(1, 17, 1000), { from: 1, to: 17 });
  assert.deepEqual(customRange('12', '12', 1000), { from: 12, to: 12 }); // text from the boxes; one verb is a range too
  for (const [a, b] of [[0, 5], [5, 4], [1, 1001], ['', 5], [1, ''], [1.5, 4], ['x', 4], [-3, 4]]) {
    assert.equal(customRange(a, b, 1000), null, `${a}-${b}`);
  }
});

test('rangeProblem: says what is wrong, in the order a player would fix it', () => {
  assert.equal(rangeProblem(1, 17, 1000), null);
  assert.match(rangeProblem('', 5, 1000), /both boxes/);
  assert.match(rangeProblem(2.5, 5, 1000), /whole numbers/);
  assert.match(rangeProblem(0, 5, 1000), /whole numbers/);
  assert.match(rangeProblem(120, 100, 1000), /first number can't be bigger than the second/);
  assert.match(rangeProblem(1, 1001, 1000), /last rank is 1000/);
});

test('inPool: a custom range joins the ticked bands', () => {
  const at = rank => ({ rank, verb: 'x' });
  const none = () => false;
  const exact = { bands: [], custom: { from: 12, to: 17 } }; // only 12-17
  assert.deepEqual([11, 12, 17, 18].map(rank => inPool(at(rank), exact, none, TIERS)), [false, true, true, false]);
  const both = { bands: [500], custom: { from: 1, to: 10 } }; // 1-10 and 301-500
  assert.deepEqual([10, 11, 300, 301, 500, 501].map(rank => inPool(at(rank), both, none, TIERS)), [true, false, false, true, true, false]);
  assert.equal(inPool(at(5), { bands: [100], custom: null }, none, TIERS), true); // no custom: as before
  assert.equal(inPool(at(5), { bands: [100] }, none, TIERS), true); // an older saved setting has no custom at all
});

test('inPool: ticked bands, and "hide Known"', () => {
  const at = rank => ({ rank, verb: 'x' });
  const none = () => false;
  const second = { bands: [300] }; // 101-300 only
  assert.equal(inPool(at(100), second, none, TIERS), false);
  assert.equal(inPool(at(101), second, none, TIERS), true);
  assert.equal(inPool(at(300), second, none, TIERS), true);
  assert.equal(inPool(at(301), second, none, TIERS), false);
  // separate bands with a gap between them
  const gap = { bands: [100, 500] };
  assert.equal(inPool(at(200), gap, none, TIERS), false);
  assert.equal(inPool(at(400), gap, none, TIERS), true);
  // Known verbs are left out only when asked, and only from the selection they are in anyway
  const known = verb => verb.verb === 'x';
  assert.equal(inPool(at(150), { bands: [300] }, known, TIERS), true);
  assert.equal(inPool(at(150), { bands: [300], hideKnown: true }, known, TIERS), false);
  assert.equal(inPool(at(150), { bands: [300], hideKnown: true }, none, TIERS), true);
  assert.equal(inPool(at(150), { bands: [100], hideKnown: true }, none, TIERS), false);
});

test('drawFromDeck: one pass visits each verb once, then refills', () => {
  const verbs = [1, 2, 3, 4].map(n => ({ rank: n, verb: 'v' + n }));
  const settings = { bands: [100] };
  const queue = [];
  const deck = decksOf({ verbs, tiers: TIERS }).verbs;
  const first = [1, 2, 3, 4].map(() => drawFromDeck(queue, deck, settings, () => false, null).verb);
  assert.deepEqual([...first].sort(), ['v1', 'v2', 'v3', 'v4']);
  assert.ok(drawFromDeck(queue, deck, settings, () => false, 'v1')); // refilled
});

test('drawFromDeck: skips verbs that left the selection, and handles an empty selection', () => {
  const verbs = [{ rank: 1, verb: 'a' }, { rank: 2, verb: 'b' }];
  const queue = [verbs[0], verbs[1]];
  const deck = decksOf({ verbs, tiers: TIERS }).verbs;
  const picked = drawFromDeck(queue, deck, { bands: [100], hideKnown: true }, verb => verb.verb === 'a', null);
  assert.equal(picked.verb, 'b');
  assert.equal(drawFromDeck([], deck, { bands: [] }, () => false, null), undefined);
});

test('cards: conjugation cards only ask about forms that exist', () => {
  for (let i = 0; i < 200; i++) {
    const card = makeCard(ETRE, { mode: 'conj', dir: 'fr-en' }, i, decksOf(fr).verbs);
    assert.ok(card.expected, 'expected form must not be empty');
    assert.notEqual(card.tense, 'passe_compose'); // that tense is entirely empty
  }
});

test('describeCard', () => {
  assert.deepEqual(describeCard(meaningCard('fr-en'), fr), { tag: 'French → English', prompt: 'être', sub: '#1' });
  assert.deepEqual(describeCard(meaningCard('en-fr'), fr), {
    tag: 'English → French', prompt: ETRE.english, sub: 'Type the infinitive · #1',
  });
  const conj = { ...meaningCard(), mode: 'conj', tense: 'present', person: 3 };
  assert.deepEqual(describeCard(conj, fr), {
    tag: 'Conjugate · présent', prompt: 'être', sub: ETRE.english + ' — nous',
  });
});

test('a verb with a label is shown and typed with it; the reflexive note is shown after, never as the question', () => {
  const v = { verb: 'souvenir', label: 'se souvenir', english: 'to remember' };
  assert.equal(verbLabel(v), 'se souvenir');
  assert.deepEqual(verbForms(v), ['se souvenir', 'souvenir']);
  assert.equal(verbLabel({ verb: 'aller' }), 'aller');
  // the meaning in `also` counts as an answer; a bare form with no meaning adds nothing
  const lever = { verb: 'lever', english: 'to raise, to lift', also: 'se lever: to get up' };
  assert.deepEqual(answerMeanings(lever), ['raise', 'lift', 'get up']);
  assert.deepEqual(answerMeanings({ verb: 'écrouler', english: 'to collapse', also: "s'écrouler" }), ['collapse']);
});

test('fr: no meaning shown as a question contains a French reflexive form', () => {
  for (const v of fr.verbs) assert.ok(!/\bse \p{L}|\bs'\p{L}/u.test(v.english), `${v.verb}: ${v.english}`);
});

test("fr: a verb with a label is reflexive: every form has its reflexive pronoun, and the auxiliary is être", () => {
  const labelled = fr.verbs.filter(v => v.label);
  assert.ok(labelled.length >= 19);
  const pronouns = ['me', 'te', 'se', 'nous', 'vous', 'se'];
  for (const v of labelled) {
    assert.equal(v.auxiliary, 'être', v.verb);
    for (const [tense, forms] of Object.entries(v.conjugations)) {
      forms.forEach((form, i) => {
        const p = pronouns[i];
        const after = form.replace(/^\S+\s+/, '');
        assert.ok(after.startsWith(p + ' ') || after.startsWith(p[0] + "'"), `${v.verb} ${tense}: ${form}`);
      });
    }
  }
});

test('inPool: a subtype keeps only the items of that subtype', () => {
  const idiom = { rank: 5, sub: 'idiom' };
  const adverb = { rank: 6, sub: 'adverbial' };
  const none = () => false;
  assert.deepEqual([idiom, adverb].map(item => inPool(item, { bands: [100], sub: 'idiom' }, none, TIERS)), [true, false]);
  assert.deepEqual([idiom, adverb].map(item => inPool(item, { bands: [100], sub: null }, none, TIERS)), [true, true], 'no subtype: all');
  assert.equal(inPool({ rank: 5 }, { bands: [100] }, none, TIERS), true, 'an older setting has no subtype at all');
});
