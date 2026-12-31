// French. See ../README.md for what each field means.

import { stripAccents } from '../../lib/text.js';
import meta from './meta.js';
import extraAnswers from './extra-answers.js';
import phrases from './phrases.js';
import verbs from './verbs.js';

export default {
  ...meta, // code, name, title, tagline
  storageKey: 'frverbs.v1', // the original key: existing users' progress lives here

  persons: ['je', 'tu', 'il/elle', 'nous', 'vous', 'ils/elles'],
  tenses: [
    // `about`: a short note shown under the tense's conjugation table, with an example from the first model verb
    { key: 'present', label: 'présent', about: 'What is happening now or is generally true; also habits and the near future. je parle = I speak, I am speaking.' },
    { key: 'imparfait', label: 'imparfait', about: 'Ongoing or repeated in the past, and how things used to be. je parlais = I was speaking, I used to speak.' },
    { key: 'passe_compose', label: 'passé composé', about: "A finished action in the past: the everyday past tense. It is avoir (or être, for some verbs of movement and the reflexive ones) plus the past participle. j'ai parlé = I spoke, I have spoken." },
    { key: 'futur_simple', label: 'futur simple', about: 'What will happen. It is the infinitive plus the endings of avoir. je parlerai = I will speak.' },
  ],
  // Longer pronouns first: the pattern takes the first that matches, so "il" before "ils" would leave a stray "s".
  pronouns: /^(je|j'|tu|ils|elles|il|elle|on|nous|vous)\s*/,
  strip: s => stripAccents(s),
  participle: { label: 'participe passé', auxiliary: true },
  // The regular verb types for the "Conjugation tables": the infinitive ending, and a verb that follows the pattern.
  regularVerbs: [
    { ending: 'er', model: 'parler' },
    { ending: 'ir', model: 'finir' },
    { ending: 're', model: 'vendre' },
  ],

  extraAnswers, // reviewed extra accepted answers, written by the review script (never shown to players)

  tiers: [100, 300, 500, 1000],
  credit: 'Frequency ranks: Lexique 3.83 (CC BY-SA).',

  phrases, // the Phrases deck (src/decks/phrases.js)

  // The data file predates the multi-language layout and calls the example sentence `example_fr`.
  verbs: verbs.map(({ example_fr, ...rest }) => ({ ...rest, example: example_fr })),
};
