// Choosing which verb to ask next.
//
// The "deck" is a shuffled array of the verbs in the current selection. Every verb appears once
// per pass; a wrong answer is slotted back in a few cards later (see useQuiz). When the deck runs
// out it is rebuilt and reshuffled.
//
// (Not to be confused with a word deck: the Verbs, Phrases... that the app teaches, see src/decks/.)

// The items are offered in bands of rank, cut at the deck's `tiers`: [100, 300, 500, 1000] gives
// 1-100, 101-300, 301-500 and 501-1000. A band is named by its last rank, which is what settings.bands holds.
export function bandsOf(tiers) {
  return tiers.map((to, i) => ({ to, from: i ? tiers[i - 1] + 1 : 1 }));
}

// Settings saved before bands existed held one number, `tier` ("top N"): that is every band up to N.
export function bandsFromTier(tier, tiers) {
  return tiers.filter(n => n <= +tier);
}

// A custom range of ranks, "1-17": two whole numbers, from at least 1, to no smaller than from, and no more than `max`
// (the last rank the language has). -> { from, to }, or null if it is not a usable range.
export function customRange(from, to, max) {
  return rangeProblem(from, to, max) ? null : { from: Number(from), to: Number(to) };
}

// What is wrong with a custom range, in words for the player, or null if it is fine.
export function rangeProblem(from, to, max) {
  const a = Number(from);
  const b = Number(to);
  const whole = n => Number.isInteger(n) && n >= 1;
  if (String(from).trim() === '' || String(to).trim() === '') return 'Fill in both boxes.';
  if (!whole(a) || !whole(b)) return 'Use whole numbers, 1 or more.';
  if (a > b) return 'The first number can\'t be bigger than the second.';
  if (b > max) return `The last rank is ${max}.`;
  return null;
}

// Is this verb's rank inside `range` ({ from, to }, both included)? The one place that says what a range of ranks means:
// blocks, groups, custom selections and tests all use it.
export const inRange = (item, range) => item.rank >= range.from && item.rank <= range.to;

// Does this verb belong in the current selection?
//   settings.bands: the ticked bands (each a last rank). A verb is in if its rank falls in one of them.
//   settings.custom: null, or { from, to }: a range of ranks that is in as well (see customRange). Together they make the selection..
//   settings.sub: null (any), or a subtype: only items of that subtype (`item.sub`, as phrases have) are in
//   settings.hideKnown: leave out the verbs `isKnown(verb)` says are Known or better (it is given the item itself)
export function inPool(item, settings, isKnown, tiers) {
  const { custom, sub } = settings;
  const inBand =
    bandsOf(tiers).some(b => settings.bands.includes(b.to) && inRange(item, b)) ||
    (custom != null && inRange(item, custom));
  return inBand && (!sub || item.sub === sub) && !(settings.hideKnown && isKnown(item));
}

// Fisher-Yates, in place. `random` returns a number in [0, 1): Math.random, or a seeded one so a shuffle can be repeated.
export function shuffle(items, random = Math.random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Takes the next item off `queue` (mutating it), refilling it from the word `deck`'s items when empty.
// Returns undefined if the selection is empty. `lastKey` (a deck key) avoids asking the same item twice in a row.
export function drawFromDeck(queue, deck, settings, isKnown, lastKey) {
  while (queue.length && !inPool(queue[0], settings, isKnown, deck.tiers)) queue.shift(); // became Known meanwhile
  if (!queue.length) {
    queue.push(...shuffle(deck.items.filter(v => inPool(v, settings, isKnown, deck.tiers))));
    if (queue.length > 1 && deck.keyOf(queue[0]) === lastKey) queue.push(queue.shift());
  }
  return queue.shift();
}
