// Which word deck (Verbs, Phrases...) the player is working in, remembered in this browser. A language with one deck never
// shows a choice; a saved choice that is no longer offered (a deck removed, or another language's key) is ignored.

import { useState } from 'react';
import language from '@language';
import { DEFAULT_DECK, decksOf } from '../decks/index.js';

const KEY = `${language.storageKey}.deck`;
const decks = decksOf(language);

function load() {
  try {
    const saved = localStorage.getItem(KEY);
    if (Object.hasOwn(decks, saved)) return saved;
  } catch {
    // unavailable: the default
  }
  return DEFAULT_DECK;
}

// -> { deck, decks (all of them, to choose from), choose(id) }
export function useDeck() {
  const [id, setId] = useState(load);
  function choose(next) {
    setId(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // not being able to save the choice is not fatal
    }
  }
  return { deck: decks[id], decks: Object.values(decks), choose };
}
