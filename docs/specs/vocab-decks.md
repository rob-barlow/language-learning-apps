# Spec: vocab decks (phrases, nouns, adjectives)

Status: **proposed**, nothing built. Decision: [0018](../decisions/0018-vocab-decks-beyond-verbs.md).

## Goal
Teach more than verbs: set phrases first, then nouns and adjectives, under a site name that no longer says "Verbs".

## Decks

| Deck | Entry | Card types | Notes |
|---|---|---|---|
| Verbs | existing | meaning (both directions), conjugation | unchanged |
| Phrases | phrase, meaning, subtype, optional `verb` link | meaning both ways, choose and type | first to build |
| Nouns | word, meaning, gender | meaning both ways; type with the article | gender is part of the answer |
| Adjectives | masculine singular, meaning | meaning both ways | agreement forms are a later step |

Phrase subtypes: `prepositional`, `conjunctive`, `verbal`, `adverbial`, `idiom`, `connector`.

## Data model
Per language, `src/languages/<code>/phrases.js` (later `nouns.js`, `adjectives.js`), next to `verbs.js`:

```js
// rank orders the deck like verbs; sub filters the practice list
export default [
  { rank: 1, text: 'a pesar de', en: 'despite', sub: 'prepositional' },
  { rank: 2, text: 'dado que', en: 'given that', sub: 'conjunctive' },
  { rank: 3, text: 'echar de menos', en: 'to miss (someone)', sub: 'verbal', verb: 'echar' },
];
```

- Phrases are hand-written (a short, curated list per language), not generated. A test checks the shape: unique text,
  valid `sub`, and that `verb` exists in `verbs.js`.
- The language config (`src/languages/<code>/index.js`) lists which decks it offers, so a language can ship Phrases
  before Nouns.
- Progress, answer events and reports gain a `deck` field. Rows from before are read as `verbs`. Decision 0002
  (the event log) is the place to check this against, and the API repo needs a migration.

## UI
- Home gets a deck picker. With only Verbs and Phrases it is two tabs; the block and group layout is reused per deck.
- Phrases practice has a subtype filter (all, prepositional, conjunctive, verbal, ...).
- Verbs-only wording ("verbs", "conjugate") becomes deck-aware. The site title changes last.

## Versus
Decided with the owner: Versus (the 1v1 race) stays **verbs only** for now, with no new work on it. The only requirement is
that it does not break: it must keep drawing from the Verbs deck whichever deck is open, and the `deck` field added to
progress and the event log must default to `verbs` for match answers. After changing anything under
`src/components/Versus/`, `src/lib/match*.js` or the API's `src/game/`, check it as CLAUDE.md describes.

## Build order
1. Deck field through progress, the event log and the API (migration), defaulting to `verbs`. No visible change.
2. Deck-neutral question and grading layer, with Verbs moved onto it. Check all three sites.
3. Phrases: data format, test, Spanish list first, picker and subtype filter.
4. Phrases for French and Italian.
5. Nouns, then Adjectives.
6. Rename the site and update titles, READMEs and the Worker display strings. Do **not** rename the French Worker
   `name` in `wrangler.jsonc`.

## Open questions
- Do reports of wrongly marked answers (decision 0008) need `extra-answers.js` keys per deck? Probably
  `<deck>|<id>|meaning|<dir>`, but the key format is checked by a test, so it needs a deliberate change.
- Final name: "Vocab", or a per-language name.
- How the knowledge levels (decision 0011) apply to a deck that has no conjugation.
