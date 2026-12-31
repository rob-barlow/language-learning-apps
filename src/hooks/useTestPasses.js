// Which stage of the vocab test (lib/vocabTest.js) has been passed for each range. Kept in this browser only, for each
// language and deck: { "31-40": 2 } means stages 1 and 2 of that block are passed. (Milestones, K16, may move it to the
// account.) Ranks mean different things in each deck, so each deck has its own; Verbs keep the key they always had.

import { useMemo, useState } from 'react';
import language from '@language';
import { DEFAULT_DECK } from '../decks/index.js';
import { withPass } from '../lib/vocabTest.js';

const keyOf = deckId => `${language.storageKey}.testpasses${deckId === DEFAULT_DECK ? '' : `.${deckId}`}`;

function load(deckId) {
  try {
    const saved = JSON.parse(localStorage.getItem(keyOf(deckId)));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {}; // unavailable or junk: start fresh
  }
}

// -> { passes (of `deck`), pass(range, stage) }
export function useTestPasses(deck) {
  const loaded = useMemo(() => load(deck.id), [deck.id]);
  const [changed, setChanged] = useState({}); // deck id -> its passes, once one was passed in this visit
  const passes = changed[deck.id] ?? loaded;
  function pass(range, stage) {
    const next = withPass(passes, range, stage);
    setChanged(all => ({ ...all, [deck.id]: next }));
    try { localStorage.setItem(keyOf(deck.id), JSON.stringify(next)); } catch { /* full or blocked: kept for this visit only */ }
  }
  return { passes, pass };
}
