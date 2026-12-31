// The Phrases deck: a language's set phrases (prepositional, conjunctive, verbal, adverbial, idiom, connector) seen
// through the shape every deck has (docs/specs/vocab-decks.md). The data is src/languages/<code>/phrases.js, hand-written.
// Meaning questions only: a phrase has no conjugation, so there is no `conjugate`. A verbal phrase links to its verb in the
// data (`verb`), but is still tested on its meaning alone.

import { meanings } from '../lib/text.js';

// The subtypes a phrase can have (`sub` in the data) and how the practice filter names them.
export const PHRASE_SUBTYPES = [
  { id: 'prepositional', label: 'Prepositions' },
  { id: 'conjunctive', label: 'Conjunctions' },
  { id: 'verbal', label: 'Verb phrases' },
  { id: 'adverbial', label: 'Adverbs' },
  { id: 'connector', label: 'Connectors' },
  { id: 'idiom', label: 'Idioms' },
];

// Bands of a hundred ranks, the last one ending at the highest rank: 104 phrases are 1-100 and 101-104.
function tiersOf(items) {
  const top = Math.max(...items.map(p => p.rank));
  const tiers = [];
  for (let to = 100; to < top; to += 100) tiers.push(to);
  return [...tiers, top];
}

export function phrasesDeck(language) {
  return {
    id: 'phrases',
    items: language.phrases,
    tiers: tiersOf(language.phrases),
    names: { one: 'phrase', many: 'phrases' },
    answerHint: 'Type the phrase',
    subtypes: PHRASE_SUBTYPES,
    // the phrase itself: it is also the key of the answer history and of the extra answers (letters, spaces, hyphens)
    keyOf: phrase => phrase.text,
    promptOf: phrase => phrase.text,
    formsOf: phrase => [phrase.text],
    meaningsOf: phrase => meanings(phrase.en),
    englishOf: phrase => phrase.en,
  };
}
