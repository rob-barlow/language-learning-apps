# Spec: points and scoreboard

Status: **approved**. All eight steps are built and deployed (API, points, import prompt, scoreboard panel,
per-card daily cap). Since the new layout the scoreboard is a page (`#/scoreboard`, a tab in the top bar), not a popup.
Decisions this rests on: [0001](../decisions/0001-scoring-rules.md) scoring, [0002](../decisions/0002-answer-event-log.md)
event log, [0003](../decisions/0003-opt-in-display-names.md) display names, [0004](../decisions/0004-anti-cheating.md)
anti-cheating, [0005](../decisions/0005-mastery-algorithm-parked.md) piles unchanged.

Touches two repos: `languages-api` (new tables, endpoints) and this one (UI, local points).

## Goal
Players earn points for correct answers and can compare themselves, per language and across all languages,
all-time and weekly. Signed-out players can still earn points and see their own total; only signed-in players
who opt in appear on the board.

## Rules (from the decisions)
| Question | Points |
|---|---|
| Meaning, language → English (`dir = 'fr-en'`) | 100 |
| Meaning, English → language (`dir = 'en-fr'`) | 150 |
| Conjugation | 100 |
| Meaning picked from options (`format = 'choice'`, either direction), [decision 0009](../decisions/0009-multiple-choice-points.md) | 50 |

Correct means `grade` is `ok` or `near` (the app already treats a missing accent as correct). Wrong, "I don't know" and
skip earn 0. Points never decrease. The same table lives in the API (`config.js`, authoritative) and in the front end
(`src/lib/points.js`, used only to show a running total while signed out). A test in each repo pins the values.

## Data model (D1, migration `0002_scoreboard.sql`)

```sql
-- Append-only log: one row per answer. `points` is what was awarded at that moment.
CREATE TABLE answers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_sub   TEXT    NOT NULL REFERENCES users (sub),
  lang       TEXT    NOT NULL,                       -- 'fr' | 'it' | 'es'
  verb       TEXT    NOT NULL,
  mode       TEXT    NOT NULL CHECK (mode IN ('meaning', 'conj')),
  dir        TEXT    CHECK (dir IN ('fr-en', 'en-fr')),  -- meaning questions only
  tense      TEXT,                                    -- conjugation questions only
  correct    INTEGER NOT NULL CHECK (correct IN (0, 1)),
  points     INTEGER NOT NULL,
  source     TEXT    NOT NULL DEFAULT 'answer' CHECK (source IN ('answer', 'import')),
  created_at INTEGER NOT NULL                         -- unix seconds
);
CREATE INDEX answers_user ON answers (user_sub, created_at);
CREATE INDEX answers_lang_time ON answers (lang, created_at);

-- Opt-in public identity. No row, or public = 0, means "not on the board".
CREATE TABLE profiles (
  user_sub     TEXT PRIMARY KEY REFERENCES users (sub),
  display_name TEXT    NOT NULL COLLATE NOCASE UNIQUE,
  public       INTEGER NOT NULL DEFAULT 0 CHECK (public IN (0, 1)),
  updated_at   INTEGER NOT NULL
);
```

An imported local total is stored as one row with `source = 'import'`, `mode = 'meaning'`, `correct = 1`, and the
total in `points`, **capped at 150,000** (one day's worth, see 0004). It counts for all-time and for the language's
board, never for the weekly board.

```sql
-- Running totals: one row per user per language. The scoreboards read this table, not the log, so a board
-- query touches one row per player instead of every answer ever given.
CREATE TABLE scores (
  user_sub    TEXT    NOT NULL REFERENCES users (sub),
  lang        TEXT    NOT NULL,
  total       INTEGER NOT NULL DEFAULT 0,   -- all-time points, imports included
  week_start  INTEGER NOT NULL,             -- unix seconds of the Monday 00:00 UTC that `week_points` belongs to
  week_points INTEGER NOT NULL DEFAULT 0,   -- points earned in that week (never includes imports)
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_sub, lang)
);
CREATE INDEX scores_lang_total ON scores (lang, total DESC);
```

**Keeping `scores` right.** Recording an answer is one D1 `batch` (all-or-nothing): insert the `answers` row, then
upsert the `scores` row (`total += points`; if `week_start` is not the current week, reset it and set
`week_points = points`, otherwise `week_points += points`). A weekly board only counts rows whose `week_start` is the
current week, so last week's rows drop out without any cleanup job. The log stays the source of truth: `scores` can
always be rebuilt from `answers` (`total` = sum of all `points`; `week_points` = sum of `source = 'answer'` rows since
the week started), and a small script in `languages-api/scripts/` does that if the two ever disagree.

## API (all need a signed-in user unless marked)

| Method | Path | Body | Result |
|---|---|---|---|
| `POST` | `/languages/:lang/answers` | `{ verb, mode, dir?, tense?, correct, correction? }` | `{ awarded, total }`, `total` = this user's all-time points in this language |
| `POST` | `/languages/:lang/answers/import` | `{ points }` | `{ imported, total }`. `imported` is `min(points, 150000)`. Once per user per language (409 if already imported) |
| `GET` | `/languages/:lang/score` | | `{ total, week }` for this user and language |
| `GET` | `/scoreboard?lang=fr\|it\|es\|all&period=all\|week` | | `{ entries: [{ rank, name, points, you }], you: { points, rank, listed } \| null }` (`rank` is null if you are not listed). **Public** (works signed out) |
| `GET` | `/me/profile` | | `{ displayName, public }` or `{ displayName: null, public: false }` |
| `PUT` | `/me/profile` | `{ displayName, public }` | the saved profile; 409 if the name is taken |

Validation (in `validate.js`, unit tested): `lang` in `LANGS`; `verb` matches `VERB_PATTERN`; `mode` is `meaning` or
`conj`; `dir` required for `meaning` and forbidden for `conj`; `tense` required for `conj`, a short slug;
`correct` boolean; `displayName` 2-20 characters of letters, digits, spaces, `_` and `-`; `points` for import an
integer from 0 to 5,000,000.

Behaviour notes:
- The server awards `points = correct ? POINTS[mode, dir] : 0`. The client never sends points.
- Wrong answers and skips are logged too (0 points). The log is the raw material for the future mastery algorithm.
- **Count as correct:** the first event (wrong, 0 points) stays in the log. The client then sends a second event with
  `correct: true, correction: true`, which earns the normal points. (`correction` is only informational.)
- **Weeks** run Monday 00:00 UTC to Sunday 23:59 UTC. The `week` figures and the weekly board use the start of the
  current UTC week.
- **Scoreboard query:** reads the `scores` table (`total`, or `week_points` where `week_start` is this week), joined to
  `profiles` where `public = 1`, grouped by user, top 50, ties broken by display name. `lang=all` sums every language.
  The caller's own rank is a second query so they see it even outside the top 50. No email, account name or picture is
  ever returned. `GET /languages/:lang/score` is a single-row read of `scores`.
- **Rate limit:** at most **30 answers per minute** per user (429 otherwise), counted from the log itself.
- **Daily ceiling:** at most **1,000 answers per UTC day** per user (429 otherwise). That is at most 150,000 points a
  day, which is why one imported total is capped at the same figure.
- The scoreboard is not cached: it reads one `scores` row per player, and the response differs per caller (`you`).
- An import uses the extra unique index in `0003_import_once.sql`, so "once per language" holds even for simultaneous requests.

## Front end

State, in the saved progress object (`useProgress`): add `points` (running local total for this language). It follows
the same `owner` rules as piles so a different account on a shared computer never inherits someone else's points.

- **Signed out:** each answer adds to local `points` using `src/lib/points.js`. The stats bar shows it.
- **Signed in:** each answer is `POST`ed (through the existing serialized request queue). The stats bar shows the
  `total` the server returns and makes no guess in between (the server's per-card daily cap changes what an answer
  is worth), so the figure is always the server's and updates a moment after each answer.
  The browser's own total is left untouched while signed in, so step 5 can still offer it to the account.
  "Reset progress" resets the piles only; points never go down. A failed POST is dropped (best effort, see open
  question 5) and the next response corrects the figure.
- **First sign-in with local points:** extend the existing import prompt ("You have progress saved on this
  device") to include the points; accepting calls `/answers/import` once, then local points are zeroed.
- **Scoreboard panel** (new `components/Scoreboard.jsx`, opened from a button next to the sign-in status):
  tabs for All languages and each language, a toggle for All-time and This week, the top 50, your row highlighted,
  and your own rank pinned at the bottom if you are not in view. Signed out: the board plus "Sign in to join".
  Signed in without a profile: a short form for a display name and the "show me" tick box.
- **New files:** `lib/points.js`, `components/Scoreboard.jsx`, `components/DisplayNameForm.jsx`. Points state lives in
  `useProgress` next to the piles (local total while signed out, the account's total once signed in).
  `useQuiz` gets one new call when an answer is recorded, nothing else changes there.

All three sites, French included, get a Points figure in the stats bar and a Scoreboard button next to sign-in.
(The earlier "French must not change" rule only applied to the React refactor, and no longer applies.)

## Build order (one commit per step)
1. **Spec and decisions** (this commit).
2. **API: schema and points.** Migration (`answers`, `profiles`, `scores`), points table in `config.js`, validation,
   `POST /answers` (log row plus score upsert in one batch), rate limit and ceiling, `GET /score`, unit tests.
3. **API: board and profile.** `GET /scoreboard`, `GET`/`PUT /me/profile`, the capped import endpoint, the
   rebuild-`scores` script, unit tests.
4. **Front end: local points.** `points.js`, stats-bar figure, sending answers when signed in. Tests.
5. **Front end: import prompt** extended with points.
6. **Front end: scoreboard panel and display name.** Browser test with mocked API; French comparison re-run.
7. **Deploy.** Apply the migration remotely, deploy the API, then deploy the three sites. Check from a real browser.
8. **Per-card daily cap** (own commit, easy to revert): within one UTC day, a card (`verb + mode + dir + tense`)
   pays full points for its first **3** correct answers and **10%** after that, decided by the server from the log.
   Changes `awarded`, so the client simply displays what the server returns.

## Testing
- API: unit tests for validation, points lookup, week boundaries, the rate limit logic, and ranking order including ties.
- This repo: `npm test` covers `points.js` and that its table matches the documented values.
- Browser (Playwright on Edge, mocked API): signed out earns points; signed in posts answers; the import prompt;
  opting in and appearing on the board; signed out sees the board.
- The browser smoke tests for all three sites still pass (updated for the new stats-bar figure and button).

## Out of scope (for now)
Streaks, achievements, friends or private boards, moderation of display names beyond uniqueness and length, compacting
old log rows, and the mastery algorithm ([0005](../decisions/0005-mastery-algorithm-parked.md)).

## Settled in review
- The French screen may change (Points figure, Scoreboard button).
- Imported points are one-off, per language, capped at 150,000, all-time only. They cannot be verified, so the cap bounds the damage.
- Limits: 30 answers a minute, 1,000 a day.
- A failed answer post is simply lost (no retry queue) in the first version.
- Display names: unique, 2-20 characters, no profanity filter yet.
- Totals live in a `scores` table (user id, language, points); the `answers` log is the source of truth.

- The tense is stored as the app's slug (`presente`, `preterito`...).
- Boards show the top 50 plus your own rank.
