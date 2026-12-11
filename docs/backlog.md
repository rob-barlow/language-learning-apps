# Backlog

Things to do, newest ideas at the bottom of each section. One line each; when an item grows into real work, give it a
spec in `specs/` (and a decision in `decisions/` if it settles something) and link it here. Delete items when done:
git history keeps them.

Size: S = under a day, M = a few days, L = a week or more, XL = a project. Notes in brackets are my first read, not a plan.

## Bugs

- (none recorded yet)

## To do

### Quiz and word lists
- Pick exactly which ranks to practise, e.g. 1-15 or 1-17, instead of only the fixed bands (1-100, 101-300, ...). [S-M. Today `settings.bands` is a list of band names and `deck.js` filters by them; this would add a from/to pair (or a single "top N") that works alongside or instead of the bands. Needs a UI that stays simple on a phone, a decision on whether the 1v1 host gets the same choice (the API validates bands and the server deals ranks from them, so it would need a change there), and care that the piles and saved settings from before still load.]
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
- Multiple choice in 1v1 as a grid (2 x 2) rather than a vertical list. [S-M. Easier to reach with a thumb and it keeps the card shorter. The options are one shared component (`Choices.jsx`), so the quiz card changes too, and the layout needs thinking through on a narrow phone, where long options such as "to put down, to place, to ask (a question)" must still fit. Try a few layouts with screenshots before choosing.]
- Better look for the race, e.g. two wizards instead of a moving bar. [M, mostly art.]
- Make 1v1 its own page instead of a modal. [M. Today it is a `<dialog>` opened from the header (`Versus.jsx`), with the
  address bar following `?match=CODE`. A page would give the race the whole screen, a real back button and a link that
  is just the page. Needs a small router or a second entry point per site, moving the dialog-only behaviour (Esc and
  outside-click guards, the leave confirmation) to page navigation, and care that all three sites stay in step.]

### Site-wide
- Prioritise phones: test on a real phone and improve the phone UI. [M to start, then ongoing. Check every screen on a narrow screen and a touch device: the header buttons, the settings grid, the 1v1 dialog and race, the conjugation tables, the options and keyboards (the on-screen keyboard covering the answer box, auto-capitalisation and autocorrect on the answer field). Decide the sizes to test (for example 360 and 390 px wide) and set up a quick way to try the dev site from a phone on the same network. Related: the grid options, 1v1 as its own page.]
- Make the site look less sterile: colours. [M. Do it once through the CSS variables, check all three sites.]
- Best streak saved to the account, so it carries across visits and devices. [S-M. The score line now shows this visit's best streak (not saved). Saving needs a field on the user's record in the API, a migration, and the API raising it when a longer streak is reported or worked out from the answers log (decision 0002); the server should decide it, as it does points. Fits with the progress-tracking item.]
- More languages: Welsh, German, and Hindi (in progress, see [hindi spec](specs/hindi.md)). [L each. German is the easiest (verbecc and spaCy cover it). Welsh and Hindi
  need a verb data source and a conjugation approach; Hindi also needs a script/keyboard decision.]
- A good way to track progress and knowledge: what you know, what you are learning, how it changes over time. [L, and it needs design first. Today there are three piles per verb and a points total; nothing shows growth, weak spots or time. The answers log already records every answer (decision 0002), so history can be built from it without new collection. Questions to settle: what counts as "knowing" a verb (this is the parked mastery decision, [0005](decisions/0005-mastery-algorithm-parked.md)), per verb, per tense and per question type; a progress page (charts over time, strongest and weakest verbs and tenses, streak calendar); and whether it works signed out (browser only) or only with an account.]
- More games, fun ones, for one player and for two or more. [XL as a theme: each game is its own M. One player ideas: a timed challenge, survival (lives, questions get harder), matching pairs, a verb ladder. Two player ideas besides the race: take turns, a team challenge. The 1v1 rooms (invite link, ready-up, rematch, head-to-head record) and the shared cards (`cardFromDeal`, `choiceOptions`) can be reused, so the first step is to pick two or three games and spec them in `specs/`. Related: the race's look and the gamification item below.]
- Gamification: a customisable character, points that can be spent. [XL, and the one that needs a decision first.
  Spending points clashes with points being the scoreboard score (decisions 0001 and 0004): it needs a separate
  "coins" balance. Also needs art and an API for owned items.]

## Ideas

- The "Later" lists in [answer-feedback](specs/answer-feedback.md) and [versus-game](specs/versus-game.md).
- Spaced-repetition mastery ([decision 0005](decisions/0005-mastery-algorithm-parked.md)).
