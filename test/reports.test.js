// What a report says about a card, and that it lines up with the extra-answers keys.

import test from 'node:test';
import assert from 'node:assert/strict';
import { reportBody, makeCard } from '../src/lib/card.js';
import { extraKey } from '../src/lib/grade.js';
import fr from '../src/languages/fr/index.js';
import { decksOf } from '../src/decks/index.js';

const aller = fr.verbs.find(v => v.verb === 'aller');

test('a meaning report carries the direction and nothing about tense or person', () => {
  const card = { id: 1, v: aller, mode: 'meaning', dir: 'fr-en' };
  assert.deepEqual(reportBody(card, 'travel', fr), { deck: 'verbs', item: 'aller', mode: 'meaning', dir: 'fr-en', typed: 'travel' });
});

test('a conjugation report carries the tense and person, but no direction', () => {
  const card = { id: 2, v: aller, mode: 'conj', dir: 'fr-en', tense: 'present', person: 3, expected: 'nous allons' };
  assert.deepEqual(reportBody(card, 'nous irons', fr), { deck: 'verbs', item: 'aller', mode: 'conj', tense: 'present', person: 3, typed: 'nous irons' });
});

test('a report names the same card as the extra-answers key', () => {
  const settings = { mode: 'conj', dir: 'fr-en', tenses: null };
  for (const settingsFor of [{ mode: 'meaning', dir: 'fr-en' }, { mode: 'meaning', dir: 'en-fr' }, settings]) {
    const card = makeCard(aller, settingsFor, 1, decksOf(fr).verbs);
    const body = reportBody(card, 'x', fr);
    const rebuilt = body.mode === 'conj'
      ? `${body.item}|conj|${body.tense}|${body.person}`
      : `${body.item}|meaning|${body.dir}`;
    assert.equal(rebuilt, extraKey(card, fr));
  }
});
