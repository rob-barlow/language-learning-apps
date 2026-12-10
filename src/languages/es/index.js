// Spanish. See ../README.md for what each field means.
// The verb data is generated: see tools/verb-data/.

import { stripAccents } from '../../lib/text.js';
import meta from './meta.js';
import extraAnswers from './extra-answers.js';
import verbs from './verbs.js';

export default {
  ...meta, // code, name, title, tagline
  storageKey: 'esverbs.v1',

  persons: ['yo', 'tú', 'él/ella', 'nosotros', 'vosotros', 'ellos/ellas'],
  tenses: [
    // `about`: a short note shown under the tense's conjugation table, with an example from the first model verb
    { key: 'presente', label: 'presente', about: 'What is happening now or is generally true; also habits and the near future. yo hablo = I speak, I am speaking.' },
    // simple past: "hablé"
    { key: 'preterito', label: 'pretérito indefinido (preterite)', about: 'A finished action in the past, at a definite time or as one event in a story. yo hablé = I spoke.' },
    { key: 'imperfecto', label: 'imperfecto', about: 'Ongoing or repeated in the past, and how things used to be. yo hablaba = I was speaking, I used to speak.' },
    // present perfect: "he hablado". (Not the preterite above.)
    { key: 'perfecto', label: 'pretérito perfecto (present perfect)', about: 'A past action that still matters now, or in a period that is not over (today, this year). It is haber plus the participle. yo he hablado = I have spoken.' },
    { key: 'futuro', label: 'futuro simple', about: 'What will happen. It is the infinitive plus the endings of haber. yo hablaré = I will speak.' },
  ],
  // Longer pronouns first ("ellas" before "ella", "ustedes" before "usted"): the first match wins.
  pronouns: /^(yo|tú|él|ellas|ella|ustedes|usted|nosotros|nosotras|vosotros|vosotras|ellos)\s*/,
  // "ñ" is a letter, not an accented "n": soñar and sonar are different verbs.
  strip: s => stripAccents(s, 'ñ'),
  participle: { label: 'participio', auxiliary: false }, // always conjugated with "haber"
  // The regular verb types for the "Conjugation tables": the infinitive ending, and a verb that follows the pattern.
  regularVerbs: [
    { ending: 'ar', model: 'hablar' },
    { ending: 'er', model: 'comer' },
    { ending: 'ir', model: 'vivir' },
  ],

  extraAnswers, // reviewed extra accepted answers, written by the review script (never shown to players)

  tiers: [100, 300, 500, 1000],
  credit: 'Verbs ranked by frequency in the Tatoeba corpus. Example sentences: Tatoeba.org contributors, CC BY 2.0 FR (the first 100 verbs are hand-written). Conjugations generated with verbecc.',

  verbs,
};
