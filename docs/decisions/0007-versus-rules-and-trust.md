# 0007: 1v1 rules, and how much we trust the browser

Status: accepted (built and deployed; revisit the trust rule if strangers start playing)

## Decision
**Rules**
- A match is **30 seconds** of play. Each player's *lead* is their correct answers minus the opponent's.
- It ends early when a player's lead reaches **+5**. Otherwise the player ahead when the 30 seconds end wins. If the
  score is level, **sudden death**: the next correct answer wins (a draw if nobody scores in another 30 seconds, so a
  match cannot hang).
- A wrong answer, "I don't know" and a skip earn nothing and cost nothing: they just move on to the next card.
- Both players get **the same cards in the same order**. The server picks a list of verb *ranks* (1 = most common)
  and the browser looks each one up in its own language's data. The server needs no verb data.
- The first version asks **meaning questions only, language to English** (shown "aller", type "go"). The host picks
  how common the verbs are (Top 100, 300 or 1000). One language per match. Conjugation, English to language and
  mixed-language matches are possible later (a rank means "how common this verb is" in every language, but mixed
  matches would not be perfectly fair).

**Who can play**
- **Invite link only**: the host creates a match and shares the link. No random matchmaking yet.
- **Signed in only** for now; guests later.

**Trust**
- As with points ([0004](0004-anti-cheating.md)), the browser says whether it was right and the server believes it.
  A script could claim every answer is correct. That is accepted for friendly, invite-only games.
- Cheap protections stay: the server accepts answers only for the player's *next* card, in order, and ignores an
  answer that arrives implausibly soon after the last one (see the spec for the number).
- Revisit with server-checked answers if strangers start playing.

**Points**: match answers do **not** earn scoreboard points (owner's choice). They are marked in the browser, so a
script could otherwise farm points against a friend and dodge the per-card cap ([0001](0001-scoring-rules.md)).

**Limits**: at most one answer per 500 ms per player. No limit on how many matches can be created.

**Names**: each player's scoreboard display name if they have one, otherwise "Player 1" / "Player 2" ([0003](0003-opt-in-display-names.md)).

## Why
Simple to explain and to build. Same cards keeps it a race of knowledge and speed, not luck. Ranks keep the
server free of 3,000 verbs of generated data that would have to be kept in step with the front end.

## Rejected
- Penalties for wrong answers (the owner chose none).
- Each player using their own settings: the race would not be fair.
- Server-side marking now: needs the verb data and marking code in the Worker, too much for a first version.
