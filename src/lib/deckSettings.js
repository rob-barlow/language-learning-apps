// The practice settings, one set per deck where that makes sense. Which ranks, and which subtype, are being practised
// only mean something in one deck (a Verbs range of 1-500 means nothing to a deck of 104 phrases), so each deck keeps its
// own; everything else (mode, direction, answer by, guided, hide known) is the player's choice for the whole app.
//
// Saved shape: the settings as they always were, plus `selections`, the selection of every deck but Verbs:
//   { mode, dir, format, guided, hideKnown, tenses, bands, custom, selections: { phrases: { bands, custom, sub } } }
// Verbs keep their selection at the top (`bands`, `custom`), where every save made before decks has it, so nothing needs
// migrating and a browser still running the older code reads the same save. The pages never see this: they get the flat
// settings of the deck on screen (settingsFor) and hand a flat object back (storeSettings).

import { DEFAULT_DECK } from '../decks/index.js';

// The settings that are about which items of the deck are practised.
const SELECTION_KEYS = ['bands', 'custom', 'sub'];
const pick = (object, keys) => Object.fromEntries(keys.map(key => [key, object[key]]));
const omit = (object, keys) => Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key)));

// What a deck is practised with until the player chooses: its first band, no range, no subtype.
export const defaultSelection = deck => ({ bands: [deck.tiers[0]], custom: null, sub: null });

// The saved settings as the pages use them for `deck`: flat. A deck that does not conjugate is always in meaning mode.
export function settingsFor(stored, deck) {
  const shared = omit(stored, ['selections', ...SELECTION_KEYS]);
  const selection = deck.id === DEFAULT_DECK ? { sub: null, ...pick(stored, SELECTION_KEYS) } : stored.selections?.[deck.id] ?? defaultSelection(deck);
  return { ...shared, ...selection, ...(deck.conjugate ? {} : { mode: 'meaning' }) };
}

// The saved settings after the pages changed `flat` (what settingsFor gave, edited), for `deck`.
export function storeSettings(stored, flat, deck) {
  const selection = pick(flat, SELECTION_KEYS);
  // a deck without conjugation shows meaning mode whatever is saved, so it must not overwrite the player's real choice
  const shared = { ...omit(flat, SELECTION_KEYS), ...(deck.conjugate ? {} : { mode: stored.mode }) };
  if (deck.id === DEFAULT_DECK) return { ...stored, ...shared, ...selection };
  return { ...stored, ...shared, selections: { ...stored.selections, [deck.id]: selection } };
}
