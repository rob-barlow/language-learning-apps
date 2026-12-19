# 0013: A staging site at test.fr.robdev.uk, deployed from the `staging` branch

Status: accepted.

## Context
Every push to `main` deploys production (Cloudflare Workers Builds runs `npx wrangler deploy`). The owner wants to work
from their phone: Claude builds a change, the owner tries it on a test site, and only then does it reach production.

## Decision
- The French site gets a `staging` environment in `wrangler.jsonc`. `npx wrangler deploy --env staging` deploys a
  separate Worker, `french-learning-app-staging`, at `test.fr.robdev.uk`. The production Worker is untouched.
- In Cloudflare, that Worker is connected to the repo with `staging` as its production branch and
  `npx wrangler deploy --env staging` as its deploy command. The Worker's name must match the name Wrangler derives.
- The flow: Claude works on its own branch; a pull request into `staging` deploys the test site; once the owner is happy, a
  pull request from `staging` into `main` deploys production. The owner merges both, from the GitHub app if they like.
- The test site lives under `fr.robdev.uk` on purpose: the API's `ALLOWED_HOSTS` entry `fr.robdev.uk` already allows its
  subdomains, and the session cookie is on `.robdev.uk`, so sign-in and the API work there without new settings
  (the `auth` service's own `ALLOWED_HOSTS` must allow it too).
- French only for now. Shared UI changes show up on every site, so one test site catches most problems.

## Consequences
- The test site uses the production build, so it talks to the production API and database: scores and games played there
  are real data. Fine for UI work; API changes need their own test API before they can be tried safely.
- Production commands for the API (`db:migrate:remote`, `deploy`) are still run by the owner at a computer.
- `staging` should be fast-forwarded from `main` after each release so the two do not drift.

## Alternatives rejected
- Workers Builds preview URLs for non-production branches: they are on `workers.dev`, where the `.robdev.uk` session
  cookie is not sent and the API's CORS check refuses the origin, so signed-in features cannot be tested.
- A separate `wrangler.staging.jsonc`: an environment keeps staging next to the config it mirrors, so the two cannot drift.
- A test host outside `fr.robdev.uk` (such as `test-fr.robdev.uk`): would need adding to `ALLOWED_HOSTS` in the API.
