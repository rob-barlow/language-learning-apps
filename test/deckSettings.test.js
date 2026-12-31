// Practice settings kept per deck (lib/deckSettings.js).

import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultSelection, settingsFor, storeSettings } from '../src/lib/deckSettings.js';
import { DEFAULT_SETTINGS } from '../src/lib/constants.js';

const verbs = { id: 'verbs', tiers: [100, 300, 500, 1000], conjugate() {} };
const phrases = { id: 'phrases', tiers: [100, 104] };

test('a deck starts on its first band, with no range and no subtype', () => {
  assert.deepEqual(defaultSelection(phrases), { bands: [100], custom: null, sub: null });
  assert.deepEqual(defaultSelection({ id: 'short', tiers: [60] }), { bands: [60], custom: null, sub: null });
});

test('Verbs read their selection from the top of a save made before decks; another deck starts on its defaults', () => {
  const saved = { ...DEFAULT_SETTINGS, bands: [100, 300], custom: { from: 1, to: 17 } };
  assert.deepEqual([settingsFor(saved, verbs).bands, settingsFor(saved, verbs).custom, settingsFor(saved, verbs).sub], [[100, 300], { from: 1, to: 17 }, null]);
  const forPhrases = settingsFor(saved, phrases);
  assert.deepEqual([forPhrases.bands, forPhrases.custom, forPhrases.sub], [[100], null, null]);
  assert.equal(forPhrases.dir, saved.dir, 'what is not a selection is shared');
  assert.equal('selections' in forPhrases, false, 'the pages never see the saved layout');
});

test('a change in one deck leaves the other decks alone', () => {
  let saved = { ...DEFAULT_SETTINGS };
  saved = storeSettings(saved, { ...settingsFor(saved, phrases), bands: [104], sub: 'idiom' }, phrases);
  assert.deepEqual(saved.selections, { phrases: { bands: [104], custom: null, sub: 'idiom' } });
  assert.deepEqual(saved.bands, [100], 'Verbs are as they were');
  saved = storeSettings(saved, { ...settingsFor(saved, verbs), bands: [100, 300] }, verbs);
  assert.deepEqual(saved.bands, [100, 300]);
  assert.deepEqual(settingsFor(saved, phrases).sub, 'idiom');
});

test('shared settings follow the player between decks; a deck that cannot conjugate is shown in meaning mode but keeps the real mode', () => {
  let saved = { ...DEFAULT_SETTINGS, mode: 'conj', dir: 'en-fr' };
  assert.equal(settingsFor(saved, verbs).mode, 'conj');
  const flat = settingsFor(saved, phrases);
  assert.deepEqual([flat.mode, flat.dir], ['meaning', 'en-fr']);
  saved = storeSettings(saved, { ...flat, dir: 'fr-en' }, phrases);
  assert.deepEqual([saved.mode, saved.dir], ['conj', 'fr-en'], 'conjugation mode is still there for Verbs');
});
