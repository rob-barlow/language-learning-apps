# Spec: vocab decks (phrases, nouns, adjectives)

Status: **proposed**. Step 1 (tidy) and step 2 (the deck shape, Verbs on it) are built; steps 3 onwards are not. Decision: [0018](../decisions/0018-vocab-decks-beyond-verbs.md).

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

## Deck shape (step 2)

Today the shared code reads the verb's own fields (`v.verb`, `v.english`, `verbLabel`, `verbForms`, `answerMeanings`) and
`language.verbs` directly, in about 18 files. The fields are renamed nowhere: `verbs.js` is generated and the API keys
history by the infinitive. Instead the shared code asks a **deck** object, and the Verbs deck answers from the verb data.

```js
{
  id: 'verbs',
  items,                     // the entries, each with a numeric `rank` (1 = first); ranks are unique within the deck
  keyOf(item),               // identity: the history key, the extra-answers key, the API's name for it ("aller")
  promptOf(item),            // the language side as shown ("aller", "करना (karnā)", "se souvenir")
  formsOf(item),             // what may be typed for the language side (promptOf and its variants, as verbForms now)
  meaningsOf(item),          // the English answers that count (as answerMeanings now)
  englishOf(item),           // the English as shown after answering
  conjugate: fn | undefined, // verbs only: builds a conjugation card; a deck without it offers meaning cards only
}
```

- `src/decks/verbs.js` builds this from `language` (reusing `verbLabel`, `verbForms`, `answerMeanings` from `lib/text.js`,
  which stay as the Verbs deck's own helpers). `src/decks/index.js` lists a language's decks; step 2 has only `verbs`.
- **What takes a deck instead of `language.verbs`:** `card.js` (options, cards, `describeCard`), `grade.js` (the answer
  sets and `expectedText`), `useQuiz`, `usePractice`, `useRoadmap`, `roadmap.js`, `sitting.js`, `vocabTest.js`,
  `deck.js`, the Progress page. The pure functions take the deck as an argument, as they take `language` now, so tests
  can pass a small deck.
- **Stays verbs only:** conjugation cards, tenses, `RegularVerbs`, the conjugation mode in Settings, and Versus (it
  builds its cards from the Verbs deck directly, per the Versus section). `card.mode === 'conj'` is only ever made by
  `deck.conjugate`.
- **Not changed in step 2:** the history and knowledge keys stay the bare infinitive. How a second deck's keys are
  told apart from verbs (a `deck` column, or a prefix) is decided in step 3, with the API migration.
- **Name clash:** `lib/deck.js` is the shuffled question deck (what to ask next), not this. It is renamed `lib/draw.js`
  in the first commit of step 2 so "deck" means one thing.

**Checks.** A test builds the Verbs deck for each language and checks it against the raw verbs: same key, prompt, forms
and meanings for every verb, ranks unique. Existing tests keep passing with the deck passed in; no behaviour changes.
The commits go in dependency order (rename `lib/deck.js`; add the Verbs deck; then one commit per area switched over),
so each can be reviewed and reverted on its own.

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
