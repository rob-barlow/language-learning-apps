# Docs

- `decisions/`: why things are the way they are, one short file each (highest number = newest decision).
- `specs/`: plans for features, written before the code and kept up to date.

| Decision | Topic |
|---|---|
| [0001](decisions/0001-scoring-rules.md) | How many points an answer is worth |
| [0002](decisions/0002-answer-event-log.md) | Store every answer as an event; the server computes points |
| [0003](decisions/0003-opt-in-display-names.md) | Public display names, opt-in |
| [0004](decisions/0004-anti-cheating.md) | How far we go to stop faked answers |
| [0005](decisions/0005-mastery-algorithm-parked.md) | Spaced-repetition mastery is a later project; piles stay |

| Spec | Status |
|---|---|
| [scoreboard](specs/scoreboard.md) | Approved; steps 1-7 built and deployed, daily cap built and awaiting deploy |
