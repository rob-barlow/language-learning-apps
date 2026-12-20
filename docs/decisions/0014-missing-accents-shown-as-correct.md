# 0014: A missing accent is shown as correct, in green, with a reminder

Status: accepted. Supersedes the "nearly warning stays" line in 0001 (the scoring in 0001 is unchanged).

## Context
A missing accent already counts as correct with full points (0001), but the feedback box showed it in amber as
"Nearly — watch the accents". The owner wants a right answer to look right.

## Decision
- An answer that is right except for accents is shown like any right answer: "Correct!", green, with the correct
  spelling, plus a short tip under it: "Remember the accents".
- The grade is still `near` internally, so it can be told apart (the tip, and any later use), and it still counts as
  correct everywhere (`isCorrect`), for points, levels and the 1v1 race.
- A small spelling slip on a meaning question (0010) stays amber, "Nearly — check the spelling", for now.

## Alternatives rejected
- Keeping amber: it made a fully scored answer look like a mistake.
- No tip at all: players would never notice they keep dropping accents.

## Consequences
Only the feedback box changes (`feedbackFor` in `src/lib/grade.js`, `Feedback.jsx`). The 1v1 race shows no per-answer
feedback, so it is unaffected.
