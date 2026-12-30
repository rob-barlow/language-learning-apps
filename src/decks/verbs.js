// The Verbs deck: the verb data of one language, seen through the shape the shared code asks of any deck (see
// docs/specs/vocab-decks.md, "Deck shape"). Nothing here is new logic: each accessor names a helper from lib/text.js that
// the app already used, so the rest of the code can stop reading verb fields directly.
//
// The verb's own fields stay as they are in verbs.js (generated data; the API keys history by the infinitive).

import { answerMeanings, verbForms, verbLabel } from '../lib/text.js';

export function verbsDeck(language) {
  return {
    id: 'verbs',
    items: language.verbs,
    // the infinitive: the key of the answer history and of the extra answers. A reflexive-only verb shows "se souvenir"
    // but is keyed "souvenir", which is why the key and the prompt are separate.
    keyOf: verb => verb.verb,
    promptOf: verbLabel,
    formsOf: verbForms,
    meaningsOf: answerMeanings,
    englishOf: verb => verb.english,
  };
}
