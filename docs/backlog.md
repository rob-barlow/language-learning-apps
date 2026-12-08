# Backlog

Things to do, newest ideas at the bottom of each section. One line each; when an item grows into real work, give it a
spec in `specs/` (and a decision in `decisions/` if it settles something) and link it here. Delete items when done:
git history keeps them.

Size: S = under a day, M = a few days, L = a week or more, XL = a project. Notes in brackets are my first read, not a plan.

## Bugs

- Scoreboard flickers when you change the mode: the board disappears and "Loading" appears. [S. Keep the old board
  on screen (dimmed) until the new one arrives.]
- Clicking off the 1v1 dialog (the backdrop) leaves the game. [S. Ignore backdrop clicks while a race is running.]
- Pressing Enter on an empty answer should skip the card. [S. Check it doesn't clash with "next card" after marking.]

## To do

- Check a real answer report end to end: report from the site, then `node tools/reports/review.mjs list --remote`.
  Then mark answer-feedback step 5 and versus-game step 8 as deployed in their specs.

### Quiz and word lists
- Choose a band of verbs, e.g. 100-500 (the top 500 without the top 100). [S-M. The deck is limited by "top N"
  now; a start and an end is a small change plus a picker.]
- Add "top 300" to the 100 / 500 / 1000 choices. [S, if the verb lists are already ranked.]
- Tips when a conjugation is wrong: show the table for the correct tense. [M. Needs the tense table from the verb
  data and a good place in the marking screen. Spanish and Italian data is generated, so check the tool.]
- Top 1000 nouns, other word types and modes. [XL. New data pipeline per type and language, new card kinds, new
  scoring keys, new API validation. Do verbs-only languages first; spec it before starting.]

### 1v1
- Tell the other player when someone leaves. [M. Today a leaver just stops scoring (spec "Disconnects"). Needs the
  Match to see a socket close, wait a few seconds so a reconnect doesn't count, then send a message. Not hard, but
  decide whether leaving should forfeit.]
- Join by code as well as by link. [S. The code already exists; add a "Join a match" box.]
- Ready-up before the race starts. [M. A new phase in the Match state machine.]
- Time limit options (1 minute, infinite). [M. Infinite needs a different way to end: first to N, or someone quits.]
- Handicaps: different points-to-win per player. [M. Rules are in the pure game code, so testable; UI and spec needed.]
- Review my answers at the end of the game. [M. The browser has them; no server change needed unless you want them
  stored.]
- Top 500 as a deck option for 1v1. [S. Check the API's validation of the deck choice.]
- Guests can play 1v1. [L, and risky. The API trusts the signed-in session; guests need a temporary identity,
  and the one-match-per-host and report limits rely on it. Needs a decision.]
- Different languages in 1v1. [M-L. Today a match has one language and each site serves one. Needs the site to
  offer a language picker or both players on one site.]
- Public games anyone can join, alongside private ones. [L. A lobby list, listing and expiry rules, and abuse
  handling. Do ready-up and join-by-code first.]
- Better look for the race, e.g. two wizards instead of a moving bar. [M, mostly art.]

### Site-wide
- Replace every `confirm()`/`alert()` with a modal (reset progress, points transfer, 1v1 leave warning).
  [S-M. Found in App.jsx, useProgress.js and Versus.jsx. One shared confirm dialog component.]
- Make the site look less sterile: colours. [M. Do it once through the CSS variables, check all three sites.]
- Better streak display, e.g. an animation. [S-M.]
- A central page that lists all the language sites. [S. A tiny static Worker or page; decide the domain.]
- More languages: Welsh, Hindi, German. [L each. German is the easiest (verbecc and spaCy cover it). Welsh and Hindi
  need a verb data source and a conjugation approach; Hindi also needs a script/keyboard decision. Do the central
  page first.]
- Gamification: a customisable character, points that can be spent. [XL, and the one that needs a decision first.
  Spending points clashes with points being the scoreboard score (decisions 0001 and 0004): it needs a separate
  "coins" balance. Also needs art and an API for owned items.]

## Ideas

- The "Later" lists in [answer-feedback](specs/answer-feedback.md) and [versus-game](specs/versus-game.md).
- Spaced-repetition mastery ([decision 0005](decisions/0005-mastery-algorithm-parked.md)).
