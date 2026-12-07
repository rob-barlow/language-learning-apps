# Browser test: the 1v1 race (and answer reports)

Drives real Microsoft Edge windows through the whole 1v1 feature, against the **real** API and Durable Object.
It is the only check that exercises the pages and the server together. It is not part of `npm test` (it takes about
two minutes, because the matches really last 30 seconds each).

## Run it

```bash
cd tools/e2e
npm install                     # once: installs playwright-core
npm test                        # or:  node versus-e2e.mjs ../../shots   (also saves screenshots to that folder)
```

It needs:
- **Microsoft Edge** installed (it launches the system Edge; to use another browser, change `channel: 'msedge'` in the script).
- The **API repo next to this one** (`../languages-api`) with its dependencies installed (`npm install` there). The test
  runs that Worker under `wrangler dev` and borrows its `jose` and `wrangler`.
- Free local ports 8798, 8799, 9501, 9502 and 9503. Stop anything on them first (for example a leftover `wrangler dev`).

It never touches production: the database is a throwaway folder in your temp directory, and nothing is deployed.

## What it does

1. Builds the Spanish, French and Italian sites pointed at a local API and sign-in service, and serves them.
2. Starts the real API (`wrangler dev`) with a throwaway database.
3. Fakes only the sign-in service: it publishes a test public key and answers `/me` from the session cookie, so each
   simulated player has their own signed cookie.
4. Opens several separate browser windows, each a different person, and plays through the scenarios below.
5. Prints PASS or FAIL for each check and exits with a failure code if any failed.

## What it covers

- Signed-out visitors, junk codes, and invite links that survive signing in.
- Creating a match, the invite link, the Copy button, the address bar following the match.
- Joining, a third person turned away, a second tab taking over, reloading to rejoin, the Leave confirmation,
  a link opened on the wrong language's site.
- Shared scoreboard names, and that account names and emails never reach the other player.
- The race: a win by 5 ahead, wrong answers costing nothing, a reload mid-race, a win on time, sudden death.
- "Count as correct": signed out, nothing is sent; signed in, a report reaches the real API and is stored cleaned.
- Dark mode, reduced motion, a phone-sized screen, and no page errors.

The server's own rules and messages are tested separately in `languages-api` (`npm test`, and `npm run test:game`,
which plays real matches over WebSockets without a browser).
