// The Verbs deck: the verb data of one language, seen through the shape the shared code asks of any deck (see
// docs/specs/vocab-decks.md, "Deck shape"). Each accessor names a helper from lib/text.js that the app already used, so
// the rest of the code can stop reading verb fields directly. `conjugate` is the one thing only verbs have.
//
// The verb's own fields stay as they are in verbs.js (generated data; the API keys history by the infinitive).

import { answerMeanings, verbForms, verbLabel } from '../lib/text.js';

export function verbsDeck(language) {
  return {
    id: 'verbs',
    items: language.verbs,
    // the ranks are offered in bands cut at these (see bandsOf in lib/draw.js); the last is the highest rank
    tiers: language.tiers,
    // what the player is asked to call an item, for wording that counts them ("12 verbs done")
    names: { one: 'verb', many: 'verbs' },
    answerHint: 'Type the infinitive', // under a card that asks for the language's side
    // the infinitive: the key of the answer history and of the extra answers. A reflexive-only verb shows "se souvenir"
    // but is keyed "souvenir", which is why the key and the prompt are separate.
    keyOf: verb => verb.verb,
    promptOf: verbLabel,
    formsOf: verbForms,
    meaningsOf: answerMeanings,
    englishOf: verb => verb.english,

    // The conjugation part of a card for `verb`: { tense, person, expected }, or null if it has no forms at all.
    //   tenses  the tense keys the player picked (none, or none this language has: all of them)
    //   pick    pick(n) gives a whole number from 0 to n-1: Math.random in practice, or numbers taken from a 1v1 match's
    //           roll, so that both players are dealt the same form
    // Only forms the verb really has are asked about: some verbs have gaps (empty strings) for forms that do not exist.
    // A verb with none of the picked tenses (a defective verb, say) falls back to any tense it has.
    conjugate(verb, { tenses: picked, pick }) {
      const has = key => verb.conjugations[key]?.some(Boolean);
      const keys = language.tenses.map(t => t.key);
      let choices = keys.filter(key => (picked?.length ? picked.includes(key) : true) && has(key));
      if (!choices.length) choices = keys.filter(has);
      if (!choices.length) return null;
      const tense = choices[pick(choices.length)];
      const forms = verb.conjugations[tense];
      const persons = forms.map((form, i) => (form ? i : -1)).filter(i => i >= 0);
      const person = persons[pick(persons.length)];
      return { tense, person, expected: forms[person] };
    },
  };
}
