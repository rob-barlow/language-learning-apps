// French. See ../README.md for what each field means.

import { stripAccents } from '../../lib/text.js';
import meta from './meta.js';
import extraAnswers from './extra-answers.js';
import verbs from './verbs.js';

export default {
  ...meta, // code, name, title, tagline
  storageKey: 'frverbs.v1', // the original key: existing users' progress lives here

  persons: ['je', 'tu', 'il/elle', 'nous', 'vous', 'ils/elles'],
  tenses: [
    { key: 'present', label: 'présent' },
    { key: 'imparfait', label: 'imparfait' },
    { key: 'passe_compose', label: 'passé composé' },
    { key: 'futur_simple', label: 'futur simple' },
  ],
  // Longer pronouns first: the pattern takes the first that matches, so "il" before "ils" would leave a stray "s".
  pronouns: /^(je|j'|tu|ils|elles|il|elle|on|nous|vous)\s*/,
  strip: s => stripAccents(s),
  participle: { label: 'participe passé', auxiliary: true },

  extraAnswers, // reviewed extra accepted answers, written by the review script (never shown to players)

  tiers: [100, 300, 500, 1000],
  credit: 'Frequency ranks: Lexique 3.83 (CC BY-SA).',

  // The data file predates the multi-language layout and calls the example sentence `example_fr`.
  verbs: verbs.map(({ example_fr, ...rest }) => ({ ...rest, example: example_fr })),
};
