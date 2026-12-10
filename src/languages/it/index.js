// Italian. See ../README.md for what each field means.
// The verb data is generated: see tools/verb-data/.

import { stripAccents } from '../../lib/text.js';
import meta from './meta.js';
import extraAnswers from './extra-answers.js';
import verbs from './verbs.js';

export default {
  ...meta, // code, name, title, tagline
  storageKey: 'itverbs.v1',

  persons: ['io', 'tu', 'lui/lei', 'noi', 'voi', 'loro'],
  tenses: [
    // `about`: a short note shown under the tense's conjugation table, with an example from the first model verb
    { key: 'presente', label: 'presente', about: 'What is happening now or is generally true; also habits and often the near future. io parlo = I speak, I am speaking.' },
    { key: 'imperfetto', label: 'imperfetto', about: 'Ongoing or repeated in the past, and how things used to be. io parlavo = I was speaking, I used to speak.' },
    { key: 'passato_prossimo', label: 'passato prossimo', about: 'A finished action in the past: the everyday past tense. It is avere (or essere, for movement and the reflexive verbs; then the participle agrees with the subject) plus the past participle. io ho parlato = I spoke, I have spoken.' },
    { key: 'futuro_semplice', label: 'futuro semplice', about: 'What will happen; also a guess about now (sarà a casa = he is probably at home). io parlerò = I will speak.' },
  ],
  pronouns: /^(io|tu|lui|lei|noi|voi|loro)\s*/,
  strip: s => stripAccents(s),
  participle: { label: 'participio passato', auxiliary: true },
  // The regular verb types for the "Conjugation tables". -ire has two patterns, told apart by `note`.
  regularVerbs: [
    { ending: 'are', model: 'parlare' },
    { ending: 'ere', model: 'credere' },
    { ending: 'ire', model: 'dormire', note: 'like dormire' },
    { ending: 'ire', model: 'finire', note: 'with -isc-' },
  ],

  extraAnswers, // reviewed extra accepted answers, written by the review script (never shown to players)

  tiers: [100, 300, 500, 1000],
  credit: 'Verbs ranked by frequency in the Tatoeba corpus. Example sentences: Tatoeba.org contributors, CC BY 2.0 FR (the first 100 verbs are hand-written). Conjugations generated with verbecc.',

  verbs,
};
