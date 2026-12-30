# 0011: How well a player knows a verb, and how practice is guided

Status: accepted. Supersedes [0005](0005-mastery-algorithm-parked.md). Partly changed by [0019](0019-secure-level-and-cold-answers.md) (a Secure level, cold answers, Mastered, due gaps and where a review starts). Scope: meaning questions only. Conjugation gets its
own decision later. Every language follows the same rules, Hindi included; a rule only counts the question types a
language actually has.

## 1. What "knowing a verb" means

**Rule.** Each verb has a level: New, Seen, Learning, Familiar, Known or Mastered. It is derived from the answer history,
never stored. There are three evidence tiers: multiple choice (either direction), typed language→English, and typed
English→language. A "day" is a UTC day, the same as points and weeks, and a day gives at most one success.

| Level | Rule |
|---|---|
| New | never answered |
| Seen | answered, never correct |
| Learning | correct at least once, on any tier |
| Familiar | choice-correct on 2 separate days, or typed-correct once |
| Known | typed-correct on 2 separate days, at least one English→language |
| Mastered | Known, then typed-correct again after a gap of 21+ days |

- **A miss.** A typed miss (or "I don't know") lowers Known to Familiar and Mastered to Known. Other levels do not fall.
  - A word falls at most one level a day.
  - A day with a typed miss earns no success credit: a success later that day (typed or multiple choice) is practice and
    cannot make the verb climb, and the verb comes round again on another day. The digest still carries both flags; the
    level function treats right + wrong as a miss day.
  - One typed success on a later day restores the lost step. Mastered also needs its 21-day gap.
  - A wrong multiple-choice answer is logged but never lowers a level.
  - "Count as correct" cancels the miss but earns no success.
- **Decay is display-only and capped at one step.** Known unseen for 30 days counts as Familiar until answered again.
  Mastered unseen for 90 days counts as Known. A correct answer or a typed miss resets the unseen clock (and the due
  clock); a wrong multiple-choice answer does not. The player sees "needs a quick check". The frontier (decision 3) uses
  these decayed levels.
- **Score.** New 0, Seen 10, Learning 30, Familiar 60, Known 100, Mastered 100 (changed in K14: a path of Known verbs reads
  100%, and Mastered adds nothing to the bar; it was Known 85). A decayed verb scores one level lower. A
  block's percentage is the average of its ten verbs.
- **The ladder is a guide, not a gate.** The order multiple choice → typed language→English → typed English→language
  shapes what is asked (decision 5). It never forces a path or blocks a level.
- **"Due" is a separate, replaceable function.** It starts with fixed gaps (decision 5). If scheduling feels crude later,
  it can be replaced by an FSRS-style stability and recall estimate without changing what the player sees, because the
  log is append-only.

**Why.** The testing effect says typed recall is stronger evidence than recognition. The spacing effect says a success on
a separate day counts for far more than repeats in one sitting. A multiple-choice-only verb can reach Familiar but not
Known, because multiple choice has a 25% guess rate. Every rule fits in one sentence: "Known means you typed it from
English on two different days."

**Rejected.**
- A Leitner box per verb ignores answer strength.
- FSRS cannot be explained in a sentence and needs tuning data we lack.
- Forcing the ladder as a sequence.
- A lenient Known (either direction) or strict Known (both directions).
- Any miss lowering a level, wiping a tier, or never lowering.
- Stepping down every N days.
- Needing two days to regain a lost step.
- A player-local day: see the backlog notes.

## 2. Where knowledge is computed and stored

**Rule.** The browser computes levels with one pure function, from a compact digest the API serves.
- **The digest** has one entry per verb, tier and UTC day: right or wrong. The server groups in SQL, applies corrections
  (below), excludes `source = 'import'` rows, and caps the response. There is no timezone parameter.
- **Signed-out players** keep the same digest in the browser, capped at about the last 20 days per verb per tier, and get
  the same levels and roadmap.
- **First sign-in:** the browser's history is uploaded once per language into a separate `history_import` table:
  (user, lang, verb, tier, day, right or wrong), no points, a `409` if already done, size-capped. The digest query
  combines this table with the real answers. It is offered in the existing first-sign-in dialog, and the existing guard
  stays: history from a browser that last belonged to a different account is never offered.
- The same rules apply to every language.
- **"Count as correct":** the app already sends `correction: true` on its second answer, but the API drops the flag, so
  the log can't tell it from a retry. K4 adds `answers.correction INTEGER NOT NULL DEFAULT 0` and stores it. The digest
  treats a correction row as "void this card's latest miss that day, and earn no success". Rows from before the
  migration are not backfilled.
- K4 should also check for a composite index on (user, lang, verb).

**Why.** One implementation serves signed-in and signed-out players, and a rule change needs no migration. The answers log
stays purely real answers, so no fake rows go into the source of truth and no existing table needs a rebuild. A stored
`knowledge` table (a derived cache like `scores`) is preferable later and can be added without changing the display.

**Rejected.**
- Computing in the API duplicates the rules in two repos.
- A stored table now.
- Making levels a reason to sign in.
- A local summary instead of history, which can't be merged or run the day rules.
- An `answer_voids` table (replaced by the one column).
- A new `source` value on `answers` (needs a rebuild of that table).
- Discarding local history at sign-in.

## 3. Blocks, window and progression

**Rule.**
- **Blocks:** always 10 ranks, with fixed boundaries (1-10, 11-20, ...), the same on every site.
- **Frontier:** the first block where fewer than 8 of its 10 verbs are Familiar or better, using decayed levels.
- **Window:** the frontier, the block before, the next two, a collapsed "blocks 1-3 done · 6 ahead" line, and "show all".
  (K14: nothing stands in for the blocks before the window; one line under the blocks reads "Blocks 1-1000 · N%" (the
  whole path) with "View all" instead of "show all", which lists dropdown groups of 100 ranks, 1-100, 101-200, ..., each with an overall percentage. The window stays the default.)
  The frontier block opens to show its ten verbs.
- **Progression** is recommended, never locked. Every block is tappable.

**Why.**
- The tier cuts (100/300/500/1000) are multiples of 10, and Hindi's 100 verbs make exactly 10 blocks.
- Blocks match the Custom range and a ten-verb sitting.
- Familiar, not Known, moves the frontier, because Known needs two separate days and would hold a player on one block for
  a week. Known comes through reviews.
- Decayed levels keep the frontier consistent with the bars. A returning player may see it move back, and Practise next
  leads them through the reviews.

**Rejected.**
- Smaller early blocks.
- A player-chosen size.
- A locked path.
- A dimmed "soft lock" (folded into the new-verb cap).
- A frontier on stored levels, or one that only moves forward.

## 4. "I already know this", and the old piles

**Rule.**
- **Claim.** It sets a verb to Known on that date, never Mastered. It is stored in a new small claims table and decays
  like any Known verb.
  - After a claim, normal rules apply: a typed miss drops it to Familiar, and a typed success on a later day restores Known.
  - Undo deletes the claim, so the level falls back to what the answers show. (K14: the app no longer offers Undo; the
    API and `useKnowledge` still can.)
  - The button is hidden on verbs already Known or Mastered.
  - Claims never affect points, the scoreboard or 1v1.
- **Claimed marker. Dropped in K14.** The owner chose to show a claimed verb simply as Known: no hollow cell, no "claimed"
  label, no "M of them claimed" in K12. Claims count in the bars at the full Known score. (First draft: a hollow marker
  until the first typed-correct answer after the claim.)
- **Block claim.** A per-block "I already know all of these" asks for confirmation first.
- **Piles.** The three manual piles are dropped, with **no conversion**. Old pile data is ignored, and the `piles` table
  is not reused for claims. Signed-in players still keep their levels, because those come from the answers log.
  Signed-out players' local piles are ignored.
- **No "show me more" flag.**
- **"Reset all progress" is removed for now** (the button and the delete-all-piles endpoint). A future reset would need a
  per-language `reset_at` that the level function ignores everything before, since the log is append-only.

**Why.** Self-assessment is weak evidence, so a claim is a dated starting point that real answers can correct. It honours
what the player said, keeps the block figures right, and costs nothing to undo. Conversion is not worth building for the
few existing users.

**Rejected.**
- A claim that sets Familiar only.
- A claim that hides the verb.
- Claims shown identical to earned Known, or as a separate segment.
- Converting piles.
- A manual "show me more".

## 5. "Practise next", and quiz and 1v1 modes

**Rule.**
- **What a sitting contains.** Strict priority: due verbs first (oldest first), then the weakest verbs of the frontier
  block (lowest score), then new verbs in rank order. A sitting is about 15 verbs with at most 5 new. A wrong answer is
  requeued a few cards later, as today. The due gaps are in "Starting numbers".
- **Fallback.** The due cap and the new cap are constants. If returning players hit review piles, switch to a sitting of
  at most 10 due, 5 new, then the weakest; only the constants change.
- **Guided mode.** "Practise next" chooses format and direction by the ladder and says so on screen. A **Guided** toggle
  (on for Practise next, off for manual ranges, remembered) lets any selection use it.
  - A New or Seen verb starts at multiple choice language→English and climbs choice English→language, typed
    language→English, then typed English→language within the sitting.
  - A Learning verb starts at multiple choice English→language, a Familiar verb at typed language→English, and Known and
    Mastered at typed English→language. (Changed from the first draft, which started Learning at typed and Familiar at the top.)
  - A wrong answer drops a rung and returns a few cards later.
  - Only one success per tier per day counts, so climbing all rungs in one sitting makes a verb Familiar at most.
- **Quiz (manual range or a tapped block):** as today. Every verb in the range comes once per pass, shuffled, using the
  player's Settings. The default no longer hides known verbs, and an optional "hide Known" toggle replaces the pile
  filter. Every answer counts as evidence.
- **1v1:** unchanged. It uses shared cards and band pools, does not feed knowledge, and never shows levels to the
  opponent.

**Why.** Priority order is simple to explain. The caps stop a first sitting introducing ten verbs at once. Within-sitting
climbing serves "learning several new words at once", while the level rules prevent the same-sitting illusion.

**Rejected.**
- A capped due mix (kept as the documented fallback).
- An editable preview.
- Guided mode that obeys Settings.
- 1v1 feeding knowledge.

## 6. Player-made lists

**Rule.** Later, with their own spec (K10). To stay list-ready, practise takes a *set of verbs* (a block is one such set),
and levels are stored per verb, never per block or list.

**Why.** The roadmap, claims and levels do not need lists, and lists are a large ticket with few users to learn from.
They pull against "learn in order of importance", so the spec must decide that list practice does not move the frontier.

**Rejected.** A single built-in "My list" now (it recreates the dropped flag) and full lists now.

## Starting numbers

One small constants file, with a test pinning the relationships (a due gap must be less than its decay threshold). Review
after about a month of real use.

| Number | Starting value |
|---|---|
| Known shows as Familiar after | 30 days unseen |
| Mastered shows as Known after | 90 days unseen |
| Due gaps | Seen/Learning 1 day, Familiar 2, Known 21, Mastered 60 |
| Frontier | fewer than 8 of 10 at Familiar or better |
| Sitting | about 15 verbs, at most 5 new |

What to look at:
- **Review accuracy:** the share of due reviews answered correctly should sit near 85-90%. Higher means gaps are too
  short, lower means too long.
- **Days to clear a block:** the median should be between about two days and two weeks.
- **Sittings with zero new verbs:** a high share is the signal to switch to the capped fallback in decision 5.
- **The size of a returning player's due pile.**

## Open questions

- The tuning numbers above, after a month of use.
- Conjugation's own decision, deferred. Hindi should get conjugation too, so nothing here may assume Hindi stays
  meaning-only.
- K4 details: the digest cap, the wording of the first-sign-in dialog, and whether the composite index is needed.

## Backlog notes

- "Check me" per block: type all ten, and correct ones become real typed successes.
- Prototype the ten-cell block bar (one cell per verb, coloured by level) as a candidate for K6.
- Player-local day (low priority): the browser buckets by local day with `Intl`, using the API's capped raw rows (the
  latest 20 per verb per tier). It would fix the case where players far from UTC see a "new day" mid-morning. It would
  replace the UTC-day digest.
- Stored `knowledge` table as a later cache.
- FSRS-style swap for the "due" function.
- A future "Reset", with `reset_at`.
- Player lists, with their own spec.
