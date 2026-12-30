# 0018: Grow from a verb app into a vocab app with one deck per word type

Status: proposed. Plan: [../specs/vocab-decks.md](../specs/vocab-decks.md).

## Context
The sites only teach verbs, and the site name says so. The owner wants nouns, adjectives and set phrases such as
"a pesar de", "dado que" and "echar de menos". These are not all tested the same way: verbs are drilled by conjugation,
nouns by gender and article, phrases by meaning and recall.

## Decision
- The product is called **Vocab** (working name; the per-language site names keep their own wording).
- Words live in **decks**, one per type, chosen from one picker: **Verbs** (existing), **Phrases**, **Nouns**,
  **Adjectives**. The build order is Phrases, then Nouns, then Adjectives.
- **Phrases** is the umbrella for multi-word expressions (Spanish *locuciones*, French *locutions*, Italian *locuzioni*).
  Each entry carries a **subtype tag** instead of becoming its own deck:
  `prepositional` (a pesar de), `conjunctive` (dado que), `verbal` (echar de menos), `adverbial` (de repente), `idiom`.
- Single-word connectors (pero, aunque, sin) are Phrases entries tagged `connector`. There is no "Other" deck and no
  pronoun deck.
- A conjugable phrase such as "echar de menos" is a Phrases entry with a `verb` link to its base verb. It is tested on
  meaning only; conjugation stays in Verbs.
- The site rename happens last, once at least two decks exist.
- **Versus stays verbs only** for now. No new work on it beyond making sure the changes above do not break it.

## Consequences
- Each deck has its own card types and grading, so the shared code splits into a deck-neutral part (points, levels,
  history, versus) and per-deck question builders.
- Progress and the answer log need a deck field, so existing verb history is read as deck `verbs`.
- Generated data (Italian, Spanish) needs a source for each new deck; hand-written lists are fine for Phrases.
- The existing "vocab test" feature (K19) means "test of verbs". It keeps working but its wording needs a pass so
  "vocab" is not confusing.

## Alternatives rejected
- One mixed deck of all word types: one scoring and card shape would not fit conjugation and gender drills.
- A deck per phrase subtype: five tiny decks; a filter on one deck does the same job.
- Putting phrases like "echar de menos" in Verbs: they would need conjugation data we do not want to build.
- An "Other / function words" deck: too few items, and they fit Phrases with the `connector` tag.
