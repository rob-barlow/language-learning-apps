# 0020: A Spanish staging site too, test.es.robdev.uk, from the same `staging` branch

Status: accepted. Supersedes the "French only" part of [0013](0013-staging-site.md) (and its repeat in 0016); the rest of
0013 and 0016 stands.

## Context
0013 gave the French site a test site and left the others without, on the argument that shared UI changes show on every
site, so one test site catches most problems. That stops being true when the data differs per language: Phrases for
Spanish is a new data file, graded against Spanish accents and `ñ`, and nothing on `test.fr.robdev.uk` exercises it. The
owner checks everything by hand on staging before it reaches `main`, so a Spanish-only change could not be checked.

## Decision
- The Spanish site gets a `staging` environment in `wrangler.es.jsonc`: `npx wrangler deploy -c wrangler.es.jsonc --env
  staging` deploys the Worker `spanish-learning-app-staging` at `test.es.robdev.uk`. Production is untouched.
- In Cloudflare, that Worker is connected to this repo with `staging` as its production branch and the deploy command above;
  its build command is the Spanish one (`npm run build:es`). The same docs-only Build watch paths exclude list as the other
  Workers (0016) goes on it too.
- One branch, two test sites: a push to `staging` deploys both, so the flow of 0016 is unchanged.
- Sign-in and the API work as on the French test site: `es.robdev.uk` is already in `ALLOWED_HOSTS` of the API and the
  auth service, which allows its subdomains, and the session cookie is on `.robdev.uk`.
- Italian and Hindi get a test site the same way when a change needs one.

## Consequences
- Same as 0013: the test site uses the production build, so it talks to the production API and database; scores and
  games played there are real data.
- A push to `staging` runs two builds. Each is small.
- A second Worker to set up once in the Cloudflare dashboard (not in the repo).

## Alternatives rejected
- Check Spanish changes on `es.robdev.uk` after release: the owner cannot check by hand first, which is the point of staging.
- One test site that can show any language (a language switch): the sites are separate builds with separate data, so it
  would be a new mechanism, and it would not test the real per-language build.
- A Spanish site from a `staging-es` branch: a second preview branch to keep in step with `main` (0017) for no gain.
