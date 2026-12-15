# Test your vocab (K19)

**BUILT.** A test of a block (10 verbs) or a group of 100 on the home page. Decided with the owner.

## How it works

- A **Test** button sits next to Practise on every block row and every group of 100 in "View all". It opens
  `#/test/31-40` (`lib/route.js`).
- A range has **four stages**, the rungs of the question ladder (`lib/sitting.js`): 1 choose language to English,
  2 choose English to language, 3 type language to English, 4 type English to language.
- A test is **one pass**: every verb of the range once, in a random order, all at the stage's rung. A wrong answer is
  not asked again (unlike practice and sittings). `lib/vocabTest.js` builds the questions.
- Getting **every verb right passes the stage** and opens the next. The button asks for the first stage not yet passed
  (the top stage again once all four are passed) and shows how many are passed ("Test 2/4").
- The answers **count like any other answer**: points, levels and history update as usual (the test goes through the same
  `onAnswer` as practice).
- The result screen (`components/TestDone.jsx`) shows the score, whether the stage was passed, the verbs missed, and
  buttons: the next stage (after a pass), try again, back to home. "Count as correct" works in a test as in practice.
- While testing, a row of segments (one per verb) turns green for a right answer and red for a wrong one.

## Where passes are kept

In the browser only, per language: `localStorage` key `<storageKey>.testpasses`, `{ "31-40": 2 }` (`hooks/useTestPasses.js`).
They do not follow the player to another device. Milestones (K16) are the natural place to move them to the account,
which would need an API table and migration.

## Not decided or not built

- Whether a test result should count towards milestones and unlocking the next hundred (K16).
- Choosing a stage by hand (today only the next one is offered, and the result screen's "Try again" repeats the stage).
- Showing passed stages per verb on the verb list.
