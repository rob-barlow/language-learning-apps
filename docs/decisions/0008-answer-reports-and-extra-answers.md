# 0008: Answer reports, and a reviewed list of extra accepted answers

Status: proposed (owner chose the options below; not built yet)

## Context
The data lists one set of English meanings per verb and one conjugation per tense, so some reasonable answers are
marked wrong ("travel" for aller, a second valid form). The "Count as correct" button lets a player credit
themselves, but nobody learns that the marking was too strict, so it stays wrong for everyone.

## Decision
- **One button.** "Count as correct" keeps crediting the answer straight away (as today) **and** sends a report to
  the API. No second button.
- **Signed-in players only** can send reports (signed-out players still get the local credit). One report per
  player per card per typed answer; a daily limit per player.
- A report stores what was typed, the card (language, verb, mode, direction or tense), who sent it and when, with a
  status of `new`, `accepted` or `rejected`. Reports are never shown to other players.
- **Review is by the owner** (with Claude's help in a session): a script lists the `new` reports grouped by card and
  typed answer with how many different players sent each. Approved ones are written into a **data file in the repo**,
  one per language (`src/languages/<code>/extra-answers.js`), and the reports are marked `accepted` or `rejected`.
- **Extra answers are invisible.** They count as correct (with the same accent leniency as normal answers) but are
  never shown as the expected answer or in the hints.
- The grader checks the extra list only after the normal check fails, so extras can never make a right answer wrong.

## Why
A file in the repo is bundled with each site, so it works signed out, offline and in 1v1 with no network call, and
every accepted answer is reviewable in git history. The cost is a deploy per batch, fine for "eventually reviewed".
Signed-in only makes spam easy to limit and ignore. Counting distinct reporters gives a cheap way to tell a real gap
from one person's wishful typing.

## Rejected
- Approved answers in the database, fetched by every site load: instant, but needs a network call on every load and
  in every game, and has no history in git.
- A separate "report" button next to "Count as correct": two near-identical buttons, and people would pick the wrong one.
- Removing self-credit until review: stops people crediting themselves, but punishes the common honest case. Points
  fairness is already handled by the per-card daily cap ([0001](0001-scoring-rules.md), [0004](0004-anti-cheating.md)).
- Accepting reports automatically after N players agree: easy to game with accounts; a human reviews.
