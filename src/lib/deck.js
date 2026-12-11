// Choosing which verb to ask next.
//
// The "deck" is a shuffled array of the verbs in the current selection. Every verb appears once
// per pass; a wrong answer is slotted back in a few cards later (see useQuiz). When the deck runs
// out it is rebuilt and reshuffled.

// The verbs are offered in bands of rank, cut at the language's `tiers`: [100, 300, 500, 1000] gives
// 1-100, 101-300, 301-500 and 501-1000. A band is named by its last rank, which is what settings.bands holds.
export function bandsOf(tiers) {
  return tiers.map((to, i) => ({ to, from: i ? tiers[i - 1] + 1 : 1 }));
}

// Settings saved before bands existed held one number, `tier` ("top N"): that is every band up to N.
export function bandsFromTier(tier, tiers) {
  return tiers.filter(n => n <= +tier);
}

// Does this verb belong in the current selection?
//   settings.bands: the ticked bands (each a last rank). A verb is in if its rank falls in one of them.
//   settings.pile: 'all' | 'notmastered' | a pile name
export function inPool(verb, settings, piles, tiers) {
  if (settings.pile !== 'all' && settings.pile !== 'notmastered') return piles[verb.verb] === settings.pile; // a specific pile ignores the bands
  const inBand = bandsOf(tiers).some(b => settings.bands.includes(b.to) && verb.rank >= b.from && verb.rank <= b.to);
  return inBand && (settings.pile === 'all' || piles[verb.verb] !== 'always');
}

// Fisher-Yates, in place. `random` returns a number in [0, 1): Math.random, or a seeded one so a shuffle can be repeated.
export function shuffle(items, random = Math.random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Takes the next verb off `deck` (mutating it), refilling it when empty.
// Returns undefined if the selection is empty. `lastVerb` avoids asking the same verb twice in a row.
export function drawFromDeck(deck, verbs, settings, piles, lastVerb, tiers) {
  while (deck.length && !inPool(deck[0], settings, piles, tiers)) deck.shift(); // moved out of this pile meanwhile
  if (!deck.length) {
    deck.push(...shuffle(verbs.filter(v => inPool(v, settings, piles, tiers))));
    if (deck.length > 1 && deck[0].verb === lastVerb) deck.push(deck.shift());
  }
  return deck.shift();
}
