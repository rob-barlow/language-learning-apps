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
    { key: 'presente', label: 'presente' },
    // simple past: "hablé"
    { key: 'preterito', label: 'pretérito indefinido (preterite)' },
    { key: 'imperfecto', label: 'imperfecto' },
    // present perfect: "he hablado". (Not the preterite above.)
    { key: 'perfecto', label: 'pretérito perfecto (present perfect)' },
    { key: 'futuro', label: 'futuro simple' },
  ],
  // Longer pronouns first ("ellas" before "ella", "ustedes" before "usted"): the first match wins.
  pronouns: /^(yo|tú|él|ellas|ella|ustedes|usted|nosotros|nosotras|vosotros|vosotras|ellos)\s*/,
  // "ñ" is a letter, not an accented "n": soñar and sonar are different verbs.
  strip: s => stripAccents(s, 'ñ'),
  participle: { label: 'participio', auxiliary: false }, // always conjugated with "haber"

  extraAnswers, // reviewed extra accepted answers, written by the review script (never shown to players)

  tiers: [100, 300, 500, 1000],
  credit: 'Verbs ranked by frequency in the Tatoeba corpus. Example sentences: Tatoeba.org contributors, CC BY 2.0 FR (the first 100 verbs are hand-written). Conjugations generated with verbecc.',

  verbs,
};
