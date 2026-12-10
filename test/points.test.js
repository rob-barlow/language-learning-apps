import test from 'node:test';
import assert from 'node:assert/strict';
import { POINTS, pointsFor, MAX_IMPORTED_POINTS, MAX_IMPORT_REQUEST_POINTS } from '../src/lib/points.js';

// These must match languages-api/src/config.js (decision 0001): the server's numbers are the ones that count.
test('point values are 100 / 150 / 100, and 50 for multiple choice', () => {
  assert.deepEqual(POINTS, { meaning: { 'fr-en': 100, 'en-fr': 150 }, conj: 100, choice: 50 });
});

test('a correct answer earns points by question type', () => {
  assert.equal(pointsFor({ mode: 'meaning', dir: 'fr-en' }, true), 100);
  assert.equal(pointsFor({ mode: 'meaning', dir: 'en-fr' }, true), 150);
  assert.equal(pointsFor({ mode: 'conj', tense: 'presente' }, true), 100);
});

test('a meaning question picked from options earns 50 whichever way it goes, and only when right', () => {
  assert.equal(pointsFor({ mode: 'meaning', dir: 'fr-en', format: 'choice' }, true), 50);
  assert.equal(pointsFor({ mode: 'meaning', dir: 'en-fr', format: 'choice' }, true), 50);
  assert.equal(pointsFor({ mode: 'meaning', dir: 'en-fr', format: 'choice' }, false), 0);
  assert.equal(pointsFor({ mode: 'meaning', dir: 'en-fr' }, true), 150); // a typed card has no format
});

test('wrong answers earn nothing', () => {
  assert.equal(pointsFor({ mode: 'meaning', dir: 'en-fr' }, false), 0);
  assert.equal(pointsFor({ mode: 'conj', tense: 'presente' }, false), 0);
});

test('import cap matches the server: 150,000 added, 5,000,000 looked at', () => {
  assert.equal(MAX_IMPORTED_POINTS, 150000);
  assert.equal(MAX_IMPORT_REQUEST_POINTS, 5000000);
});
