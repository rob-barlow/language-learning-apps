// Rules for combining this browser's piles with the piles saved in the user's account.
//
// Principles:
//   - Once signed in, the account (server) is the source of truth; the browser keeps a copy.
//   - If the same verb is in different piles, the server's wins.
//   - Piles sorted on this browser can be offered to the account, but only if they're plausibly
//     that person's: the browser's copy must be anonymous, or already belong to the same account.
//     (Otherwise one person's progress could be pushed into another person's account on a shared computer.)

// `local` and `server` are { verb: pile } objects. `owner` is whose account `local` was last synced
// with (a user id), or null if it's just anonymous progress. `sub` is the user who just signed in.
// -> { extra, mayOffer }
//      extra:    verbs on this browser that the account doesn't have yet, which could be added
//      mayOffer: whether anything from this browser (piles or points) may be offered to this account
export function planSync({ local, server, owner, sub }) {
  const mayOffer = owner == null || owner === sub;
  const extra = {};
  if (mayOffer) {
    for (const [verb, pile] of Object.entries(local)) {
      if (!(verb in server)) extra[verb] = pile;
    }
  }
  return { extra, mayOffer };
}

// The question asked once, on sign-in, when this browser holds progress the account doesn't have.
// `count` is the number of verbs sorted here, `points` the points earned here while signed out (either may be 0).
// `history` is { verbs, claims }: how many verbs have answer history here, and how many were marked "already known".
// (Optional: a caller without any leaves them out.)
// -> what the question dialog shows: { title, message, items, note } (see components/ConfirmDialog.jsx).
export function importQuestion(count, points, maxPoints, { verbs = 0, claims = 0 } = {}) {
  const items = [];
  if (count > 0) items.push(`${count} verb${count === 1 ? '' : 's'} you sorted`);
  if (points > 0) {
    const cap = points > maxPoints ? ` (at most ${maxPoints.toLocaleString('en-GB')} can be added)` : '';
    items.push(`${points.toLocaleString('en-GB')} points${cap}`);
  }
  if (verbs > 0) items.push(`your answers for ${verbs} verb${verbs === 1 ? '' : 's'}`);
  if (claims > 0) items.push(`${claims} verb${claims === 1 ? '' : 's'} you marked as already known`);
  return {
    title: "Add this device's progress to your account?",
    message: "You have progress here that isn't in your account yet:",
    items,
    note: "If you discard it, your account's progress is used instead.",
  };
}

// The account's piles plus any extras that were added to it. Server wins on conflicts.
export const mergePiles = (server, extra) => ({ ...extra, ...server });

export function samePiles(a, b) {
  const ak = Object.keys(a);
  return ak.length === Object.keys(b).length && ak.every(verb => a[verb] === b[verb]);
}
