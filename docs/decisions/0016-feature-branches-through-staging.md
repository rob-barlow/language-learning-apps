# 0016: Each feature gets its own branch; the feature branch (not `staging`) is what merges to `main`

Status: accepted. Supersedes the "flow for code" bullet of 0013; the rest of 0013 (the test site, its host, French only) still stands.

## Context
0013 had work go straight onto `staging`, then a pull request from `staging` into `main`. That ships everything on
`staging` at once. If feature A has been checked but feature B is half-tested, merging `staging` releases both, and a
merge can't easily be taken back out.

## Decision
- Every feature or fix is a branch off `main` (`feature/<short-name>`).
- To try it, merge the feature branch into `staging` and push. The push deploys `test.fr.robdev.uk` (as in 0013). The
  owner checks it there by hand.
- When the owner is happy, the **feature branch** is merged into `main` by pull request (the owner merges it, from the
  GitHub app if they like). That deploys production. `staging` is never merged into `main`.
- `staging` is a place to preview work, not a gate everything has to pass through. After a feature lands (or is dropped),
  `staging` is brought back in line with `main`: normally by merging `main` into `staging`; when it holds abandoned
  experiments, by resetting it to `main` with `git push --force-with-lease`. A force push is done only when the owner asks.
- The tests (`npm test`) run on the feature branch before the pull request to `main`, not while iterating.
- Pushing to `main` (this clarifies 0013, which left it open): Claude pushes to `main` only a commit that touches nothing
  outside `docs/`, `CLAUDE.md` and the READMEs, and only when the owner asks. Anything else reaches `main` by pull
  request from a feature branch, which the owner merges.
- Docs that describe a feature (its spec, its decision) go on that feature branch so they reach `main` with it. Other
  docs (backlog, notes, a decision not tied to a branch) go straight to `main` under the rule above.
- Docs-only pushes (and changes under `.claude/`) do not redeploy. Each Worker connected to this repo in Cloudflare has
  Build watch paths with this exclude list: `node_modules/**,.git/,docs/**,.claude/**,*.md,**/*.md`. It is a dashboard
  setting, not in the repo, so it must be set on every connected Worker (French production and staging, home
  production and staging, and Italian and Spanish if connected). An exclude list, not an include list, so an unexpected new file type errs towards a redeploy.
- Small fixes may skip the ceremony: still a branch and a pull request, but checked quickly on `staging`.

## Consequences
- Only checked features reach `main`, and features are released one at a time.
- Several features can sit on `staging` together, but then the test site shows the mix; if one misbehaves it can be hard
  to tell which. Reset `staging` to `main` between batches to keep it clear.
- One more branch per change than before. That is the cost of releasing features separately.
- Unchanged from 0013: the test site is French only, and it talks to the production API and database (the API and `auth`
  repos have no staging for now), so scores and games played there are real data. API changes can't be tried safely yet.

## Alternatives rejected
- Keep 0013's flow (work on `staging`, pull request `staging` into `main`): releases everything on `staging` together.
- Cloudflare preview URLs for each branch: they are on `workers.dev`, so sign-in and the API's CORS check fail (see 0013).
- Staging for the API and `auth` repos now: not needed yet; the backlog item for a staging API stays open.
