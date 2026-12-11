# Spec: 1v1 verb race

Status: **built and deployed** (steps 1-8). Later ideas are listed at the end.
Decisions this rests on: [0006](../decisions/0006-versus-realtime-architecture.md) architecture,
[0007](../decisions/0007-versus-rules-and-trust.md) rules and trust.

Touches both repos: `languages-api` (Durable Object, one REST endpoint, a migration) and this one (the game UI).

## Goal
Two signed-in players race over the same verbs for a length the host picks (30 seconds by default). The card shows a verb in the language
("aller") and the first to type its meaning ("go") scores. The one who gets far enough ahead (5 answers in a 30 second race) wins at once;
otherwise whoever is ahead when time runs out; a level score goes to sudden death. A tug-of-war bar shows who is
winning. Wrong answers cost nothing.

## Scope of the first version
- **Meaning, conjugation, a mix of both, or multiple choice.** The host picks the kind of question (default: meaning). For meaning the host also
  picks the direction: language to English (`aller` -> `go`, the default) or English to the language (`go` -> `aller`). For
  conjugation the host ticks the tenses (default: all), and each card asks one tense and person ("aller", présent, "je"):
  the answer is the form ("je vais" or "vais"). In a mix about half the cards are each. **Multiple choice** is a
  meaning question (the host picks the direction as for meaning) with **four options** to pick from instead of typing:
  click one or press 1 to 4. A pick is simply right or wrong, like a typed answer (nobody can tell a guess), so the
  rules, the lead to win and the timing are all unchanged. The review shows the option you picked.
- One language per match, the site's language. No points, no piles (see 0007).
- Marking is the app's normal `grade()`: "go" and "to go" both count, a missing accent counts, "near" is correct.

## Rules
- **Length.** The host picks 30 seconds, 1, 2, 5 or 30 minutes (default 30 seconds). It is the match's `seconds` setting.
- **Lead** = my correct answers minus the opponent's. The match ends the moment a lead reaches the **lead to win**, which
  grows with the length so one early run cannot decide a long race: **5** (30 s), **8** (1 min), **12** (2 min),
  **20** (5 min), **40** (30 min). The table is `GAME.TIMES` in the API and `VERSUS.TIMES` on the sites, which a test pins.
- When the time is up the higher number of correct answers wins.
- **Level when time is up: sudden death.** Play carries straight on and **the next correct answer wins**, whoever
  gives it (the server sees them one at a time, so there is never a tie). A wrong answer or skip just moves you on.
  If nobody answers correctly within another **30 seconds**, the match is a draw (a safety limit so a match can never
  hang forever).
- A wrong answer, "I don't know" and a skip all move you on to the next card for 0.
- Cards are the same for both players, in the same order. The clock starts for both at the same moment, after
  a 3-second countdown.

## How a match goes
```
host: POST /languages/:lang/games {settings}  ->  { code }          host shares  https://es.robdev.uk/?match=CODE
host: opens  wss://api.robdev.uk/games/CODE/ws       phase: waiting
guest: opens the link, same socket                    both press Ready
                                                      phase: countdown (3 s) -> playing (30 s) -> [sudden death (30 s)] -> finished
both press Rematch                                    a new game in the same room (new cards), countdown again
```
Phases live in the Durable Object: `waiting`, `playing`, `sudden_death`, `finished`. The countdown is not a phase of
its own: when both players are in the room and have said they are ready, the match becomes `playing` with `startAt` 3 seconds ahead, and answers sent
before `startAt` are refused. The first signed-in person to join besides the host becomes the guest; a third
person is told the match is full. The host opening the link again (another tab, a refresh) is the host
reconnecting: the old socket is closed and the new one takes over. So you cannot play yourself.

**Ready and rematch are one mechanism.** The Durable Object keeps a ready flag per player. While the match is `waiting`
it means "ready to start"; once the match is `finished` it means "wants a rematch". When both flags are set (and both
players have a seat and a connection) the flags are cleared and a race starts: for the first race by starting the
match, for a rematch by replacing the finished match with a new one in the same room: same players and settings, new
cards, a new `createdAt` and a new open row in the games table (the finished game keeps its own result row). A
player whose last connection closes while the match is waiting or finished is no longer ready, and the other player is
told. Ready messages are ignored while a race is on.

## Cards
The server sends **all the cards when the game starts**: a list of verb ranks: **120** for a 30 second race, up to **3,660** for 30 minutes.
- A rank is a verb's popularity rank (1 = most common). All three languages have ranks 1 to 1000 with no gaps.
- The ranks are drawn at random from the bands the host ticked: 1-100, 101-300, 301-500, 501-1000, any non-empty mix
  (default: the first two, i.e. the top 300). The pool is shuffled and used in order; if more cards are needed than the pool holds (Top 100 with 120 cards), it
  is shuffled again and carries on, never putting the same verb twice in a row.
- That is enough for the race plus 30 s of sudden death, because the server accepts at most one answer per
  500 ms from a player: (length + 30 s) / 0.5 s, which is 120 for 30 seconds.
- The browser looks each rank up in its own language's data and builds the card as `{ v, mode: 'meaning',
  dir }` where `dir` is the match's direction setting, 'fr-en' by default (the same shape `grade()` already takes).
  A small `cardFromRank(rank, language, id, dir)` in `src/lib/card.js` does this, with unit tests.
- **Conjugation and mixes** need the tense and person too, and the server knows nothing about verbs, so it also deals a
  **roll** for each card (a random whole number, sent as `rolls` next to `cards`, only when conjugation is asked). Each
  browser works out the question from the verb, the roll and the match settings (`cardFromDeal` in `src/lib/card.js`):
  in a mix an odd roll is a conjugation question; then the roll picks the tense (from the host's ticked ones that the verb
  has) and then the person (from those it has a form for). Same data and same roll give the same card on both sides,
  and a verb with no forms at all falls back to a meaning question. **Multiple choice** uses the roll too: it seeds the choosing of the three wrong options and the order of the four (`seededRandom` in `src/lib/card.js`; the wrong options are other verbs from the ticked bands that share no meaning with the right one), so both players see the same options in the same order. What a player picks is sent only as right or wrong, as with typing. Mixed languages in one match could use the same idea.

## Settings (chosen by the host)
`{ bands: [100, 300, 500, 1000], dir: 'fr-en' | 'en-fr', seconds: 30 | 60 | 120 | 300 | 1800, mode: 'meaning' | 'conj' | 'both' | 'choice', tenses: [tense keys] }`: mode the kind of questions (default meaning); tenses for conjugation, `[]` meaning all of the language's (the server only checks the shape of the keys, and a browser ignores any it does not know); seconds the length of the race (default 30); bands any non-empty subset (a band is named by its last rank); dir the direction, 'fr-en' (the language into English) by default. Both ride along in the match's settings, so a rematch keeps them, and the server sends them in `hello`. The older `{ maxRank }` ("top N") is still accepted by the API. The language is the site's language. The host's link already points at the right site. If someone opens it on
another language's site anyway, the browser connects with `?lang=fr` (its own language); the Durable Object compares
that with the match's language and, if they differ, turns the visitor away **before seating them**, with an `error`
carrying `lang` (the match's language). The browser then shows "This is a Spanish match" with a link to that site
(addresses are in `LANGUAGES` in `src/lib/constants.js`). The visitor does not take the guest seat.

## WebSocket messages (JSON)
Server to browser:
| type | when | fields |
|---|---|---|
| `hello` | on connect and on every reconnect | `you` (1 = host, 2 = guest), `phase`, `settings`, `names`, `ready: { you, them }`, and, once the match has started, `cards`, `startAt`, `endsAt`, `suddenEndsAt` (in sudden death), `serverNow`, `next` (the card index this player is on), `scores: { you, them }`, and `result` / `reason` if it is over |
| `joined` | the guest arrives | `names` |
| `history` | both players are in the room, and again after each result is written | `you`, `them` (games each has won against the other, from the receiver's point of view), `draws` |
| `ready` | a ready flag changed | `you`, `them` (booleans, from the receiver's point of view): ready to start, or after the end, wants a rematch |
| `start` | both ready (first race or rematch) | `cards`, `startAt`, `endsAt`, `serverNow` (all in ms; the browser works out its clock offset from `serverNow`) |
| `score` | after each accepted answer | `you`, `them` (correct counts, from the receiver's point of view) |
| `overtime` | the race ended level | `endsAt` (the end of the safety limit) |
| `end` | decided | `result` (`win`/`lose`/`draw`), `reason` (`lead`/`time`/`sudden_death`/`forfeit`), `you`, `them`, `answers`: `{ you: [true, false, ...], them: [...] }` right/wrong for every card each player answered, by card index (also in `hello` once finished) |
| `error` | anything refused | `message`; a refused answer also carries `next`, the card the server expects. The browser moves on to the next card before the server confirms, so this is how it gets back in step. |

A person who cannot take part (no such match, or the match is full) is connected just long enough to receive an
`error`, then the socket is closed with code 4003. A tab replaced by a newer one from the same player is closed with
code 4000. Handshakes that fail before that (not signed in: 401, wrong Origin: 403, a malformed code: 404) never
become sockets.

Browser to server: `{ type: 'ready', ready: true | false }` (ready to start, or after the end, wants a rematch) and
`{ type: 'answer', n, correct }` and `{ type: 'leave' }`. `n` is the index of the card answered.

The server accepts an answer only if the match is in `playing` or sudden death, `n` is that player's **next** card, and
at least 500 ms have passed since their last answer. Otherwise it is ignored (and `error` sent). The server's clock
decides when each phase starts and ends; the browser's timer is only a display. An answer arriving after the final
`endsAt` is ignored.

## Leaving and disconnects
**Leave.** The Leave button (shown during a race, after a confirmation) sends `{ type: 'leave' }` before the dialog closes. While
a race is on (the countdown counts) that forfeits it: the other player gets `end` at once with `result: 'win'` and
`reason: 'forfeit'`, the scores stay as they were, and the games row records `reason = 'forfeit'` (migration
`0006_forfeit.sql`). The room then closes at once (sockets closed with 1000, storage cleared, no error message so the
result stays on screen) and no rematch is offered, since the leaver has gone. Leaving before the race starts, or after it ends, changes nothing.

**Disconnects.** A player who loses their connection simply stops scoring; the match runs to its normal end, and the browser
reconnects automatically (`hello` brings it up to date). Leaving mid-game therefore usually means losing. If a match
never gets a guest it expires after 10 minutes. A finished match closes its sockets and clears its storage after
about two minutes (long enough to agree a rematch). One alarm drives all of this: the Durable Object stores the phase and the time of the next change.

## Data model (D1, migration `0004_games.sql`)
```sql
CREATE TABLE games (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  code          TEXT    NOT NULL,                   -- the invite code; reused only after a match is long over
  lang          TEXT    NOT NULL,
  settings      TEXT    NOT NULL,                   -- the settings JSON
  host_sub      TEXT    NOT NULL REFERENCES users (sub),
  guest_sub     TEXT    REFERENCES users (sub),
  status        TEXT    NOT NULL CHECK (status IN ('open', 'finished', 'expired')),
  host_correct  INTEGER,
  guest_correct INTEGER,
  winner        TEXT    CHECK (winner IN ('host', 'guest', 'draw')),
  reason        TEXT    CHECK (reason IN ('lead', 'time', 'sudden_death', 'forfeit')),  -- 'forfeit' added by 0006
  created_at    INTEGER NOT NULL,
  ended_at      INTEGER
);
CREATE INDEX games_host ON games (host_sub, created_at);
CREATE INDEX games_guest ON games (guest_sub, created_at);
```
The row is written when the match is created (`open`) and completed when it ends. A match is identified by
`(code, created_at)` (a unique index): the Durable Object keeps both, so it never needs a database id. The players
are told the result first and the row is written after; if that write fails it is logged and tried once more when the
match is cleaned up a minute later, and writing twice is harmless. A match nobody joined is marked `expired` after
10 minutes. Whoever opens the socket gets a `users` row if they lack one, because the finished row points at it. There is **no limit on how many
matches a host can create** (owner's choice); creating needs a signed-in session and the Origin check. The table
feeds the **head-to-head record** (below); a wins board or ratings could be added later from it too.

**Head-to-head record.** While two players are in a room they see how they have done against each other: a small
"2 wins" beside each name on the ready screen, and a line such as "Rob 1 – 2 Hana" on the result screen. The room (Durable Object) knows both players, so it adds up their finished games from
the `games` table (no new table, no extra endpoint) and sends each of them a `history` message from their own side.
Every finished game between the two in this language counts, whichever seat each had, a rematch being a game of its own;
a **forfeit is a win** for the player who stayed; open and expired games are ignored. Each language site counts its
own matches. It is sent when the guest arrives (and to a player who reconnects) and again once a finished game's
result has been written, so the Rematch screen already includes the game just played. Draws are rare (a level score
that stays level through sudden death), so they are only mentioned ("2 draws") when there has been one. A first meeting
shows "0 wins" each, and a failed lookup only means the record is not shown. It carries only counts, never an account.

## API (`languages-api`)
- `POST /languages/:lang/games`, signed in, same Origin check as other writes. Body is the settings. Validates them,
  creates the row and the Durable Object, returns `{ code }`. Codes are 6 characters from an alphabet without
  look-alikes (no 0/O, 1/I/L). The Durable Object refuses to be set up twice, so a code clash just picks a new code.
- `DELETE /games/:code`: the host closes their own match before anyone has joined (the waiting room's Back button); `409` after. Anyone else's code, or one that is gone, is a quiet `{ ok: true }`.
- `GET /games/:code/ws?lang=es`, a WebSocket upgrade (`lang` optional; an unknown one is a 404). Checks the session cookie **and the Origin header** (see 0006) before
  forwarding to the Durable Object.
- `wrangler.jsonc`: a `durable_objects` binding for class `Match`, and a migration tagged `v1` with
  `new_sqlite_classes: ["Match"]`.

## Code layout
```
languages-api/src/game/rules.js   pure: lead, who has won, accepting an answer, building the card list   (unit tested)
languages-api/src/game/lobby.js   pure: invite codes and who sits where                                 (unit tested)
languages-api/src/game/messages.js pure: the JSON sent to browsers                                     (unit tested)
languages-api/src/game/match.js   the Durable Object: sockets, alarms, storage, calls the three above
languages-api/scripts/play-test.mjs  plays real matches against `wrangler dev` (`npm run test:game`)
languages-api/src/routes/games.js create endpoint and the WebSocket route
src/lib/match.js                  browser: opens the socket, pings, reconnects, parses messages        (unit tested)
src/lib/matchState.js             pure: the match as the browser knows it, built from server messages  (unit tested)
src/lib/versus.js                 the few numbers the screen needs (+5, the local answer gap, the pools)
src/lib/card.js                   gains cardFromRank(rank, language)                                   (unit tested)
src/hooks/useMatch.js             connects React to one match: state and answer(correct)
src/components/Versus/*.jsx       create dialog, waiting room, race screen, tug-of-war bar, result
```

## UI
- A **1v1** button in the header opens "Challenge a friend": first a choice of **Host a match** or **Join a match** (its Back button sits beside Create/Join); hosting shows the length (30 seconds, 1, 2, 5 or 30 minutes), the kind of questions (meaning, conjugation, both, multiple choice), then the direction (not for conjugation) and the tenses (for conjugation and both), and the verb bands (tick-boxes: 1-100, 101-300, 301-500, 501-1000), **Create match**. The waiting room (before anyone has joined) has a **Back** button in the dialog's header, left of the title: it closes the match (`DELETE /games/:code`, host only, `409` once a guest has joined) and returns to the settings as they were, so they can be changed and a new match created.
  Signed-out visitors see a sign-in link instead.
- **Waiting room:** the link with a Copy button and "Waiting for your opponent..." until the guest arrives; then both
  names with "Ready" / "Not ready" and an "I'm ready" button (it becomes "Not ready" once pressed). The race starts when
  both are ready. Each name carries how many games that player has won against the other, with a "N draws" line under the
  names only if there have been draws.
- **Review:** under the result, a closed "Review the N questions" section lists every card either player reached: the
  question and its correct answer, what **you** typed ("skipped" for I don't know) with a tick or cross, and a tick or
  cross for your opponent (a dash if they never got to it). **Your opponent's typed text is never sent**, only right or
  wrong. What you typed is kept in your browser only, so it is missing after a page reload (the ticks and crosses still
  come from the server).
- **Result:** the record as one small line, "Rob 1 – 2 Hana" (updated with the game just played), "Back to practice" and **Rematch** (the Ready button's replacement). It shows "Waiting for X to accept..."
  or "X wants a rematch."; pressing it again cancels.
- Opening `?match=CODE` goes straight to that match (signed-out visitors are sent to sign in and back, keeping
  the query).
- **Names:** each player's scoreboard display name if they have one, otherwise "Player 1" and "Player 2". Never the
  account name or email (0003).
- **Race screen:** a 3-2-1 countdown, a timer counting down from the chosen length, the two names with their correct counts, and the current verb
  with the normal answer box and marking. The answer box auto-advances: correct, wrong or skip shows the next card
  at once, with a small "Last: aller = to go" line so you can still learn from misses. In sudden death the timer is
  replaced by "Sudden death: next correct answer wins".
- **Tug of war:** a horizontal bar with eleven steps (-5 to +5). A marker sits in the middle and slides toward the
  leader's side; reaching an end is the win. You are always on the left of your own screen. It never relies on
  colour alone: names and numbers sit on each side, and a text line ("You are +2") is read out by screen readers.
  `prefers-reduced-motion` turns the sliding off.
- **Result:** won, lost or drew, both scores, and a button back to practice. A rematch button is a later step.
- Match answers do not touch piles, local points or the scoreboard.

## Testing
- `rules.js`: `node --test` (lead; early finish at exactly the lead for the chosen length; higher score wins when time is up; level goes to sudden death;
  first correct answer in sudden death wins; sudden death with no correct answer is a draw; answers out of order
  or too fast rejected; the card list is as long as the length needs (120 for 30 s), in range, with no verb twice in a row, including for Top 100).
- `cardFromRank`: `node --test`.
- Durable Object: a script `scripts/play-test.mjs` runs against `wrangler dev` with two WebSocket clients (using the
  dev-only `ws` package, which can send a cookie) and plays out whole matches. It is run by hand, not in `npm test`.
- Browser: `tools/e2e/` (see its README). Playwright in Edge against the **real** API and Durable Object
  (`wrangler dev`), with only the sign-in service faked, and real builds of all three sites. Several browser contexts
  play at once (73 checks, about two minutes): a win by +5, a win on time, sudden death, a refresh mid-match, a third
  person turned away, the wrong language's site, names, dark mode and phone width. Run it with `cd tools/e2e && npm test`.

## Build order (one concern per commit)
1. `rules.js` and its tests.
2. Durable Object, WebSocket route, Origin and cookie checks, wrangler binding and migration, a first version of the
   create endpoint (no database yet, so a match can be played), and the play-test script. **Done.**
3. `games` migration; the create endpoint writes the row, the Durable Object completes it when the match ends.
   **Done.**
4. Browser side: `match.js`, `matchState.js`, `useMatch.js`, `cardFromRank` and tests. **Done.** The browser moves
   to the next card as soon as the player answers (no waiting for the server), waits 600 ms between its own answers
   (the server's limit is 500 ms, the extra absorbs network jitter), and takes the server's `next` from any refusal.
   The state logic was also replayed against a real recorded match (`npm run test:game -- --dump <file>`).
5. Create dialog, waiting room and `?match=` links. **Done.** A **1v1** button in the header opens the dialog; the
   address bar follows the match (`?match=CODE`), so refreshing rejoins and the address is the invite. Leaving
   during a race asks first. The race itself is a plain stand-in (names, scores, countdown, timer) until step 6.
   Also tightened the header on phones (it now wraps) because the new button made it overflow; this is shared UI,
   checked on all three sites. Run against the real API and Durable Object in Edge (see "Testing").
6. Race screen, tug of war and result; two-browser Playwright run. **Done.** `Race.jsx`, `TugOfWar.jsx` (the bar
   has eleven marks, the marker slides toward whoever leads, you are on the left), and the result. A wrong answer or
   "I don't know" moves on at once and shows the right answer in a small line underneath. Also fixed an older bug
   found on the way: the quiz's global Enter-key handler swallowed Enter inside any open dialog whenever the page
   behind was showing an answer, which would have stopped the race (and the scoreboard name form) from submitting.
   The browser test (73 checks) covers a win by 5, wrong answers, a reload in the middle, a win on time, sudden death,
   dark mode, reduced motion and a phone-sized screen.
7. Deploy: migrate D1, deploy the API (this creates the Durable Object class), then the three sites; try a real match
   from two devices. **Done**: the owner ran it and a real match works.
8. One unfinished match per host. **Done** (API only; no browser change). After the new match is created, the create
   endpoint finds the host's other `open` games (`openGamesOf`), tells each `Match` to `cancel(createdAt)` (both
   players get an error message "The host started a new match, so this one was cancelled." and the sockets close with
   1000; a finished-but-unrecorded result is written first) and marks the row `expired`, keeping the guest. Host
   only: being a guest in someone else's match is not limited. A problem cancelling is logged and never stops the new
   match. No migration (`expired` is reused). `test:game` has a "One match per host" case. In `wrangler dev` the
   close frame is reported about 10 seconds after the message; the message is what the browser shows.

## Later (not in this spec)
Conjugation questions; random-opponent queue; guests; players on different languages;
a list of past matches (not just the totals); a wins board; ratings; match points; marking answers on the server; a limit on matches
created, if it is ever abused.
