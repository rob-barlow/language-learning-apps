# 0013: A staging site at test.fr.robdev.uk, deployed from the `staging` branch

Status: accepted. The "flow for code" bullet is superseded by 0016 (feature branches, merged to `main` directly, not via `staging`).

## Context
Every push to `main` deploys production (Cloudflare Workers Builds runs `npx wrangler deploy`). The owner wants to work
from their phone: Claude builds a change, the owner tries it on a test site, and only then does it reach production.

## Decision
- The French site gets a `staging` environment in `wrangler.jsonc`. `npx wrangler deploy --env staging` deploys a
  separate Worker, `french-learning-app-staging`, at `test.fr.robdev.uk`. The production Worker is untouched.
- In Cloudflare, that Worker is connected to the repo with `staging` as its production branch and
  `npx wrangler deploy --env staging` as its deploy command. The Worker's name must match the name Wrangler derives.
- The flow for code: Claude asks the owner, and with their go-ahead runs the tests and pushes straight to `staging`,
  which deploys the test site. Claude then opens a pull request from `staging` into `main`; the owner checks the test
  site and merges it (from the GitHub app if they like), which deploys production. Claude never pushes code to `main`.
- Docs-only changes (`docs/`) go straight to `main`, since they change nothing on the sites. Docs that go with work on
  `staging` (its spec, its decision) go to `staging` with that work, so they reach `main` together.
- The API repo has a `staging` branch for the same flow, but nothing deploys from it yet (see Consequences).
- The test site lives under `fr.robdev.uk` on purpose: the API's `ALLOWED_HOSTS` entry `fr.robdev.uk` already allows its
  subdomains, and the session cookie is on `.robdev.uk`, so sign-in and the API work there without new settings
  (the `auth` service's own `ALLOWED_HOSTS` must allow it too).
- French only for now. Shared UI changes show up on every site, so one test site catches most problems.
- The languages home page has the same: a `staging` environment in `wrangler.home.jsonc` deploys the Worker
  `languages-home-staging` at `test.languages.robdev.uk`. In Cloudflare, connect that Worker to the repo with `staging`
  as its production branch and `npx wrangler deploy -c wrangler.home.jsonc --env staging` as its deploy command.

## Consequences
- The test site uses the production build, so it talks to the production API and database: scores and games played there
  are real data. Fine for UI work; API changes need their own test API before they can be tried safely.
- Production commands for the API (`db:migrate:remote`, `deploy`) are still run by the owner at a computer.
- Docs commits land on `main` without passing through `staging`, so `main` is merged into `staging` before new work
  starts there, keeping the two from drifting and the next pull request clean.

## Alternatives rejected
- Workers Builds preview URLs for non-production branches: they are on `workers.dev`, where the `.robdev.uk` session
  cookie is not sent and the API's CORS check refuses the origin, so signed-in features cannot be tested.
- A separate `wrangler.staging.jsonc`: an environment keeps staging next to the config it mirrors, so the two cannot drift.
- Claude working on its own branch with a pull request into `staging` as well as one into `main`: two merges for the
  owner per change, when the test site is already the check.
- A test host outside `fr.robdev.uk` (such as `test-fr.robdev.uk`): would need adding to `ALLOWED_HOSTS` in the API.
