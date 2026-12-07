# 0001: Scoring rules

Status: accepted

## Decision
Points are earned per correct answer:

| Question | Points |
|---|---|
| Meaning, language → English | 100 |
| Meaning, English → language | 150 (harder: you must produce the word) |
| Conjugation (any tense) | 100 |

- A missing accent still counts as **correct, full points**. The "nearly" warning stays but carries no penalty.
- A wrong answer, "I don't know" and skipping earn **0**. There is **no penalty** (points never go down).
- "Count as correct" (the user overrides the marking) earns the points the answer would have earned.
- The scoreboard has two periods: **all-time** and **weekly**.
- **Per-card daily cap.** Within one UTC day, the same card (verb + mode + direction + tense) pays full points for
  its first **3** correct answers and **10%** after that (100 becomes 10, 150 becomes 15). The server counts from the
  answers log. It was built last, in its own commit, so it is easy to review and revert. Reverting it only changes
  future answers: the log stores the points actually awarded, so existing totals and `rebuild-scores.sql` stay right.

## Why
Simple numbers a player can predict. English → language is harder, so it pays 50% more. Never subtracting points
keeps the game friendly and avoids people steering clear of hard cards.

## Rejected
- Higher points for conjugation: the owner chose 100.
- Penalties for wrong answers.
- Half points for a missing accent.
