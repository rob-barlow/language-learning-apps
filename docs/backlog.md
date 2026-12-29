# Backlog

Things to do, newest ideas at the bottom of each section. One line each; when an item grows into real work, give it a
spec in `specs/` (and a decision in `decisions/` if it settles something) and link it here. Delete items when done:
git history keeps them.

Size: S = under a day, M = a few days, L = a week or more, XL = a project. Notes in brackets are my first read, not a plan.

## Bugs

- (none recorded yet)

## To do

### Quiz and word lists
- **Multiple choice: the wrong options come from the other verbs in the session, and keep changing.** BUILT: a sitting
  (a block, a group, "Practise next", a vocab test) draws the three wrong options from its own other verbs, and a verb is
  not offered with the options it had last time when the session allows; with too few other verbs the rest come from the
  ranks as before. Free practice draws from the verbs of the selection; the 1v1 race is unchanged (options dealt by seed).
  Original wording: [M, the owner's next item] Today `choiceOptions` (`src/lib/card.js`) draws the three wrong options at random from the top N ranks of
  the selection, so a player can start to recognise the set of options ("the one that is not the others") and answer by
  shape instead of learning the word. Change it so that, in a practice session or a block, the wrong options are the
  *other verbs of that session* (the ones being asked now), and they are different each time the same verb comes up, so
  no fixed set of four builds up. Still never offer a verb that shares a meaning with the right answer (the existing
  `clash` check), and fall back to nearby ranks when the session has too few other verbs (a block of 10 has 9, a
  one-verb range has none). Open: what a free-practice session is (the selection's whole pool, as now?), whether a
  verb already answered in the session stays eligible as a wrong option, and the seeded draw that the 1v1 race uses to
  deal both players the same options. Needs tests (options come from the session, change between asks, never clash).
- **A missing accent shows as correct (green), with a small tip.** BUILT ([decision 0014](decisions/0014-missing-accents-shown-as-correct.md)):
  "Correct!" in green with the right spelling and "Remember the accents" under it; scoring unchanged. Still open: whether
  a one-letter typo (decision 0010) should go green too (it stays amber for now).
- **Mix up the order in "Practise next" so it is less predictable.** PARTLY BUILT: a sitting now asks its verbs in a
  shuffled order (the plan was in rank order on ties, so it ran 141, 142, 143...), and a wrong answer comes back after a
  random 3-6 cards (`askingOrder`, `requeueGap` in `lib/sitting.js`; spec K8). The owner tried it on staging and it is
  good. Original wording: [M] The owner finds it boring and easy to predict. Rework the card choice (K8: due reviews, then
  weakest, then new in rank order) with some shuffling: interleave reviews and new verbs, vary the question types, avoid
  the same verb or the same pattern twice in a row, while keeping the ladder and the due order roughly right. Needs tests
  that the order still covers what is due.
  - Left, LOW PRIORITY: **which verbs get in.** (A) pick the weak verbs by a weighted random draw, lowest scores most
    likely, with a `random` argument for tests; when more verbs are due than fit, draw by how overdue they are. On its own
    it changes little: the weak pool is the unfinished verbs of one 10-verb block and a sitting has 15 slots, so nearly
    all get in. (D) so pair it with a few slots (2 or 3) for Learning or Familiar verbs from earlier blocks. The plan also
    feeds the path-page preview, so a random plan must be seeded (today plus the answer history) to stay stable.
    (F) pick the 5 new verbs from the next 10-15 unseen ranks, not strictly in rank order. (E) now and then ask a verb one
    rung off its usual one, or a different kind of question.
- **A review that goes straight from English into the language.** [S-M] The owner wants this: a normal review often asks
  language to English first, which reminds the player of the word before they have to recall it. Cause: `startRung`
  (`src/lib/sitting.js`) starts only a verb shown as Known or Mastered at English to language, typed. A Familiar verb starts
  at typed language to English, and so does a Known one unseen for 30 days (it shows as Familiar); the English to language
  question then follows in the same sitting, with the word fresh in mind. Open: a separate review button or a change to
  every due review in "Practise next"; which levels it covers (Learning too?); and what a miss does (dropping to language
  to English shows the word, so perhaps ask it the same way again later). Related: the "Practise next" order item above.
- Top 1000 nouns, other word types and modes. [XL. New data pipeline per type and language, new card kinds, new
  scoring keys, new API validation. Do verbs-only languages first; spec it before starting.]
- A different way to show the "also" data. [S-M] Today `Feedback.jsx` prints `also` as one plain grey line under the
  meaning after a meaning answer ("je suis désolé: I'm sorry"), and `lib/text.js` also accepts the English part after the
  colon as a correct answer. It is easy to miss and does not say what it is. Try other treatments (a labelled "Also:" or
  "Phrase:" row, the French phrase set apart from its English, a small chip) and look at a few on screen before choosing.
  Manual test data: verb #137 *désoler* ("to sadden, to upset", also "je suis désolé: I'm sorry"; French site, rank 137,
  tier 500). Check `also` entries without a colon too, and the same change on the Italian and Spanish sites.

### 1v1
- Pick exact ranks in 1v1 too (the quiz has a Custom range, e.g. 1-17). [M. The API validates `bands` and the server deals ranks from them, so it needs a `custom` field in the match settings, its validation, `ranksIn`, and the host's setup screen.]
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
- Prioritise phones: test on a real phone and improve the phone UI. [M to start, then ongoing. Check every screen on a narrow screen and a touch device: the header buttons, the settings grid, the 1v1 dialog and race, the conjugation tables, the options and keyboards (the on-screen keyboard covering the answer box, auto-capitalisation and autocorrect on the answer field). Decide the sizes to test (for example 360 and 390 px wide) and set up a quick way to try the dev site from a phone on the same network. Related: the grid options, 1v1 as its own page.] The owner raised it again (2026-12-19): improve the UX for phone users generally.
- Improve the sign-in page UI on phones. [S. The page is served by the `auth` repo (inline HTML and CSS in `src/index.js`), not
  by this one, and every site shares it, so one change covers them all. Check both steps (Google or email, then the emailed
  code) at 360 and 390 px wide with the on-screen keyboard open. Related: the phone item above.]
- Make this into a mobile app, in the app stores (Apple and Google Play). [L, needs a spec first] The owner wants it in the store (2026-12-24), so an
  installable site (PWA) alone is not enough. Likely route: wrap the existing sites, for example with Capacitor, rather than a
  native rewrite (XL). It must work offline: the verb data ships in the app, and answers given offline are kept and sent
  later (scoreboard and 1v1 need a connection). To discuss when this is picked up: one app per language (the owner leans
  this way, thinking a single app would be too big) or one app with a language picker; the verb data is small today (fr, it and es together about 2.5 MB, 0.5 MB compressed), but nouns or audio would add to it;
  weigh too that stores may reject near-identical apps as spam. Known hurdles: Google blocks sign-in inside embedded web views, and the session is a cookie on `.robdev.uk`, so
  sign-in needs the system browser and a way back into the app; Apple expects a privacy-friendly login beside Google (such
  as Sign in with Apple), account deletion inside the app, and more than a plain copy of a website; iOS builds need a Mac or
  a cloud build service; store accounts cost money. Check the current store rules when writing the spec. Do the phone UI
  and sign-in page items above first: the app reuses those screens.
- A short "how to use this app" helper, with the owner's recommended way of learning. [S-M. A help button or a first-visit panel: what the modes, piles, bands and custom range are for, how points and the streak work, and a suggested routine (the owner will supply the method; write it as plain steps). Same text on all sites with the language name filled in, kept short enough to read on a phone. Open: where it lives (a header button, a dialog, or a page), and whether to show it once to new visitors.]
- Context on vocabulary: how many words you need for general conversation, and other figures and facts. [S for the text, M for the numbers. Short facts shown in the app (for example how many of the most common words cover everyday speech, and what a level of vocabulary lets you do), each with a source, since figures vary by language and study. Needs research and a decision on where they appear (the helper above, the progress page, tips next to the word bands). Later, with progress tracking, turn it into a percentage: how much of everyday conversation the words you know would cover. That needs a word-frequency source per language (the Tatoeba rank counts could give coverage for verbs; other word types need the nouns item) and care to say what the figure means and does not mean.]
- Speed up and optimise the site. [M, measure first] Find where it is slow and fix the worst: bundle size and first load (the verb data and the level code), the work done on each answer (levels and blocks are rebuilt from the whole history), the path page with 1000 verbs, and the API round trips on sign-in. Start with numbers (a build size report, a Lighthouse run on a phone-sized screen) so the work goes where it pays.
- Rework the layout and make the whole site simpler. [L, needs a plan first] The owner wants fewer buttons and fewer
  places to look, across all pages. First idea: rename "1v1" to "Games", opening a page that lists every game (1v1 race
  first, more to come), as the path page lists groups. Before building, walk every screen, say what each one is for, and
  decide the menu (Home, Practice, Games, ...) in a short spec; this also settles K22 (the Home page's name) and the
  phone-UI and "1v1 as its own page" items. Do it in small steps, one page at a time, checking all sites.
  Chosen with the owner (previews tried): one menu, **Learn, Games, Scoreboard, Free practice, Sign in**. On a wide screen
  it is a top bar across the window; on a narrow one a menu button (burger) with a dropdown. Steps: (1) BUILT: the menu,
  `#/games` with the 1v1 race, "Home" renamed "Learn" (settles K22); (2) BUILT: the Scoreboard as a page
  (`#/scoreboard`), not a popup; (3) simplify Learn (Free practice is already in the menu, so drop its box) and the
  practice screen; (4) later, maybe: more games on the Games page, and 1v1 as a page (a separate item above).
- Graphs for fun progression viewing, on a new **Progress** page in the menu. BUILT (`#/progress`, `components/Progress/`,
  `lib/progress.js`): the tiles, both weekly charts, the level bar and the calendar. The history only says which verbs were
  practised each day, so the tiles and calendar count verbs, not answers. Still to do: a table view of the weekly charts
  for screen readers, and a check on a long real history (speed). Original wording: [M] Previews tried and chosen by the owner:
  (E) a row of headline tiles: verbs known, verbs Familiar or better (each with "+N this week"), the current and best
  streak, and answers this week (not the percentage right, which the owner does not want); (A) a two-line chart of
  verbs Familiar-or-better and Known-or-better by week; (B) columns of new Known verbs per week, this week highlighted;
  (C) one bar of all 1,000 verbs by level with the counts; (D) a practice calendar, a square per day shaded by answers.
  The history digest from K4 (one row per verb, tier and UTC day) already has the data, so no API change is needed. A and
  B need the levels as they were at the end of each past week, by replaying the digest up to that date (the level code
  takes `today` as an argument); check the speed on a long history. Plain SVG, no chart library, one blue ramp, light and
  dark mode, a table view for screen readers, checked on a phone. Fits with K11 and K12.
- Profile dropdown and dark/light switch. BUILT (`Profile.jsx`, `ThemeSwitch.jsx`, `lib/theme.js`): the signed-in name at the end of
  the menu bar opens a dropdown (as wide as the name) with Sign out; on a narrow screen the name and Sign out sit at the bottom
  of the menu list. Signed out it is a plain Sign in link. The dark/light switch (sun and moon, two choices only) sits in the
  top right corner of the bar on a wide screen and in the menu list on a phone (one component rendered in both places, shared state). The theme starts from the device and is kept in this browser; a script in
  `index.html` sets it before first paint. The title's tagline is hidden between 800 and 1129 px so the bar
  stays on one row. Still to do: the switch on the language picker page (`site/`), and a check of every page and chart in
  both themes on all sites and on a real phone.
- Friends: a way to add other players as friends. [L, "possibly", needs a decision first] Ideas: see friends' progress
  or a friends-only scoreboard, invite a friend straight to a 1v1 race. Needs an API table and routes, a way to find
  someone without exposing account names or emails (only the opt-in display name is public, or a friend code), requests
  that the other player accepts, and blocking. Related: the 1v1 rooms and public games.
- A chat bot (practise conversation, ask about a word). [L-XL, many decisions to come] It must not be able to cost the
  owner much money: a hard spending cap at the provider, a daily limit per user and overall enforced in the API, signed-in
  users only, short replies and a small context, and it switches itself off when the budget is spent. Open: what it is
  for, which model, where it lives, how replies are checked for language level. Write a spec and a decision first.
- Make the site look less sterile: colours. DONE for the main screens (decision 0015, commits 0f14d5c and 267c7bf). STILL TO CHECK by eye, on each of the four sites and in dark and light: Italian, Spanish and Hindi, the 1v1 screens and dialogs, signed-in pages (menu name, Scoreboard name form), the vocab test and its results, a real phone. Fix any leftovers in `src/style.css` only.
- Best streak saved to the account, so it carries across visits and devices. [S-M. The score line now shows this visit's best streak (not saved). Saving needs a field on the user's record in the API, a migration, and the API raising it when a longer streak is reported or worked out from the answers log (decision 0002); the server should decide it, as it does points. Fits with the progress-tracking item.]
- Conjugation practice as its own page (like the path and free practice), instead of a mode inside the Settings. [M. It never feeds the knowledge levels (meaning questions only), so a page of its own with its own settings (tenses, the regular-verb tables) would stop "Mode" and the Guided box needing special cases in the Settings.]
- Streak fire: change colour as the streak grows, instead of changing size. [S. Pick the colour steps and the streak counts they start at; check contrast in light and dark mode.]
- More languages: Welsh, German, and Hindi (in progress, see [hindi spec](specs/hindi.md)). [L each. German is the easiest (verbecc and spaCy cover it). Welsh and Hindi
  need a verb data source and a conjugation approach; Hindi also needs a script/keyboard decision.]
- Chinese (Mandarin) with pinyin. [L-XL] Verbs do not conjugate, so the quiz is about meanings; it needs a frequency
  list, characters shown with pinyin, a decision on typing (pinyin with or without tone marks or numbers, and how lenient
  to be about tones, like the accent rule), and fonts. A good test of how language-specific the code still is.
- **Knowledge tracking and guided learning (the owner's top priority).** Know how well each verb is known, and teach in
  rank order: blocks of 10 ranks (1-10, 11-20, ...) with progress bars, only a window of them visible; rethink the piles;
  maybe player-made lists. [XL as a theme; refined into tickets K1-K13 in [knowledge-tracking](specs/knowledge-tracking.md).
  Do in this order:]
  - K1. ~~Decide what "knowing a verb" means~~ DONE: [decision 0011](decisions/0011-knowledge-levels-and-guided-practice.md) (supersedes 0005).
  - K2. ~~Decide where knowledge is computed and kept~~ DONE (0011): the browser computes from an API digest.
  - K3. ~~The knowledge function~~ DONE: `src/lib/knowledge.js`, constants in `knowledgeSettings.js`.
  - K4. BUILT (not yet shown anywhere): keep and serve the history: UTC-day digest endpoint, `answers.correction` column, claims and `history_import` tables, local history when signed out, first sign-in upload. [M-L]
  - K5. ~~Turn the old piles into starting levels~~ DROPPED (0011): piles are not converted.
  - K6. BUILT: the roadmap UI (option A chosen: list of blocks, plain bars, a Practise button on every row): blocks of 10, a window around the current block. [M]
  - K6a. BUILT: "Your path", the page each language site opens on, with the roadmap as its main part; practice is a second page. [M]
  - K7. BUILT (with K6 and K8): tap a block to practise it, and "Practise next". [S-M]
  - K8. BUILT: smarter card choice ("Practise next" sittings, the question ladder, the Guided box). [M-L]
  - K9. BUILT: the piles, the pile filter and "Reset all progress" are gone; "Hide verbs I know" and "I already know this" (on the card) replace them. [S-M]
  - K11. One verb in detail: level, question types, last seen, next due. [S-M] The owner also wants a way to look at
    each verb and see how well it is known: from a block or group page, press a verb to open it (its meanings, level,
    how it was answered, last seen, next due). Verb levels are not shown anywhere since K23, so this brings them back.
  - K12. Overall figures ("you know N of the top 1000"), feeding the vocabulary-context item below. [S]
  - K13. Checks across the change: tests per part, a phone pass, points and 1v1 untouched. [with each ticket]
  - K14. BUILT: home page ("Your path") changes the owner asked for, after trying K6/K8. [S-M]. Choices: the row toggles its verbs (one block open at a time, the current one included), the window (block before, current, two ahead) stays the default, no line for the blocks before, and "View all" lists dropdown groups of 100 ranks with an overall percentage, "Vocab", and a claim is final (no Undo in the app).
    - Make the whole row clickable, not just the arrow.
    - Rename the "Verbs" title to something else, probably "Vocab" (lessons may be added later, so the name should leave room for them).
    - Show progress on the quiz screen too, so improvement is visible while practising.
    - Take "I know this" off the home page (it stays elsewhere, see K9).
    - Show only one path on the home page; every other path collapsed.
    - Look into the bars counting Known as 100%: when every verb in a path is Known the bar should read 100%, and Mastered should add nothing more (today the score runs New 0 to Mastered 100, so Known is 85).
    - Stop showing "claimed" to the player: after "I already know this" the verb simply shows as Known (no hollow marker, no "Marked as known", no "N of them claimed"). Needs decision 0011 amended (section 4 and K12 use the claimed marker); claims stay stored so Undo and the level rules still work, but how to undo with no marker needs deciding.
  - K15. BUILT: a Practise button on each group of 100 in the "View all" list. [S-M] It starts a sitting (decided with the owner) limited to that group's verbs and as big as the group (up to 100): due reviews first, then every other unfinished verb, weakest first, then all the new ones in rank order, always guided; the player leaves when they like. The button is left out when the group has nothing due and no new verb to start. Address: `#/practice/next/101-200`.
  - K16. Milestones and unlocking the next hundred. [M-L; needs a decision first] **Part 1 BUILT, [decision 0012](decisions/0012-groups-shown-two-hundreds-ahead.md):** "View all" shows every group before the current one, the current, the next, and the one after greyed out (working on 301-400 shows 1-600 with 501-600 greyed out). It follows the frontier, so it is not decay-resistant and there is no 70% rule yet. Still to do: the rest below.
    - Milestones: mark reaching a goal (for example the first 100 verbs, or 70% of a hundred), with something visible.
    - Show how many verbs are up for review in total (due now), on the path page.
    - Show only the next hundred verbs; the hundred after that is shown greyed out, and reaching 70% in the current hundred is the only way to unlock it.
    - The unlock must resist decay: once unlocked it stays unlocked, even if verbs later slip to "needs a quick check" or lose a level. The bar percentage can fall again (a typed miss, or decay), so it cannot be worked out from the levels each time: the furthest unlocked group has to be stored (this browser and, signed in, the account: a field or small table in the API), and only ever moves forward.
    - Conflicts with decision 0011, which made the path "recommended, not locked" and rejected a soft lock (section 3). That needs superseding in a new decision, including whether free practice and "Practise next" may still reach locked verbs, and whether "I already know this" counts towards the 70%.
    - Related: K15 (practise a group), the View all list (locked groups would show greyed there too), K12 (overall figures).
  - K17. BUILT: clean-up after the piles. [S] The pile routes, code and tests are gone, `unclaim` and `resetStreak` are gone, and migration `0009` drops the `piles` table (run `npm run db:migrate:remote` in the API repo; it deletes the old pile data for good). Not done: the old `piles` seed in `tools/e2e` (see the next point). What it covered:
    - API: remove the remaining pile routes (`GET/PUT/DELETE /languages/:lang/piles...`, `POST .../piles/import`), `routes/piles.js`, `db/piles.js`, `parsePile` and `parseImportBody` with their tests, and the pile list in `config.js`. Then a migration `0009` that drops the `piles` table. Dropping it destroys the old pile data for good (decision 0011 ignores it and does not convert it), so deploy the route removal first and drop the table after a few weeks, and say plainly before running it on the remote database.
    - Sites: `unclaim` in `useKnowledge.js` and `unclaimVerb` in `api.js` (no Undo in the app any more; keep them if an undo comes back), `resetStreak` in `useQuiz.js`, and the old `piles` seed in `tools/e2e/versus-e2e.mjs`.
    - Old text in `docs/specs/` that mentions piles is history and can stay.
    - `tools/e2e/versus-e2e.mjs` is out of date and was not run: its `open()` waits for `#prompt` on `/`, but `/` is now the path page (since K6a), so it needs to open `#/practice`. It also tests the removed "Reset progress" button (it uses it to test the confirm modal) and expects the sign-in question to list "verbs you sorted". Fix it before relying on it again.
  - K18. BUILT: practising a block is always guided, with no settings on screen. [S] On a block's practice page, remove the Direction and Answer by boxes, the Guided box and the "Vocab / 1-10, from your path / Choose verbs yourself" box. Guided becomes the only way a block is practised (the question ladder, one question per verb per pass), so there is nothing to choose. Free practice keeps all its settings, and it stays reachable from the path page's "Free practice" button (the "Choose verbs yourself" link goes, so check nothing else needs it).
  - K19. BUILT (design in [vocab-test](specs/vocab-test.md): four stages per range, each unlocked by getting every verb right in the one before; answers count towards levels; passes kept on this device only): test your vocab. [M] Original idea: A test for a range such as 1-10 or 1-100 (a block or a group) that goes through each verb once, so a player can check what they know. Open questions: typed or multiple choice (or the ladder's rungs), a score or result screen at the end (which verbs were right and wrong), and whether the answers feed the levels like any other (probably yes: they are real answers, and a test is good evidence), or the test stays separate. Fits next to K15 (Practise on a group) and K18.
  - K20. BUILT: the groups of 100 in "View all" open like the blocks: one at a time. [S] Opening a group closes the open one (today 1-100 and 101-200 can both be open at once). Press the open group to close it, as for blocks.
  - K21. BUILT (decided: the session ends when every verb is right at step 4, and the count is this session only): a limit to a block's practice session, shown as progress. [S-M] A block is now a sitting over exactly its verbs (each starts at the step its level suggests); the crumb shows "N of M verbs at step 4" and a done screen follows. A verb that uses up its 8 attempts also counts as done, so it cannot hold the session up. Before it was built: block practice had no end. Give it one, and show how many of the block's verbs have been answered correctly at step 4 (the top rung of the question ladder: typed English to the language) so the player can see the session filling up and know when it is done. Open questions: does the session end by itself when every verb has reached step 4 (a done screen like the sitting's), or only show the count; does the count mean this session or ever (a verb already typed right at step 4 earlier counts?); and where it is shown (the quiz bar under the crumb, as a second line next to the percentage).
  - K22. Think about what the home page is called. [S, a decision more than work] It is "Home" for now (the page title, the breadcrumb "Home › Vocab 31–40", the "Back to home" button). Other names tried: Roadmap, Your path (the old name; old docs and specs still use it as history). It may change if lessons arrive, since the page would then be more than a list of vocab blocks.
  - K24. BUILT for a block's practice: the progress bar (first built as ten part-filled segments, then one smooth bar at the owner's request) moves a little with each step up the ladder; a right answer adds a step, a wrong one takes one off (never below 0), and a verb is full when it is right at step 4. A verb that starts on a higher step (it is already well known) starts part-filled. Sittings and group sessions still show no bar of their own. Original request: practice progress that moves with every answer. [S-M] The progress shown while practising a block should go up with each correct answer, even when it only moves a verb from step 1 to step 2, and go back down after a wrong answer (never below 0). Today the segment row (K21) only fills when a verb is right at step 4, so a whole session can pass with no visible movement. Idea: count steps instead of verbs, each verb worth 4 (its current step, 0 to 4, so a block of 10 has 40), with a wrong answer dropping a verb a step as the question ladder already does. The bar then fills smoothly; it is still complete when every verb is right at step 4. Open questions: keep the segments (one per verb, each part-filled) or return to a plain bar; and the same for sittings and group sessions, which show no bar of their own now.
  - K23. BUILT as "a page per group" (option B of three tried in previews; in-place cards, option A, were built and dropped): "View all" lists the groups as plain cards (range, bar, percentage, "N of 100 known · N due · you are here"), and pressing one opens `#/group/301-400` (`GroupPage.jsx`): known and due figures, a bar, "Practise this hundred", the four test stages with the next one highlighted, and its blocks (press a block to practise it, a small Test button for each). A greyed-out or too-far group's address shows "not open yet". Home now shows only these cards (the groups of 100 are the default and the only view: the list of blocks around the current one, its verb lists with the level colours and the legend were removed from Home, so verbs' levels are not shown anywhere until K11). Milestone badges (option C) are not built; they belong with the rest of K16. Original wording: Improve the page for the blocks 1-100, 101-200 and so on (the "View all" list of groups of 100). [M, needs a short design first] The owner wants this list to be better than the plain dropdowns it is now. What exactly is still to be decided (ideas: a clearer look for each group, milestones and what is due per group from K16, the group's own page with the Practise and test options from K15 and K19).
- More games, fun ones, for one player and for two or more. [XL as a theme: each game is its own M. One player ideas: a timed challenge, survival (lives, questions get harder), matching pairs, a verb ladder. Two player ideas besides the race: take turns, a team challenge. The 1v1 rooms (invite link, ready-up, rematch, head-to-head record) and the shared cards (`cardFromDeal`, `choiceOptions`) can be reused, so the first step is to pick two or three games and spec them in `specs/`. Related: the race's look and the gamification item below.]
  - A party game in the spirit of Puffer Party (to be discussed with the owner): several players in one room, maybe
    each in a different language. Needs a spec: the rules, how many players, and how mixed languages would share a
    round (the different-languages 1v1 item faces the same question).
- A staging API with its own database, so API changes can be tried before production. [M, low priority for now] The
  test site (`test.fr.robdev.uk`, decision 0013) uses the production build, so it talks to `api.robdev.uk` and the real
  D1 database: scores and games played there are real, and an API change or migration can only be tried live. Add a
  `staging` environment to the API's `wrangler.jsonc` (a separate Worker such as `languages-api-staging` at
  `test.api.robdev.uk`, which gets its own Durable Objects), a separate D1 database (`languages-staging`, migrated like
  the real one), and a staging build mode for the site that sets `VITE_API_URL` to the test API. Check the API's
  `Origin` check and the auth service allow the new hosts (the `.robdev.uk` cookie should cover sign-in). The owner runs
  the Cloudflare steps (create the database, migrate, connect the Worker to the API's `staging` branch). Needs a decision.
- Gamification: a customisable character, points that can be spent. [XL, and the one that needs a decision first.
  Spending points clashes with points being the scoreboard score (decisions 0001 and 0004): it needs a separate
  "coins" balance. Also needs art and an API for owned items.]

## Ideas

- The "Later" lists in [answer-feedback](specs/answer-feedback.md) and [versus-game](specs/versus-game.md).
- Spaced-repetition mastery: now part of the knowledge-tracking tickets above (K1, K3, K8).
