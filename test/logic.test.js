// Run with: npm test   (Node's built-in test runner, no extra dependencies)

import test from 'node:test';
import assert from 'node:assert/strict';
import { norm, stripAccents, meanings, dropPronoun } from '../src/lib/text.js';
import fr from '../src/languages/fr/index.js';
import es from '../src/languages/es/index.js';
import { grade, expectedText, feedbackFor, isCorrect } from '../src/lib/grade.js';
import { inPool, drawFromDeck, bandsOf, bandsFromTier } from '../src/lib/deck.js';
import { makeCard, describeCard } from '../src/lib/card.js';

const ETRE = {
  rank: 1, verb: 'être', english: 'to be, to exist (somewhere)',
  conjugations: {
    present: ['je suis', 'tu es', 'il est', 'nous sommes', 'vous êtes', 'ils sont'],
    imparfait: ['j’étais', 'tu étais', '', '', '', ''],
    passe_compose: ['', '', '', '', '', ''],
    futur_simple: ['je serai', '', '', '', '', ''],
  },
};
const meaningCard = (dir = 'fr-en') => makeCard(ETRE, { mode: 'meaning', dir }, 1, fr);

test('text helpers', () => {
  assert.equal(stripAccents('été à la fête'), 'ete a la fete');
  assert.equal(stripAccents('soñar ñandú', 'ñ'), 'soñar ñandu'); // ñ is a letter, not an accent, in Spanish
  assert.equal(norm('  J’ÉTAIS   là '), "j'étais là");
  assert.deepEqual(meanings('to be, to exist (somewhere); to stay'), ['be', 'exist', 'stay']);
  // commas inside brackets are part of a note, not separate meanings
  assert.deepEqual(meanings('to strip, to rob, to go through (votes, mail)'), ['strip', 'rob', 'go through']);
  assert.deepEqual(meanings("to flee (s'enfuir: to run away, to escape)"), ['flee']);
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
  assert.deepEqual(feedbackFor('ok'), { label: 'Correct!', tone: 'ok' });
  assert.deepEqual(feedbackFor('skip'), { label: 'The answer is', tone: 'bad' });
  assert.equal(expectedText(meaningCard('fr-en')), ETRE.english);
  assert.equal(expectedText(meaningCard('en-fr')), 'être');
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

test('inPool: ticked bands, pile filter, and "not mastered"', () => {
  const at = rank => ({ rank, verb: 'x' });
  const second = { bands: [300], pile: 'all' }; // 101-300 only
  assert.equal(inPool(at(100), second, {}, TIERS), false);
  assert.equal(inPool(at(101), second, {}, TIERS), true);
  assert.equal(inPool(at(300), second, {}, TIERS), true);
  assert.equal(inPool(at(301), second, {}, TIERS), false);
  // separate bands with a gap between them
  const gap = { bands: [100, 500], pile: 'all' };
  assert.equal(inPool(at(200), gap, {}, TIERS), false);
  assert.equal(inPool(at(400), gap, {}, TIERS), true);
  assert.equal(inPool(at(150), { bands: [100], pile: 'dont' }, { x: 'dont' }, TIERS), true); // a pile ignores the bands
  assert.equal(inPool(at(150), { bands: [300], pile: 'notmastered' }, { x: 'always' }, TIERS), false);
  assert.equal(inPool(at(150), { bands: [300], pile: 'notmastered' }, { x: 'dont' }, TIERS), true);
});

test('drawFromDeck: one pass visits each verb once, then refills', () => {
  const verbs = [1, 2, 3, 4].map(n => ({ rank: n, verb: 'v' + n }));
  const settings = { bands: [100], pile: 'all' };
  const deck = [];
  const first = [1, 2, 3, 4].map(() => drawFromDeck(deck, verbs, settings, {}, null, TIERS).verb);
  assert.deepEqual([...first].sort(), ['v1', 'v2', 'v3', 'v4']);
  assert.ok(drawFromDeck(deck, verbs, settings, {}, 'v1', TIERS)); // refilled
});

test('drawFromDeck: skips verbs that left the selection, and handles an empty selection', () => {
  const verbs = [{ rank: 1, verb: 'a' }, { rank: 2, verb: 'b' }];
  const deck = [verbs[0], verbs[1]];
  const mastered = { a: 'always' };
  const picked = drawFromDeck(deck, verbs, { bands: [100], pile: 'notmastered' }, mastered, null, TIERS);
  assert.equal(picked.verb, 'b');
  assert.equal(drawFromDeck([], verbs, { bands: [100], pile: 'dont' }, {}, null, TIERS), undefined);
});

test('cards: conjugation cards only ask about forms that exist', () => {
  for (let i = 0; i < 200; i++) {
    const card = makeCard(ETRE, { mode: 'conj', dir: 'fr-en' }, i, fr);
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
