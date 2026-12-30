# 0017: After a feature reaches `main`, merge `main` into `staging`; reset only to drop experiments

Status: accepted. Clarifies the "brought back in line with `main`" bullet of [0016](0016-feature-branches-through-staging.md); the rest of 0016 stands.

## Context
A feature goes into `staging` with one merge commit and into `main` with another (the pull request). The code is the same
but the two histories differ by a merge commit, so `staging` is never a fast-forward of `main`. 0016 said `staging` is
brought back in line "normally by merging `main` into `staging`", but the summary in `CLAUDE.md` read as if every merge
needed a reset, which is a force push that needs the owner's say-so each time.

## Decision
- After a feature is merged into `main`, merge `main` into `staging` and push normally. This is routine, needs no force
  push, and Claude does it when the feature lands (or when the owner asks). The two branches then hold the same code.
- Reset `staging` to `main` with `git push --force-with-lease` only to throw away something that was tried there and
  dropped, or when `staging` has gone confusing. A force push is still done only when the owner asks.
- Docs-only commits pushed straight to `main` (see 0016) do not need a merge into `staging`. They change nothing on the
  sites and reach `staging` with the next release merge.
- Unchanged: the feature branch, never `staging`, merges into `main`.

## Consequences
- No force pushes in the normal flow, so nothing on `staging` is lost by accident.
- `staging` collects a "Merge main into staging" commit per release. It is a preview branch, so that history does not matter.

## Alternatives rejected
- Reset `staging` after every release: a force push each time, for no change in the code.
- Squash-merge the pull requests: `staging` would still hold the original commits, so it would not remove the drift.
- Deploy the test site from any named branch (a CI change): no shared branch to drift, but more work than one tester needs.
