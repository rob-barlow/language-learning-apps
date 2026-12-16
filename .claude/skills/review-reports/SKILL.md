---
name: review-reports
description: Review players' reports of wrongly marked answers (the "Count as correct" button). Reads the list the owner pastes, recommends accept or reject for each group with a reason, and waits for the owner's consent before anything is decided. Use when the owner asks to review, triage or go through reported answers or reported verbs.
---

# Review reported answers

Players press **Count as correct** on a wrong answer and the site sends a report. Accepted answers are written to
`src/languages/<code>/extra-answers.js` and count as correct for everyone. Read `tools/reports/README.md` first if you
have not this session: it explains the list and what `accept` and `reject` do.

## Rules (decided with the owner)

- **You never run `accept` or `reject`.** They change the real database (`--remote`) and need the owner's Cloudflare
  login. The owner runs every command. You prepare them and tell the owner exactly what to run.
- **No decision without consent.** Recommend, then ask. Do not treat silence or a general "go ahead" on one group as
  consent for the others.
- Never hand-edit `src/languages/*/extra-answers.js`. Only the tool writes them (a test checks the format).
- Never use `--local` as a stand-in for `--remote`, and never guess which database to use. The owner says which.
- Do not disable certificate or revocation checks to get around a network problem.

## Steps

1. **Get the list.** Ask the owner to run `node tools/reports/review.mjs list --remote` from the repo root (or from
   `tools/reports`) and paste the output. If they have already pasted it, use that. Do not run it with `--remote`
   yourself.
2. **Judge each group** (each `#number`). Look at the verb, the card type, what was typed, what is expected, and how many
   different players reported it ("players" is a better sign than the raw count). Check the language data when it helps:
   `src/languages/<code>/` and, for Italian, Spanish and Hindi, `tools/verb-data/` (generated, never hand-edit
   `verbs.js`).
   - **Accept** when the typed answer is a fair alternative meaning or a valid form a learner could mean. Typical:
     a true synonym, a regional or common variant, a correct translation the data just does not list.
   - **Reject** when it is wrong, a different verb, a different tense or person, a typo that is not just an accent slip,
     or a joke or junk answer. Also reject anything marked **NOT A REAL CARD**.
   - **Already counts**: accepting adds nothing and just closes the reports. Suggest accept (it tidies the list).
   - **"(rejected N times before)"**: lean towards reject again, and say so.
   - **Unsure**: say so plainly and put it in a third group, "needs your call". Do not push it into accept or reject.
   - If the real problem is the verb data (a wrong or missing meaning), say that: it is a data fix, not an accepted
     answer. See "Data problems" below.
3. **Present a table or short list** grouped as Accept / Reject / Needs your call. One line each: `#id verb (card): typed
   "x", N players, expected "y" -> reason`. Keep reasons short.
4. **Ask for consent** as its own closing paragraph, naming the exact action, for example: "Do you agree with these
   accepts (#1, #4, #9) and rejects (#2, #3)? Tell me any to move." Wait for the answer. Apply the owner's changes
   and show the final grouping.
5. **Give the commands, do not run them.** After consent, print them ready to paste, with `--remote`:

   ```bash
   cd tools/reports
   node review.mjs accept 1 4 9 --remote
   node review.mjs reject 2 3 --remote
   ```

   Tell the owner `accept` checks every number first and changes nothing if any is a problem.
6. **After the owner has run them,** if they say so: run `npm test` (it checks the extra-answers files), then show
   `git status` / `git diff --stat`. Offer to commit as one commit ("Accept N reported answers"). Do not commit or
   push unless asked. Recording the decision in `docs/` is not needed for routine reviews.

## Data problems

If a report shows the app's own data is wrong (a bad meaning, a missing tense), do not accept it as an extra answer to
hide that. Tell the owner, and point to where the data comes from: `tools/verb-data/README.md` for Italian, Spanish and
Hindi (fix the source or the generator, then regenerate), and the French data as described in `src/languages/README.md`.
Ask before changing anything.
