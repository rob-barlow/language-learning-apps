// How many points an answer is worth (decision 0001 in docs/decisions).
//
// This copy is only used to keep a running total while signed out. When signed in, the API decides the points
// (languages-api/src/config.js, which wins) and the total shown is the one it returns.
// A test pins these numbers so the two copies can't quietly drift apart.

export const POINTS = {
  meaning: { 'fr-en': 100, 'en-fr': 150 }, // translating *into* the language is harder, so it pays more
  conj: 100,
  choice: 50, // a meaning question answered by picking an option, either way round: easier than typing, so half (decision 0009)
};

// A signed-out player's points can be brought into their account once. The server accepts at most this many
// (one day's maximum; they can't be verified, so decision 0004 caps them). Keep in step with languages-api/src/config.js.
export const MAX_IMPORTED_POINTS = 150000;
export const MAX_IMPORT_REQUEST_POINTS = 5000000; // the most the server will even look at; we never send more

// Points for answering `card` (see lib/card.js). Wrong answers, "I don't know" and skips earn nothing.
export function pointsFor(card, correct) {
  if (!correct) return 0;
  if (card.format === 'choice') return POINTS.choice;
  return card.mode === 'meaning' ? POINTS.meaning[card.dir] : POINTS.conj;
}
