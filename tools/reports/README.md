# Review tool: players' reports of wrongly marked answers

When a signed-in player presses **Count as correct** on a wrong answer, the site sends a report to the API
(decision [0008](../../docs/decisions/0008-answer-reports-and-extra-answers.md), spec
[answer-feedback](../../docs/specs/answer-feedback.md)). This tool is how you review them. Accepted answers go into
`src/languages/<code>/extra-answers.js`: they then count as correct for everyone, but are never shown.

It needs the **API repo next to this one** (`../languages-api`, with `npm install` done) because it reaches the database
through that repo's wrangler. For the real database, wrangler must be logged in to Cloudflare, so run it yourself.

## The review, step by step

```bash
cd tools/reports
node review.mjs list --remote            # what players reported, grouped
node review.mjs accept 12 15 --remote    # these should count: written to the extra-answers files
node review.mjs reject 13 --remote       # these should not
cd ../.. && npm test                     # checks the files, then commit and deploy the three sites
```

You must say `--remote` (real database) or `--local` (the dev database; add `--persist-to <folder>` to use another one).
There is no default, on purpose.

## Reading the list

```
Spanish
  #1  ir (meaning, Spanish → English)  typed: "travel"  2 players  expected: to go
  #3  ir (meaning, Spanish → English)  typed: "go"  1 player  already counts
French
  #4  zzz (meaning, French → English)  typed: "x"  1 player  NOT A REAL CARD: fr has no "zzz" in its verbs deck
```

- The `#number` is what you pass to `accept` and `reject`. It is the group's lowest report id, so it stays the same when
  more players report the same thing.
- **players** is how many *different* people reported it: a better sign than the raw count.
- **expected** is what the app currently wants, so you can judge whether the typed answer is a fair alternative.
- **already counts** means the normal marking now accepts it (the data was fixed, or it is only an accent slip).
  Accepting it adds nothing to the file and just closes the reports.
- **NOT A REAL CARD** means the deck, item, tense or person does not exist in the language data. It can only be rejected.
- A report about a deck other than Verbs shows the deck before the item (`phrases: a pesar de`), and its key in
  `extra-answers.js` starts with the deck (`phrases|a pesar de|meaning|fr-en`). Verbs keep their plain keys.
- "(rejected N times before)" appears under an answer you rejected earlier that someone has reported again.

## What the commands do

- `accept` first checks every number you gave; if any is a problem, **nothing** is changed. Then it writes the
  extra-answers files, and only after that marks the reports `accepted` (so if marking fails, running it again is safe).
- `reject` marks the reports `rejected`. A rejected answer is not offered again, and the same player cannot resend it.
- The files are written in one fixed format, sorted by key, so diffs are small. A test checks that. Do not hand-edit
  them unless you keep that format (or just run `list`/`accept` again).

Tested by `test/review.test.js` (the logic), and tried against a throwaway local database.
