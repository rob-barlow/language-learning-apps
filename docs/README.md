# Docs

- `decisions/`: why things are the way they are, one short file each (highest number = newest decision).
- `specs/`: plans for features, written before the code and kept up to date.

- [`backlog.md`](backlog.md): bugs, to-dos and ideas not yet specced.

| Decision | Topic |
|---|---|
| [0001](decisions/0001-scoring-rules.md) | How many points an answer is worth |
| [0002](decisions/0002-answer-event-log.md) | Store every answer as an event; the server computes points |
| [0003](decisions/0003-opt-in-display-names.md) | Public display names, opt-in |
| [0004](decisions/0004-anti-cheating.md) | How far we go to stop faked answers |
| [0005](decisions/0005-mastery-algorithm-parked.md) | Spaced-repetition mastery is a later project; piles stay (superseded by 0011) |
| [0006](decisions/0006-versus-realtime-architecture.md) | 1v1 games: one Durable Object per match, over WebSockets, in the API Worker |
| [0007](decisions/0007-versus-rules-and-trust.md) | 1v1 rules, invite links, and trusting the browser's marking |
| [0008](decisions/0008-answer-reports-and-extra-answers.md) | Reporting wrongly marked answers; reviewed extras kept in a data file |
| [0011](decisions/0011-knowledge-levels-and-guided-practice.md) | Knowledge levels from answer history, "I already know this", guided practice; replaces the piles |
| [0019](decisions/0019-secure-level-and-cold-answers.md) | A Secure level between Known and Mastered, earned by "cold" English -> language answers on separate days |
| [0012](decisions/0012-groups-shown-two-hundreds-ahead.md) | "View all" shows the groups up to two hundreds ahead, the farthest greyed out |
| [0014](decisions/0014-missing-accents-shown-as-correct.md) | A missing accent is shown as correct, in green, with a reminder |
| [0015](decisions/0015-restyle-french-blue-pressed-cards.md) | One look for all sites: French blue, dark first, pressed cards, bundled fonts |

| Spec | Status |
|---|---|
| [scoreboard](specs/scoreboard.md) | Approved; built and deployed, including the per-card daily cap |
| [versus-game](specs/versus-game.md) | Built and deployed; step 8 (one unfinished match per host) built, not yet deployed |
| [vocab-test](specs/vocab-test.md) | Built: test a block or group in four stages, each unlocked by a perfect score |
| [answer-feedback](specs/answer-feedback.md) | Proposed: report a wrongly marked answer, reviewed into extra accepted answers |
