# Language learning apps: notes for Claude

Multi-site verb-flashcard platform. One React codebase builds three separate sites (French, Italian,
Spanish), each deployed as its own Cloudflare Worker. Read `README.md` first, then `src/languages/README.md`.

## Where things live

| What | Where |
|---|---|
| This repo: the sites (React 19 + Vite 7, plain JS/JSX) | `c:\dev\repos\github\language-learning-apps` |
| Central API (Worker + D1) | sibling repo `..\languages-api` (read its README) |
| Sign-in service, Google or email code (Worker) | sibling repo `..\auth` |
| Decisions and specs | `docs/` (see below) |

Per-language config is `src/languages/<fr|it|es>/`; the language is chosen at build time with `VITE_LANG`.
Verb data for Italian and Spanish is generated: see `tools/verb-data/README.md`. Never hand-edit `verbs.js`.

## Commands

- `npm test` runs the unit and data tests (`node --test`). Run it before committing. The API repo has its own `npm test`.
- `npm run dev` (French, 8788), `dev:it` (8790), `dev:es` (8791). Auth runs on 8787, the API on 8789.
  `npm run dev:all` starts French + auth + API together in one terminal (`-- it es home` picks others by name).
- `npm run build:all` builds `dist/`, `dist-it/`, `dist-es/`.
- `cd tools/e2e && npm test` runs the browser test of the 1v1 race (about two minutes; needs Edge and the API repo next
  to this one). Run it after changing anything under `src/components/Versus/`, `src/lib/match*.js` or the API's `src/game/`.
  The API repo's `npm run test:game` plays real matches over WebSockets without a browser.

- `node tools/reports/review.mjs list --remote` (the owner runs it; see its README) reviews players' reports of wrongly marked
  answers. Never hand-edit `src/languages/*/extra-answers.js`: the tool writes them in a fixed format that a test checks.

## Rules (decided with the owner; do not relitigate)

- The French app is no longer frozen (that rule applied only to the React refactor), but shared UI changes show up on
  all three sites, so check each one.
- One codebase, separate sites, separate deploys. Do not rename the French Worker `name` in `wrangler.jsonc`
  (that would create a new Worker).
- Sign-in is Google or an emailed code (the `auth` repo). The session is a JWT cookie on `.robdev.uk`; the API trusts it via the auth service's public key.
- Prefer readable code and a clear folder hierarchy over cleverness. Comment the why, not the what.
- Record real decisions in `docs/decisions/` and keep `docs/specs/` current as work proceeds.
- Make changes in small commits, one concern each. Do not commit or push unless asked.
- The owner switches branches often. A hook (`.claude/settings.json`) adds "Current git branch: <name>" to every prompt;
  trust that line over what you remember from earlier in the session. Before any `git commit`, `git push` or merge, say
  which branch you are on. If the work belongs on another branch (for example a docs change meant for `main` while on a
  feature branch), switch with the owner's say-so, or stop and ask; never commit in place.
- Branch flow (decision 0016): each feature is a branch off `main`. To try it, merge the feature branch into `staging`
  (the push deploys `test.fr.robdev.uk` and `test.es.robdev.uk`, French and Spanish; decision 0020); the owner checks it by hand. Then the feature branch, never
  `staging`, merges into `main` by pull request. Claude pushes to `main` only a commit that touches nothing outside
  `docs/`, `CLAUDE.md` and the READMEs, and only when the owner asks; anything else goes by pull request. Docs that
  describe a feature go on its branch. Afterwards merge `main` into `staging` and push normally (decision 0017); force-push a
  reset only to drop an experiment, and only when the owner asks.
- Do not disable certificate or revocation checks to get around a network problem.

## Windows pitfalls

- `curl` fails the revocation check (`CRYPT_E_NO_REVOCATION_CHECK`): use Python `urllib` instead of turning checks off.
- Backslash escapes get mangled when code goes through a shell heredoc (`\b` becomes a backspace). Use the Edit
  or Write tool, or build such characters with `chr(92)`, and scan for control characters afterwards.
- spaCy multiprocessing needs a `main()` guard. The corpus scripts need a venv with spaCy and verbecc.

## Docs

- `docs/decisions/NNNN-title.md`: one short file per decision (what, why, alternatives rejected). Add, don't rewrite history:
  supersede an old decision with a new file.
- `docs/specs/<feature>.md`: the plan for a feature: data model, API, UI, build order, open questions.
