// Bringing this browser's progress (points, answer history) into an account on first sign-in.
//
// Principle: this browser's progress is only offered to the account if it's plausibly that person's: the browser's copy
// must be anonymous, or already belong to the same account. (Otherwise one person's progress could be pushed into
// another person's account on a shared computer.)

// `owner` is whose account this browser's progress was last synced with (a user id), or null if it's just anonymous.
// `sub` is the user who just signed in.
export const mayOffer = (owner, sub) => owner == null || owner === sub;

// The question asked once, on sign-in, when this browser holds progress the account doesn't have.
// `points` is the points earned here while signed out (may be 0).
// `history` is { verbs, claims }: how many verbs have answer history here, and how many were marked "already known".
// (Optional: a caller without any leaves them out.)
// -> what the question dialog shows: { title, message, items, note } (see components/ConfirmDialog.jsx).
export function importQuestion(points, maxPoints, { verbs = 0, claims = 0 } = {}) {
  const items = [];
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
