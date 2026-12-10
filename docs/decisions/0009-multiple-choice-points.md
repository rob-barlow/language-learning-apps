# 0009: Multiple choice questions pay 50 points

Status: accepted

## Context
The quiz can offer a meaning question as multiple choice (four options) instead of typing. Picking from four is much
easier than typing the answer: a guess is right a quarter of the time. [0001](0001-scoring-rules.md) sets the points
for typed answers (100 into English, 150 out of English, 100 for conjugation).

## Decision
- A **correct multiple choice answer pays 50 points**, whichever way the question goes. Wrong answers and "I don't
  know" still pay 0, and points never go down.
- Only **meaning** questions can be multiple choice. Conjugation is always typed.
- The answers log records how a question was answered (`format`: `typed` or `choice`, migration `0007`).
- The **per-card daily cap** from 0001 applies to multiple choice too, counted separately from typed answers of the
  same card (full pay for the first 3 correct a day, then 10%: 5 points).
- The numbers live in the API (`config.js`, which wins) and in the front end (`src/lib/points.js`); a test in each repo
  pins them.

## Why
Half the typed value for the easiest direction keeps the scoreboard fair: a player who only ever picks from four
options cannot overtake one who types, but still earns steadily. A flat 50 (not 50 and 75) keeps it simple to explain.

## Rejected
- The same points as typing: it would make the easiest way to play the best way to climb the scoreboard.
- Fewer points for the English to language direction too: the owner asked for one number.
- Not counting multiple choice at all: it is real practice, and players who like it would feel ignored.
