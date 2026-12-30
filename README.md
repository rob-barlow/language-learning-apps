# Verbes — verb flashcards for French, Italian and Spanish

A small browser app for practising the most common verbs of a language: French, Italian or Spanish
(one codebase, a separate site for each).
Quiz yourself on meanings (language→EN or EN→language) or on conjugations (présent, imparfait,
passé composé, futur simple) across the top 100 / 500 / 1000 verbs. Signed out, progress is
stored in `localStorage`; signed in, it is saved to an account, with a public scoreboard and 1v1 races.

Built with [React](https://react.dev/) and [Vite](https://vite.dev/).

## Getting started

```bash
npm install
npm run dev       # French: Vite dev server with hot reload (port 8788, uses .env.development)
npm run dev:all   # French + the sign-in service (8787) + the API (8789) in one terminal; or: npm run dev:all -- it es home
npm run dev:it    # Italian (port 8790)      npm run dev:es    # Spanish (port 8791)
npm run dev:hi    # Hindi (port 8793)
npm run build     # French production build into dist/
npm run build:it  # Italian into dist-it/    npm run build:es  # Spanish into dist-es/
npm run build:hi  # Hindi into dist-hi/
npm run build:all # every site, and the home page
npm run preview   # serve the built dist/ locally
npm test          # unit tests for the quiz logic
npm run dev:wrangler  # run the production build under wrangler (uses .env.production)
```

## Sign-in and saved progress

Two separate services do the account work; this app is just a client of both:

- [`auth`](../auth): Google or email-code sign-in. Sets a session cookie shared across the parent domain.
- [`languages-api`](../languages-api): stores each user's points, answer history and scoreboard name in a database.

Their URLs come from `VITE_AUTH_URL` and `VITE_API_URL` (`.env.development` for `npm run dev`,
`.env.production` for builds). If `VITE_API_URL` is empty, accounts are simply not used.

**Signed out**: progress lives in `localStorage`, exactly as before.

**Signed in**: the account is the source of truth and `localStorage` keeps a copy.
- On sign-in, if this browser holds points or answer history the account doesn't have, the
  user is asked once whether to add them (OK) or discard them (Cancel).
- Each answer is also sent to the API, in order.
  If a save fails, "Couldn't save to your account" appears; the app keeps working locally.
- Progress on a browser that last belonged to a *different* account is never offered to the new one.

All of this lives in `src/hooks/useProgress.js` (the rules are in `src/lib/sync.js`).

## Points and the scoreboard

Correct answers earn points: 100 for a meaning into English, 150 out of English, 100 for conjugation,
and 50 for a meaning question answered by picking from options (`src/lib/points.js`). Signed out, they add up in the browser. Signed in, each answer is sent to the API, which
decides the points; the stats bar shows the account's total. On first sign-in the browser's points are offered to the
account along with the answer history (the server caps them at 150,000).

The **Scoreboard** button (`components/Scoreboard.jsx`) opens the public board: tabs for all languages or one, all time
or this week. Players appear only after choosing a display name and ticking "Show me" (`DisplayNameForm.jsx`).
Design and decisions: [docs/specs/scoreboard.md](docs/specs/scoreboard.md).

## The 1v1 race

The **1v1** button (`components/Versus/`) lets a signed-in player challenge a friend: create a match, send the invite
link (`?match=CODE`), and race over the same verbs for 30 seconds. The first to be 5 correct answers ahead wins, or
whoever is ahead when time runs out; a level score goes to sudden death. A tug-of-war bar shows who is winning. Matches
earn no points. The match runs in a Durable Object in `languages-api` and the browser talks to it over a WebSocket:
`lib/match.js` (connection), `lib/matchState.js` (what the browser knows, built from the server's messages),
`hooks/useMatch.js` (React). Design and decisions: [docs/specs/versus-game.md](docs/specs/versus-game.md).

### Running everything locally

```bash
cd ../auth          && npm run dev     # http://localhost:8787
cd ../languages-api && npm run dev     # http://localhost:8789 (needs .dev.vars, see its README)
npm run dev                            # http://localhost:8788
```

Then sign in on `http://localhost:8788`. The cookie is set for `localhost`, so it works across ports.

## Languages

Each language is a folder in `src/languages/` with its configuration and verb data; a build picks
one (`VITE_LANG=fr|it|es|hi`, default `fr`) and bundles only that. See
[src/languages/README.md](src/languages/README.md). Italian and Spanish data is generated, see
[tools/verb-data/README.md](tools/verb-data/README.md) (1000 verbs each, like French).

Each site deploys separately: `wrangler.jsonc` is French, `wrangler.it.jsonc`, `wrangler.es.jsonc` and `wrangler.hi.jsonc`
the others (`npx wrangler deploy -c wrangler.it.jsonc`). Before a new site can sign people in, its host
must be allowed by the `ALLOWED_HOSTS` setting of both the `auth` and `languages-api` services.

`site/` is the page at https://languages.robdev.uk: a card per language (from `src/lib/constants.js`, so a new language
appears by itself), plus sign-in and the scoreboard, using the same components as the sites. It has its own build
(`npm run build:home` into `dist-home/`, config `vite.home.config.js`) and deploys with
`npx wrangler deploy -c wrangler.home.jsonc`. It has no 1v1. Because it signs people in and reads the scoreboard, its
host `languages.robdev.uk` must be in `ALLOWED_HOSTS` for both the `auth` and `languages-api` services.

## Project layout

A small React app (plain JavaScript/JSX, no other libraries). Logic is in plain modules with
tests; components are just markup.

```
index.html            entry page (mounts #root)
src/
  main.jsx            React entry point
  App.jsx             the page: owns progress + quiz state, wires up the components
  components/         Header, Profile, ThemeSwitch, Settings, Stats, FlashCard, Feedback, Scoreboard,
                      Versus/ (the 1v1 dialog, race screen and tug of war)
  hooks/
    useProgress.js    saved settings and points (localStorage + account sync); the one place that knows where
    useQuiz.js        current card, answering, streak, "count as correct"
    useMatch.js       one 1v1 match: connects the WebSocket and gives the screen its state
    useUser.js        who is signed in (asks the auth service)
  decks/              the word decks (Verbs so far): the shape the shared code asks of any deck of words
  languages/          one folder per language: config, meta, verbs (see its README)
  lib/                pure logic, no React: grade.js, draw.js, card.js, text.js, sync.js, api.js, constants.js,
                      points.js, match.js, matchState.js, matchLink.js, versus.js
  style.css           styles (light/dark)
test/                 unit tests (npm test): the logic, the sync rules, and every language's data
site/                 the home page that links to the language sites (own build and wrangler.home.jsonc)
tools/verb-data/      generates the Italian and Spanish verb data (needs Python, see its README)
tools/reports/        review players' reports of wrongly marked answers into extra accepted answers (see its README)
tools/e2e/            browser test of the 1v1 race against the real API (see its README; not part of npm test)
vite.config.js
```

Reading order: `App.jsx` → `hooks/usePractice.js` → `hooks/useQuiz.js` → `lib/grade.js` / `lib/draw.js` → `components/`.
The shared code reads words only through a deck (`src/decks/`), never the verb fields; see
[docs/specs/vocab-decks.md](docs/specs/vocab-decks.md).

## Data

Verb data lives with each language: `src/languages/<code>/verbs.js`. The shape is described in
[src/languages/README.md](src/languages/README.md); `npm test` checks every language's data against it.

- **French**: ranks come from Lexique 3.83 (CC BY-SA); top 1000 verbs.
- **Italian and Spanish**: the top 1000, ranked by frequency in the Tatoeba corpus; conjugations generated
  with the tools in `tools/verb-data/`. Example sentences come from Tatoeba.org (CC BY 2.0 FR) except the
  first 100 verbs, which were written by hand. **None of it has been reviewed by a native speaker.**
