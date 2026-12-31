# Spec: vocab decks (phrases, nouns, adjectives)

Status: **in progress**. Steps 1 (tidy), 2 (the deck shape, Verbs on it) and 3 (the `deck` field through the API and the sites) are built; step 4 (Phrases, French first) is on branch `phrases-fr`; the rest are not. Decision: [0018](../decisions/0018-vocab-decks-beyond-verbs.md).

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

French (the first list) is the same shape: `{ rank: 1, text: 'à cause de', en: 'because of', sub: 'prepositional' }`,
`{ ..., text: 'avoir besoin de', en: 'to need', sub: 'verbal', verb: 'avoir' }`.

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
  told apart from verbs is the design in "The deck field (step 3)" below.
- **Name clash:** `lib/deck.js` is the shuffled question deck (what to ask next), not this. It is renamed `lib/draw.js`
  in the first commit of step 2 so "deck" means one thing.

**Checks.** A test builds the Verbs deck for each language and checks it against the raw verbs: same key, prompt, forms
and meanings for every verb, ranks unique. Existing tests keep passing with the deck passed in; no behaviour changes.
The commits go in dependency order (rename `lib/deck.js`; add the Verbs deck; then one commit per area switched over),
so each can be reviewed and reverted on its own.

## The deck field (step 3)

Progress, the answer log, claims, uploaded history and reports gain a `deck`. Built: the API (languages-api PR #1,
migration 0010) and the sites (this section's "The sites", plus the notes after it).

**Recommendation: a `deck` column, not a key prefix.** A prefix (`phrases:a pesar de`) needs no schema change, but every
query then filters with `LIKE`, each deck's key rules cannot be checked separately, and indexes cannot help. A column
costs one migration now and makes the deck an ordinary part of every key.

### Database (`languages-api`, `migrations/0010_decks.sql`)
- `answers`, `answer_reports`, `claims`, `history_import` each get `deck TEXT NOT NULL DEFAULT 'verbs'`. Every existing
  row is therefore a verbs row, with no backfill.
- No `CHECK` on `deck`: SQLite cannot change a CHECK without rebuilding the table (the reason `format` is a column, see
  migration 0007). The API validates against a `DECKS` list in `config.js`, so a new deck needs no migration.
- The column that holds the item stays named `verb` in the database. Renaming it would break the API code that is
  running between `db:migrate:remote` and `deploy` (migrate comes first, see the API's CLAUDE.md). The column gets a
  comment saying it holds any deck's item key.
- Keys that must include the deck, so two decks cannot collide on the same text:
  - `claims` primary key becomes `(user_sub, lang, deck, verb)`, and `history_import` `(user_sub, lang, deck, verb, tier, day)`.
    A primary key cannot be altered, so these two small tables are rebuilt (create, copy, drop, rename).
  - The `answer_reports_once` unique index and the `answer_reports_review` index gain `deck`.
  - `answers_user_lang_verb` becomes `(user_sub, lang, deck, verb)`.
- Window between migrate and deploy: the old code's claim insert (`ON CONFLICT (user_sub, lang, verb)`) no longer matches
  the new primary key, so "I already know this" fails for those minutes. The site already treats a failed claim as
  "refresh" (`useKnowledge.claim`), so nothing is lost. Run migrate and deploy back to back.
- The migration is tested against a local database that already holds rows from every older migration, checking each
  row survives with `deck = 'verbs'` (`test-helpers/d1.js` runs the real migrations in memory).

### API
- `deck` is a request parameter that defaults to `verbs`: a field in the body of `POST /answers`, `/reports` and
  `/history/import`, and `?deck=` on `GET /history`, `PUT` and `DELETE /claims/:item`. An old browser that sends no deck
  keeps working, which matters during a deploy.
- **Per-deck history reads.** `GET /history?deck=phrases` returns that deck's digest and claims. The caps
  (`DAYS_PER_VERB_TIER`, `MAX_ROWS`) then apply per deck, so a long phrases history cannot push verbs out of the digest.
- **Import is once per language and deck** (`409` per deck), not once per language, so a player who imported verbs in
  the past can still bring over phrases they practised signed out. The client calls it once per deck it has local rows for.
- `validate.js` takes the deck first and then checks the item against that deck's rules. Item keys are plain text of
  letters, marks, apostrophes, spaces and hyphens, at most 64 characters, as verbs are now (`VERB_PATTERN`, renamed
  `ITEM_PATTERN`). A site data test checks every deck's keys against it, so a phrase with a comma cannot ship.
- `conj` mode is only valid for a deck that has conjugation (`requireConjugation` also checks the deck).
- A per-language list of decks (`LANG_DECKS`) makes the API refuse an answer for a deck the language does not have,
  kept in step by hand like `VERB_COUNT`, with a sites test beside the existing Hindi one.
- Points: the same as verbs (`POINTS.meaning`, `choice`); the per-card daily cap counts per deck (`countCardToday`
  adds `deck`). The scoreboard stays per language, summing all decks. Revisit if phrases prove too easy to grind.

### Wire field name: `item`
Recommendation: the JSON field that holds the key is renamed `verb` to `item` in step 3, since a phrase would otherwise
travel as `verb: "a pesar de"`. For one release the API reads `verb` when `item` is missing, and responses carry both,
so a browser still running older code keeps working. A later change drops the alias. If you would rather keep `verb`
on the wire for good, this is the part to cut: everything else is unchanged.

### The sites
- Knowledge is held per deck: `useKnowledge(deck)` fetches `?deck=`, and `knowledgeByVerb` keeps its rows and claims per
  deck. The local (signed-out) history rows and claims carry `deck`; a row without one reads as `verbs`, so no
  localStorage migration is needed. Merge and trim keys include the deck.
- `keyOfCard`/`recordAnswer`/`reportAnswer`/`answerEvent` send `card.deck` (from `deckOf`) alongside the item key.
- `extra-answers.js` keys: verbs keep their present keys; other decks are prefixed `<deck>|`, so existing entries are
  untouched and a phrase can never collide with a verb. `extraKeyFor` and the format test change together, and the
  review tool (`tools/reports`) groups by deck.
- Versus keeps sending verbs answers with no deck, i.e. `verbs`.

### As built on the sites
- `useKnowledge(user, deck)` holds one deck at a time. Signed in, each deck's digest is fetched the first time it is
  shown and kept; this session's answers are laid on top per deck. `knowledgeByVerb` became `knowledgeByItem`: it takes
  one deck's rows, so it needs no deck of its own.
- Local rows and claims are `{ deck, item, ... }`; `readSaved` reads an older save (`verb`, no deck) as Verbs.
- The first-sign-in upload is one payload per deck (`uploadPayloads`), and a 409 for one deck does not stop the rest.
- The sign-in question ("your answers for N verbs") still says "verb". Reword it when the first other deck ships.
- Extra-answers keys outside Verbs start with the deck id; the review tool lists, looks up and accepts by deck.

### Order of work
1. Sites repo, `item-rename` (PR #9): done, a rename only.
2. API repo, branch `deck-field`: migration, config, validation, db functions, routes, with tests. Unit tests plus
   the migration check above; `npm run test:game` only if `src/game/` is touched (it should not be).
3. Sites repo, branch `deck-field`: send and read `deck` and `item`, per-deck knowledge, local history, reports keys.
4. Release order: merge and run `db:migrate:remote`, deploy the API, then merge the sites.
5. The e2e race check is the owner's call, as usual.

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
3. Phrases for **French** first: data format, test, the picker and subtype filter, and `phrases` added to the API's
   `LANG_DECKS.fr` (merged and deployed before the sites). French goes first because staging deploys the French site only
   (decision 0016), so it is the one the owner can check by hand before it reaches `main`.
4. Phrases for Spanish and Italian: a data file each, `LANG_DECKS` in the API, and the same checks.
5. Nouns, then Adjectives.
6. Rename the site and update titles, READMEs and the Worker display strings. Do **not** rename the French Worker
   `name` in `wrangler.jsonc`.

## Open questions
- Do reports of wrongly marked answers (decision 0008) need `extra-answers.js` keys per deck? Probably
  `<deck>|<id>|meaning|<dir>`, but the key format is checked by a test, so it needs a deliberate change.
- Final name: "Vocab", or a per-language name.
- How the knowledge levels (decision 0011) apply to a deck that has no conjugation.
