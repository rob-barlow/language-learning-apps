# 0006: 1v1 games run in a Durable Object, over WebSockets

Status: accepted (built and deployed)

## Context
A 1v1 race needs both players to see each other's progress within a fraction of a second, and needs one
authority for the clock and the score. Polling an HTTP API would be slow and wasteful.

## Decision
- **One Durable Object per match** (class `Match`), addressed by the match's short code (`idFromName(code)`).
  It holds the settings, the card list, both scores and the clock, and talks to both players over WebSockets.
- It lives in **`languages-api`**: that Worker already verifies the session cookie and shares the D1 database.
  A new Worker would repeat both.
- Use the **WebSocket Hibernation API** (`ctx.acceptWebSocket`) so an idle match costs nothing, with match state
  kept in the object's storage and the end of the game driven by an **alarm**, not a `setTimeout`.
- The browser connects to `wss://api.robdev.uk/games/<code>/ws`. The session cookie is sent on the upgrade request.
  WebSockets are not covered by CORS, so the Worker **checks the `Origin` header itself** (same allow-list as the
  REST API) to stop other sites opening sockets with a visitor's cookie.
- The server owns the clock and the scores. Clients only say "I answered card N, correctly or not".
- Finished matches are written to D1 (`games` table) so results can be shown or ranked later.
- The game rules are a **pure module with no Cloudflare code** (`src/game/rules.js`), so `node --test` can test
  them without a Worker. The Durable Object class is a thin wrapper around it.

## Alternatives rejected
- **A separate game Worker**: duplicates auth and CORS for no benefit at this size.
- **Polling or server-sent events**: two-way and low latency is the whole point.
- **Peer-to-peer (WebRTC)**: no authority for the clock, hard to keep fair, more setup.
- **A single Durable Object for all matches**: one hot spot; one object per match scales by itself.
