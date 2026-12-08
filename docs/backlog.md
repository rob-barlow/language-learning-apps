# Backlog

Things to do, newest ideas at the bottom of each section. One line each; when an item grows into real work, give it a
spec in `specs/` (and a decision in `decisions/` if it settles something) and link it here. Delete items when done:
git history keeps them.

Size: S = under a day, M = a few days, L = a week or more, XL = a project. Notes in brackets are my first read, not a plan.

## Bugs

- (none recorded yet)

## To do

- Check a real answer report end to end: report from the site, then `node tools/reports/review.mjs list --remote`.
  Then mark answer-feedback step 5 and versus-game step 8 as deployed in their specs.

### Quiz and word lists
- Choose a band of verbs, e.g. 100-500 (the top 500 without the top 100). [S-M. The deck is limited by "top N"
  now; a start and an end is a small change plus a picker.]
- Accept minor typos (e.g. "rember" for "remember"). [M: the code is small, the care is in the rules. The marking is
  one file (`src/lib/grade.js`) and already has a "nearly" result for missing accents, so a typo could be another
  "nearly". The hard part is not accepting wrong answers: in conjugation mode one letter IS the answer ("mange" vs
  "manges"), so typos would be for meaning cards only; short words need a stricter rule (an edit of 1 only from
  about 5 letters, none for 3-letter words like "go"/"do"); and 1v1 must use the same rules for both players.
  Needs a decision on how forgiving to be, then a good set of tests of near-miss pairs that must and must not pass.]
- Tips when a conjugation is wrong: show the table for the correct tense. [M. Needs the tense table from the verb
  data and a good place in the marking screen. Spanish and Italian data is generated, so check the tool.]
- Top 1000 nouns, other word types and modes. [XL. New data pipeline per type and language, new card kinds, new
  scoring keys, new API validation. Do verbs-only languages first; spec it before starting.]

### 1v1
- Tell the other player when someone leaves. [M. Today a leaver just stops scoring (spec "Disconnects"). Needs the
  Match to see a socket close, wait a few seconds so a reconnect doesn't count, then send a message. Not hard, but
  decide whether leaving should forfeit.]
- A restart (rematch) button once the game is done. [M. Needs a new match with the same two players: the host's
  create endpoint plus a way to tell the other player, or a rematch request in the old Match before it cleans up.]
- Ready-up before the race starts. [M. A new phase in the Match state machine.]
- Time limit options (1 minute, infinite). [M. Infinite needs a different way to end: first to N, or someone quits.]
- Handicaps: different points-to-win per player. [M. Rules are in the pure game code, so testable; UI and spec needed.]
- After the game, see what each player answered (both lists, side by side). [M for your own answers: the browser
  has them. L for the opponent's: the server only receives right/wrong today, so the typed text would have to be
  sent and relayed. Decide whether that is fine privacy-wise, and whether to show it only after the match.]
- Guests can play 1v1. [L, and risky. The API trusts the signed-in session; guests need a temporary identity,
  and the one-match-per-host and report limits rely on it. Needs a decision.]
- Different languages in 1v1. [M-L. Today a match has one language and each site serves one. Needs the site to
  offer a language picker or both players on one site.]
- Public games anyone can join, alongside private ones. [L. A lobby list, listing and expiry rules, and abuse
  handling. Do ready-up and join-by-code first.]
- Better look for the race, e.g. two wizards instead of a moving bar. [M, mostly art.]

### Site-wide
- Make the site look less sterile: colours. [M. Do it once through the CSS variables, check all three sites.]
- Better streak display, e.g. an animation. [S-M.]
- More languages: Welsh, Hindi, German. [L each. German is the easiest (verbecc and spaCy cover it). Welsh and Hindi
  need a verb data source and a conjugation approach; Hindi also needs a script/keyboard decision.]
- Gamification: a customisable character, points that can be spent. [XL, and the one that needs a decision first.
  Spending points clashes with points being the scoreboard score (decisions 0001 and 0004): it needs a separate
  "coins" balance. Also needs art and an API for owned items.]

## Ideas

- The "Later" lists in [answer-feedback](specs/answer-feedback.md) and [versus-game](specs/versus-game.md).
- Spaced-repetition mastery ([decision 0005](decisions/0005-mastery-algorithm-parked.md)).
