# Languages

Each folder here is one language the app can teach. A build picks exactly one of them
(`VITE_LANG=fr|it|es`, default `fr`), and the rest of the code imports it as `@language`
(see `vite.config.js`), so only that language's data ends up in the bundle.

```
fr/
  index.js   the language's configuration (tenses, rules, labels). Read this first.
  meta.js    its name and page title (separate so the build can read it without loading the verbs)
  verbs.js   the verb data
  phrases.js the Phrases deck (optional; French has it): hand-written, `{ rank, text, en, sub, verb?, example, example_en }`
```

To add a language: copy a folder, change the config, provide `verbs.js`, then add its code to
`test/languages.test.js` and a `dev:`/`build:` script (and a `wrangler.<code>.jsonc`) like the others.

## What a language provides (`index.js`)

| Field | Meaning |
|---|---|
| `code` | `'fr'`: sent to the API so each language's piles are stored separately (from `meta.js`) |
| `name` | `'French'`: used in "French → English" |
| `title`, `tagline` | page heading and the subtitle next to it |
| `storageKey` | `localStorage` key for saved progress (never change one in use) |
| `persons` | the six person labels, in the order the conjugation arrays use |
| `tenses` | `[{ key, label, about }]`: the tenses asked about, in display order; `key` indexes `conjugations`; `about` is a short note on what the tense is for, shown under its table in "Conjugation tables" |
| `pronouns` | RegExp matching an optional leading subject pronoun, so "je suis" and "suis" both count |
| `strip` | removes accents for "nearly" matches (Spanish keeps `ñ`, which is a different letter) |
| `participle` | `{ label, auxiliary }`: heading of the participle row; whether to show the auxiliary verb |
| `phrases` | optional: the language's phrases from `phrases.js`. Having it gives the language a Phrases deck (`src/decks/phrases.js`) and a deck picker; add the deck to `LANG_DECKS` in the API's `src/config.js` and the list in `test/decks.test.js` |
| `extraAnswers` | extra answers that count as correct but are never shown, from `extra-answers.js` (written by the review script; keys are in that file's header; a key outside Verbs starts with the deck id, `phrases|à cause de|meaning|fr-en`) |
| `regularVerbs` | `[{ ending, model, note? }]`: the regular verb types for the "Conjugation tables" (`-er`, `-ir`, `-re` in French), each with a regular verb from the data as its model. The tables are built from the model's real forms, and a test checks each model is regular |
| `tiers` | where the verb bands are cut: `[100, 300, 500, 1000]` gives the tick-boxes 1-100, 101-300, 301-500, 501-1000 (the last must not exceed the verbs available; the 1v1 pools use the same numbers) |
| `credit` | attribution line for the frequency data |
| `verbs` | the verb list (below) |

## Verb data

```js
{
  rank: 1,                       // frequency rank, 1 = most common
  verb: 'être',                  // the infinitive
  english: 'to be',              // comma/semicolon separated meanings; "(...)" is ignored when marking
  example: 'Nous sommes ...',    // example sentence in the language
  example_en: 'We are ...',      // its English translation
  source: 'tatoeba.org #1 (a) & #2 (b)',  // optional: where the example sentence came from
  past_participle: 'été',
  auxiliary: 'avoir',            // only if the language's `participle.auxiliary` is true
  conjugations: {                // one array of 6 forms per tense `key`, ordered like `persons`
    present: ['je suis', 'tu es', 'il est', 'nous sommes', 'vous êtes', 'ils sont'],
    ...                          // an empty string means "this form doesn't exist"
  },
}
```

`npm test` checks every language's data against these rules (six forms per tense, unique ranks,
every verb accepted by the API, ...), so run it after editing a verb file.
