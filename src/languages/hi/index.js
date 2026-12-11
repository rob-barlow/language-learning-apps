// Hindi. See ../README.md for what each field means, and docs/specs/hindi.md for how Hindi differs.
// The verb data is generated from a hand-written list: see tools/verb-data/ (build_hi.py).
//
// Differences from the other languages:
//  - meaning questions only (no conjugation yet), so `tenses` and `persons` are empty and the conjugation parts of the
//    interface (the Conjugation mode, the tables, the tense tick-boxes) are left out;
//  - every verb has a `roman` field, its romanisation: it is shown beside the Devanagari, and typing it counts too.

import { stripAccents } from '../../lib/text.js';
import meta from './meta.js';
import verbs from './verbs.js';

// Spelling variants a learner should not be marked down for, like accents in the other languages: the dot under a
// letter (क़ for क), and the chandrabindu against the anusvara (ँ against ं). The romanised form loses its long-vowel
// and dot marks the same way: karnā -> karna, paṛhnā -> parhna.
const NUKTA = /़/g;
const strip = s => stripAccents(s).replace(NUKTA, '').replace(/ँ/g, 'ं');

export default {
  ...meta, // code, name, title, tagline
  storageKey: 'hiverbs.v1',

  persons: [],
  tenses: [],
  pronouns: /(?!)/, // never matches: there are no conjugation questions to take a pronoun off
  strip,
  participle: { label: '', auxiliary: false },
  regularVerbs: [],

  extraAnswers: {},

  tiers: [100],
  credit: 'Hindi verbs, meanings and example sentences hand-written for this app; not yet checked by a native speaker. Romanisation generated with indic-transliteration and corrected by hand.',

  verbs,
};
