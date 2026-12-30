# Knowledge tracking and guided learning

Status: designed (decision [0011](../decisions/0011-knowledge-levels-and-guided-practice.md) settles the rules), nothing built.
Update: decision [0019](../decisions/0019-secure-level-and-cold-answers.md) added a Secure level (seven levels) and changed Mastered and the due gaps.
Owner's priority: this is the most important thing on the backlog. **Where this spec and 0011 differ, 0011 wins.**

## The idea (owner's words, tidied)

Know **how well a player knows each word**, and help them learn the words **well, in order of importance (rank
ascending)**. That means rethinking how piles work, and maybe letting players make their own piles.

A picture of it: the app shows verbs **1-10** with a progress bar for how well they are known, then **11-20**, and so on.
Not all 100 (or 1000) are on screen at once: you see where you are, what is just behind, and what is next.

## Where we are today

- Three manual piles per verb (`dont`, `sometimes`, `always`), set by the player's own clicks and by answers
  (`useQuiz`, `PilesPanel`). They say nothing about *how well* or *how recently*.
- Every answer of a signed-in player is already in the append-only `answers` log (decision 0002): verb, mode, direction,
  tense, format (typed or choice), correct, time. Signed-out players keep no history, only piles and a points total.
- Decision 0005 parked the mastery algorithm and said what to carry over: mastery is **derived from answer history**,
  repeats in one sitting are **not** several successes, success is needed **across separate days**, a level per verb
  *and* question type, due-first selection. This spec picks that work up.
- The Custom range (quiz) and the 10-verb blocks below fit together: tapping a block practises exactly those ranks.

## Sketch of the design (the first sketch; decision 0011 now fixes the rules)

In short, from 0011: six levels derived from the answer log with typed answers counting more than multiple choice and one
success per day; levels computed in the browser from a compact history digest the API serves (signed-out players keep
the same digest locally); fixed blocks of 10 with a recommended, never locked, frontier; "I already know this" is a dated
claim that sets Known; the three piles are dropped without conversion; "Practise next" is due first, then weakest in the
frontier block, then new verbs (about 15 per sitting, at most 5 new). The text below is the original sketch.

**Knowledge per verb.** Each verb gets a level from how it has been answered, probably 0 *New*, 1 *Seen*, 2 *Learning*,
3 *Familiar*, 4 *Known*, 5 *Mastered*, and a score (0-100%) for progress bars. Question types differ in strength:
typing English into the language is the strongest, typing the language into English next, multiple choice weaker
(a guess), conjugation a separate track per tense. Several correct answers on separate days raise the level; a miss
lowers it a step (never to zero); long gaps let it slip back so a "known" verb comes round again.

**Where it is computed.** One pure function, history in, levels out, with tests. Signed in: from the answers log on the
API. Signed out: from a short history kept in the browser. K2 decides whether the API returns levels or the browser
computes them from history the API sends.

**The roadmap (UI).** Blocks of 10 ranks in a vertical list, each with a progress bar (share known, or average score).
Only a window is shown: the block you are in, the one before, the next one or two, and a "show all" control. The current
block opens to show its ten verbs with a small bar each. Tapping a block practises it. A "Practise next" button picks
the most useful thing: due reviews first, then the weakest verb of the current block, then new verbs in rank order.
Moving on is *recommended*, not locked.

**Piles.** The three manual piles go away as the main thing; the level replaces them. Keep a way to say "I already know
this" (sets a high level) and "show me this more" (marks it weak). **Player-made lists** are a separate feature: a named
set of verbs the player chooses (for example "travel"), which you can practise like a block.

## Tickets

Sizes as in the backlog: S under a day, M a few days, L a week or more. **Order matters**: K1 and K2 are decisions and
come first, then the rest roughly top to bottom. Each ticket says what "done" looks like.

**K1. Decide what "knowing a verb" means** (decision `0011`, supersedes 0005). **DONE: [0011](../decisions/0011-knowledge-levels-and-guided-practice.md).** [S, needs the owner]
Done when written down: the levels and their names; which answers count and how much (typed vs choice, each direction,
"I don't know", "Count as correct"); the day-spacing rule; what a miss does; whether a level decays and how fast; what
"known" means for a block's progress bar; whether conjugation is its own track; what happens to the old piles (convert
or start fresh). Questions for the owner: how strict is "Known"? One level per verb, or per verb and direction? Should a
verb that is only ever answered by multiple choice be able to reach "Known"?

**K2. Decide where knowledge lives and is computed.** **DONE: decision 0011, section 2** (browser computes from an API digest per verb, tier and UTC day; local digest when signed out). [S]
Done when decided: API computes and returns levels, or API returns history and the browser computes; how signed-out
players keep history (a capped list in `localStorage`, how long); what happens at first sign-in (merge local history
with the account's, like piles and points are offered today); size and cost of the request for 1000 verbs; the same
rules for every language, including Hindi.

**K3. The knowledge function, pure and tested.** **DONE:** `src/lib/knowledge.js`, `src/lib/knowledgeSettings.js`,
`test/knowledge.test.js`. [M] Depends on K1 (done).
Rules are in 0011 section 1 (levels, one success per UTC day, one step down per day, display-only decay, score table);
starting numbers in one small constants file with a test pinning their relationships.
History of answers for a verb (time, question type, correct) in, level and score out. Lives where both sides can use
it, or is duplicated with a test pinning the two together (as `POINTS` is). Done when tests cover: repeats within one
day, answers across days, a miss after success, decay over a long gap, multiple choice weighted less, an empty history.

**K4. Keep and serve the history.** **BUILT** (API: migration `0008_knowledge.sql`, `GET /history`, claims, `POST /history/import`;
sites: `useKnowledge`, `lib/localHistory.js`; nothing shows it yet, that is K6). [M-L] Depends on K3.
As built: the digest returns the latest 30 days of each verb and tier (at most 20,000 rows); the upload also carries the
"already known" claims with their dates (up to 3,000 rows and 1,000 claims; the browser sends the newest); claims are
dated by the server's UTC day when made while signed in; the table `history_import` has the digest's shape; the local
history keeps the latest 20 days per verb and tier (5,000 rows) under its own `localStorage` key (`<storageKey>.history`);
the first-sign-in question lists the answers and claims too. A "Count as correct" triggers a digest refetch so the
cancelled miss is exact. Specified:
Per 0011: a capped digest endpoint (one entry per verb, tier and UTC day: right or wrong, grouped in SQL, no timezone
parameter; `source = 'import'` rows excluded; check for a composite index on user, lang, verb); `answers.correction INTEGER
NOT NULL DEFAULT 0`, stored from the `correction: true` the app already sends (the API drops it today; no backfill); a
`claims` table for "I already know this"; a local digest when signed out (about 20 days per verb per tier); a one-time
upload per language of the local history into a `history_import` table (`409` if already done, size-capped, offered in
the first-sign-in dialog, never from a browser that last belonged to another account); the digest combines it with the
real answers.
Signed in: an endpoint for a language's history or levels (the log exists; check the indexes, add one if the query is
slow, and put a cap on the response). Signed out: record answers locally in a compact form. Done when a player sees the
same levels on two devices once signed in, and signed-out levels survive a reload.

**K5. DROPPED (0011 section 4): the old piles are not converted.** Players keep their levels from the answers log;
signed-out local piles are ignored. Original text, kept for history: [S-M] Depends on K1 and K4.
`always` becomes a starting "Known" (with a date, so it can decay), `sometimes` "Learning", `dont` "Seen", per K1. Done
when existing players lose nothing and nobody is asked to redo work; includes the account's piles in the API.

**K6. The roadmap UI.** **BUILT** (`lib/roadmap.js`, `components/Path/`). [M] Depends on K4 (can start with fake data). Mockups were shown; **the owner chose option A**: a
list of blocks, each with a plain progress bar and a **Practise button on every row**, the current block open to show its
ten verbs (level colour, name, and markers for "claimed" and "needs a quick check"), a "Practise next" button on top.
The roadmap lives on a new **language home page** (K6a), and maybe also elsewhere later. Before building: lighten the New
and Seen colours in dark mode, which almost vanish on the card.
Blocks of 10 with progress bars, a window around the current block, the current block expanded to its verbs with small
bars and level names, and a "show all" control. Done when it works with 100 and 1000 verbs (Hindi has 100), on all four
sites, in light and dark mode, and on a narrow screen (see the phone item).

**K6a. A home page for each language.** **BUILT** as "Your path" (`#/`); free practice is `#/practice`, a block is
`#/practice/31-40`; `hooks/useRoute.js`, `lib/route.js`. (Called "Your path" in the code, because the repo already has a
`home` site: the landing page that lists the languages.) [M] Depends on nothing (can be built with the roadmap on fake data). Owner's idea: the
roadmap is the main thing on a new home page, one per language site. The home page has the title, the sign-in, scoreboard
and 1v1 buttons, a points and verbs-known line, "Your path" (K6), a "Free practice" entry (today's page: settings and the
card) and a "How to learn here" entry (the backlog item). Pressing Practise next or a block's Practise opens the practice
page, which has a "← Your path" link and says what is being practised. Open: how the two pages are told apart in the
address (a `#/practice` style address, so the browser's back button works), and whether the practice page keeps the old
piles panel until K9 removes it. Done when all four sites open on the home page and a player can get from it to a
practice sitting and back.

**K7. Practise a block, and "Practise next".** **BUILT** (block practice with K6, "Practise next" with K8). Notes from K6: a block's Practise button asks exactly its ranks
(meaning mode, whatever the player's own Verbs and Mode settings are; direction and answer type stay theirs) and the page
says so. "Practise next" is, for now, just the current block; it becomes due-first with K8. Also built early: a per-verb
"I know this" and "Undo" in the open block (claims); the per-block "I already know all of these" is not. Original text: [S-M] Depends on K6.
Tapping a block starts practising its ranks (reuses the Custom range). "Practise next" starts the recommended thing.
Done when both start the right cards and the settings shown on the page match what is being asked.

**K8. Smarter card choice.** **BUILT** (`lib/sitting.js`, `useQuiz` sittings and guided questions, `#/practice/next`). As built: "Practise next" plans
a sitting (due reviews oldest first, then the weakest of the frontier block that are not yet Known, then up to 5 new verbs
in rank order, 15 verbs in all) and runs it up the ladder; a verb leaves the sitting when right at the top step or after 8
questions. The path page shows what the next sitting holds. The plan is in rank order on ties, so a sitting shuffles it when it starts
(`askingOrder`), or players learned the sequence (141, 142, 143...); a wrong answer comes back after a random 3-6 cards
(`requeueGap`), not a fixed 6. The Guided box (Settings, remembered) gives any other
selection the same ladder, one question per verb per pass; it is off in conjugation mode. Practise next and block
practice use meaning questions only. A signed-in player waits for their history before a sitting is planned. [M-L] Depends on K3 and K4. Follows 0011 section 5: sitting of about 15 verbs, at most 5 new;
due gaps from the starting numbers (Seen/Learning 1 day, Familiar 2, Known 21, Mastered 60); a Guided toggle that picks format and
direction by the ladder; 1v1 unchanged.
Due and weak verbs first within the practised ranks, new verbs introduced in rank order with a limit per sitting, a
wrong answer still comes back a few cards later. Done when a simulated week of answers (a test) shows verbs due again
at the expected gaps and no verb starving.

**K9. Replace the piles in the interface.** BUILT. [S-M] The API keeps its read/write pile routes (an older, not yet redeployed site still calls them) and only lost delete-all; the `piles` table stays and is ignored. Depends on K6, K8. Shrunk by 0011: remove the "My piles" panel, the
pile filter in "Practise" (an optional "hide Known" toggle replaces it), "Reset all progress" and the delete-all-piles
endpoint. "I already know this" is a claim (K4); there is no "show me more". Original text:
Remove the "My piles" panel and the pile choices in "Practise" (or turn them into "Weak", "Due", "Known"), keep "I know
this" and "show me more", keep "Count as correct" working with levels. Done when nothing in the app mentions the old
piles, and decision 0005's "piles stay" no longer holds (supersede it in K1).

**K10. Player-made lists.** [L] Depends on K9. Deferred (0011 section 6): practise takes a set of verbs and levels are per
verb so lists fit later; list practice must not move the frontier. Needs its own short spec first.
Create, name, add and remove verbs, practise a list, sync to the account (a new table in the API, limits on how many
lists and verbs), and show the list's progress bar like a block. Open: can a verb be in several lists (yes, likely);
can lists be shared (no, not in the first version); how a list picks its verbs (tap in the roadmap, or search).

**K11. One verb in detail.** [S-M] Depends on K6.
Tap a verb in the roadmap to see how well it is known: level, which question types, last seen, next due, recent
answers. Done when a player can tell *why* a verb is at its level.

**K12. Overall figures.** [S] Depends on K4, and feeds the vocabulary-context item.
"You know N of the 1000 most common verbs", and a percentage of everyday conversation they cover once there is a
frequency source (see the vocabulary item in the backlog). Done when the numbers match the levels and say what they do
and do not mean.

**K13. Checks across the change.** [S, with each ticket] Unit tests for each pure part; the API's tests for any new
endpoint; a manual pass on a phone; no change to points, the scoreboard or 1v1 (they stay as they are, see 0001 and 0007).

## Open questions

Answered by 0011: how strict Known is (typed from English on two separate days), block size (always 10), recommended not
locked, what "I already know this" does (a Known claim, undoable), signed-out players (same levels, kept locally), lists
(later); the frontier uses decayed levels; claimed verbs get a marker; days are UTC. Still open, from 0011: the tuning
numbers (review after about a month, with the measures listed there); conjugation's own decision (Hindi too); K4 details
(digest cap, dialog wording, composite index). The original questions, for history:

- How strict should "Known" be, and how long before a known verb comes round again?
- Block size: 10 always, or smaller early on (the first verbs matter most)?
- Is moving on **recommended** or should the next block be **locked** until the current one is mostly known?
- What should "I already know this" do to a verb's level, and can it be undone?
- Should signed-out players get all of this, or is it a reason to sign in?
- Lists: just verbs for now, or also lists that mix word types once nouns exist?

## Risks

- A model too clever to explain: a player should be able to see why a verb is where it is (K11).
- Doing K9 before the levels are trusted: keep the old piles working until K8 and K6 are in use.
- History size: 1000 verbs times several question types; cap it and summarise old answers (K2).
