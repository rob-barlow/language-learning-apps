# Spec: answer reports and extra accepted answers

Status: **proposed**; all five steps are built and deployed; a real report has been reviewed end to end. Decision: [0008](../decisions/0008-answer-reports-and-extra-answers.md).

## Goal
When a player thinks a marked-wrong answer should be right, one tap tells us, and after review it is right for
everyone from then on.

## Flow
1. The player answers, is marked wrong, and presses **Count as correct** (existing button, not shown for "I don't
   know"). Today that credits them. Now, if signed in, it also sends a report.
2. The report goes to the API and is stored. The player sees a brief "Thanks, we'll review that answer".
3. Later, the owner runs the review tool, decides, and the approved answers go into the language's
   `extra-answers.js`. Deploy the three sites. From then on those answers are marked correct.

## Extra answers file
`src/languages/<code>/extra-answers.js`, written by the review tool, not by hand:

```js
// key: "<verb>|meaning|<dir>" or "<verb>|conj|<tense key>|<person index>"  ->  extra accepted answers
export default {
  'aller|meaning|fr-en': ['travel'],
  'être|conj|present|1': ['tu es là'],
};
```

- Keys match the card (`extraKey` in `grade.js`): meaning cards use the direction (`fr-en` or `en-fr`, the existing
  names); conjugation cards use the tense key (`present`, ...) and the person index (0-5, into `persons`), because a
  form such as "tu es" is right for one person and wrong for another. The key uses the verb's infinitive.
- `grade()` (`src/lib/grade.js`) takes the list from the language config. After the normal check says `bad`, it
  compares the typed answer, normalised like the rest (`norm`, optional "to " for English, optional pronoun for
  conjugations), with each extra: equal is `ok`, equal ignoring accents is `near`.
- Never shown: `expectedText` and the hints ignore the list.
- A test checks every language's file: valid keys (the verb exists, the mode and direction or tense are real), no
  duplicates, nothing already accepted by the normal rules (so the file stays minimal).

## Data model (D1, migration `0005_answer_reports.sql`)
```
answer_reports (
  id          INTEGER PRIMARY KEY,
  user_sub    TEXT NOT NULL REFERENCES users(sub),
  lang        TEXT NOT NULL,
  verb        TEXT NOT NULL,
  mode        TEXT NOT NULL,     -- 'meaning' | 'conj'
  dir         TEXT,              -- meaning cards
  tense       TEXT,              -- conjugation cards (a tense key)
  person      INTEGER,           -- conjugation cards: index 0-5 into the language's persons
  typed       TEXT NOT NULL,     -- normalised, at most 100 characters
  status      TEXT NOT NULL DEFAULT 'new',   -- 'new' | 'accepted' | 'rejected'
  created_at  INTEGER NOT NULL,
  -- plus a unique index on (user_sub, lang, verb, mode, dir, tense, person, typed) with NULLs treated as equal (COALESCE)
)
```
One report per player per card per typed answer. Status changes only through the review tool.

## API (`languages-api`)
`POST /languages/:lang/reports` with `{ verb, mode, dir? | tense + person, typed }`, signed in, allowed origin. Validated like
answers (the verb must be a plausible verb string, `typed` 1 to 100 characters). Replies `{ ok: true }`, also when
it was a repeat. Limit: 20 reports per player per UTC day (`429`). The API cannot check the verb exists (it has no
verb data), so the review tool and the data test do.

## Review tool
`tools/reports/` in this repo (it needs both the database and the language data, so it cannot live in the API repo):
`node review.mjs list|accept <#...>|reject <#...> --local|--remote`. It reaches the database through the sibling API
repo's wrangler and writes the extra-answers files. `list` groups the `new` reports by card and typed answer with the
number of different players, the expected answer, and flags ("already counts", "not a real card"). A group is named after
its lowest report id. `accept` checks everything first (any problem means nothing changes), writes the files, then marks
the reports `accepted`. The owner runs it against production (wrangler cannot authenticate from Claude's shell), and
Claude can help read the list and decide. See `tools/reports/README.md`.

## UI
Only the "Count as correct" button handler changes: it also calls `reportAnswer(...)` when signed in, ignoring
failure (the credit must never depend on the report). No change in 1v1: the race has no such button, but extras apply
there automatically because grading is shared.

## Privacy
Reports are visible only to the owner, never returned by any endpoint. They hold the account id and the typed text.

## Build order (one concern per commit)
1. Extra answers in the grader. **Done.** `extraAnswers` in each language config (from `extra-answers.js`, empty for
   now), `grade()` falls back to it after the normal check says `bad`, `test/extra-answers.test.js` (marking rules and a
   data check of every language's file). No network. Works on its own as soon as anyone adds an entry by hand.
2. API: migration, validation, `POST .../reports`, rate limit, tests. **Done** (not yet deployed). Migration
   `0005_answer_reports.sql`, `db/reports.js`, `routes/reports.js`, `parseReportBody`; `typed` is stored lower case and
   single-spaced; a repeat answers `ok` and stores nothing; the status is a checked column. The unique index uses
   COALESCE so NULL columns compare equal. Tests in `test/reports.test.js` plus an "Answer reports" case in `test:game`.
3. Browser: the button also reports. **Done** (not yet deployed). `reportBody` in `lib/card.js` (tested against the
   extra-answers key), `api.reportAnswer`, `reportAnswer` in `useProgress` (signed in only, not queued with the saves,
   failure ignored), `onReport` in `useQuiz`, and a small thanks note next to where the button was. The browser test
   (`tools/e2e`) has an "Answer reports" section against the real API.
4. Review tool. **Done** (not yet used on production). `tools/reports/` (`review.mjs`, `review-lib.mjs`, README),
   `test/review.test.js`; the three `extra-answers.js` files are now written in the tool's exact format. Tried end to end
   on a throwaway local database (list, accept, reject, a refused bad accept that changes nothing).
5. Deploy: migrate D1, deploy the API, then the three sites. **Done**: a real report was reviewed end to end.

## Later
A small review page instead of a script; telling the reporter when their answer was accepted; reporting a wrong
*expected* answer (a data error) as a different kind of report; reports from 1v1 results.
