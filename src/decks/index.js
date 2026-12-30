// The word decks a language offers, built once per language. Step 2 of the vocab plan has only Verbs; Phrases, Nouns and
// Adjectives are added here (docs/specs/vocab-decks.md).

import { verbsDeck } from './verbs.js';

const built = new WeakMap(); // language -> its decks, so every caller gets the same objects

export function decksOf(language) {
  if (!built.has(language)) built.set(language, { verbs: verbsDeck(language) });
  return built.get(language);
}

// The deck a card belongs to (`card.deck` is a deck id). A card with no `deck` is a Verbs card: every card made before
// there were other decks, and the answer history, are verbs, so this is the one place that says so.
export const deckOf = (card, language) => decksOf(language)[card.deck ?? 'verbs'];

// The key of a card's item in its deck: what the answer history, the extra answers and the API call it ("aller").
export const keyOfCard = (card, language) => deckOf(card, language).keyOf(card.v);
