# Backlog

Things to do, newest ideas at the bottom of each section. One line each; when an item grows into real work, give it a
spec in `specs/` (and a decision in `decisions/` if it settles something) and link it here. Delete items when done:
git history keeps them.

Size: S = under a day, M = a few days, L = a week or more, XL = a project. Notes in brackets are my first read, not a plan.

## Bugs

- (none recorded yet)

## To do

### Quiz and word lists
- Accept minor typos (e.g. "rember" for "remember"). [M: the code is small, the care is in the rules. The marking is
  one file (`src/lib/grade.js`) and already has a "nearly" result for missing accents, so a typo could be another
  "nearly". The hard part is not accepting wrong answers: in conjugation mode one letter IS the answer ("mange" vs
  "manges"), so typos would be for meaning cards only; short words need a stricter rule (an edit of 1 only from
  about 5 letters, none for 3-letter words like "go"/"do"); and 1v1 must use the same rules for both players.
  Needs a decision on how forgiving to be, then a good set of tests of near-miss pairs that must and must not pass.]
- Top 1000 nouns, other word types and modes. [XL. New data pipeline per type and language, new card kinds, new
  scoring keys, new API validation. Do verbs-only languages first; spec it before starting.]

### 1v1
- Handicaps: different points-to-win per player. [M. Rules are in the pure game code, so testable; UI and spec needed.]
- Guests can play 1v1. [L, and risky. The API trusts the signed-in session; guests need a temporary identity,
  and the one-match-per-host and report limits rely on it. Needs a decision.]
- Different languages in 1v1. [M-L. Today a match has one language and each site serves one. Needs the site to
  offer a language picker or both players on one site.]
- Public games anyone can join, alongside private ones. [L. A lobby list, listing and expiry rules, and abuse
  handling. Ready-up and join-by-code are done.]
- Better look for the race, e.g. two wizards instead of a moving bar. [M, mostly art.]
- Make 1v1 its own page instead of a modal. [M. Today it is a `<dialog>` opened from the header (`Versus.jsx`), with the
  address bar following `?match=CODE`. A page would give the race the whole screen, a real back button and a link that
  is just the page. Needs a small router or a second entry point per site, moving the dialog-only behaviour (Esc and
  outside-click guards, the leave confirmation) to page navigation, and care that all three sites stay in step.]

### Site-wide
- Make the site look less sterile: colours. [M. Do it once through the CSS variables, check all three sites.]
- Better streak display, e.g. an animation. [S-M.]
- More languages: Welsh, Hindi, German. [L each. German is the easiest (verbecc and spaCy cover it). Welsh and Hindi
  need a verb data source and a conjugation approach; Hindi also needs a script/keyboard decision.]
- A good way to track progress and knowledge: what you know, what you are learning, how it changes over time. [L, and it needs design first. Today there are three piles per verb and a points total; nothing shows growth, weak spots or time. The answers log already records every answer (decision 0002), so history can be built from it without new collection. Questions to settle: what counts as "knowing" a verb (this is the parked mastery decision, [0005](decisions/0005-mastery-algorithm-parked.md)), per verb, per tense and per question type; a progress page (charts over time, strongest and weakest verbs and tenses, streak calendar); and whether it works signed out (browser only) or only with an account.]
- More games, fun ones, for one player and for two or more. [XL as a theme: each game is its own M. One player ideas: a timed challenge, survival (lives, questions get harder), matching pairs, a verb ladder. Two player ideas besides the race: take turns, a team challenge. The 1v1 rooms (invite link, ready-up, rematch, head-to-head record) and the shared cards (`cardFromDeal`, `choiceOptions`) can be reused, so the first step is to pick two or three games and spec them in `specs/`. Related: the race's look and the gamification item below.]
- Gamification: a customisable character, points that can be spent. [XL, and the one that needs a decision first.
  Spending points clashes with points being the scoreboard score (decisions 0001 and 0004): it needs a separate
  "coins" balance. Also needs art and an API for owned items.]

## Ideas

- The "Later" lists in [answer-feedback](specs/answer-feedback.md) and [versus-game](specs/versus-game.md).
- Spaced-repetition mastery ([decision 0005](decisions/0005-mastery-algorithm-parked.md)).
