// The word decks a language offers, built once per language: Verbs always, and each other deck when the language has its
// data (`language.phrases`...). Nouns and Adjectives are added here too (docs/specs/vocab-decks.md).

import { phrasesDeck } from './phrases.js';
import { verbsDeck } from './verbs.js';

const built = new WeakMap(); // language -> its decks, so every caller gets the same objects

export function decksOf(language) {
  if (!built.has(language)) built.set(language, { verbs: verbsDeck(language), ...(language.phrases && { phrases: phrasesDeck(language) }) });
  return built.get(language);
}

// What a deck calls its items, for wording: "Verbs", "1 verb", "12 verbs".
export const titleOf = deck => deck.names.many[0].toUpperCase() + deck.names.many.slice(1);
export const countOf = (deck, n) => `${n} ${n === 1 ? deck.names.one : deck.names.many}`;

// A card with no `deck` is a Verbs card: every card made before there were other decks, and the saved answer history,
// are verbs, so this is the one place that says so.
export const DEFAULT_DECK = 'verbs';

// The id of the deck a card belongs to (`card.deck`), and the deck itself.
export const deckIdOf = card => card.deck ?? DEFAULT_DECK;
export const deckOf = (card, language) => decksOf(language)[deckIdOf(card)];

// The key of a card's item in its deck: what the answer history, the extra answers and the API call it ("aller").
export const keyOfCard = (card, language) => deckOf(card, language).keyOf(card.v);
