# 0005: Spaced-repetition mastery is a later project; piles stay

Status: superseded by [0011](0011-knowledge-levels-and-guided-practice.md)

## Decision
Points and the scoreboard are built first, **on top of the existing piles, which do not change**. A better model of
"how well do I know this card", replacing the three piles with levels and review gaps across days, is deferred.

Ideas to carry over when it is picked up:
- Mastery and points are separate things: mastery is derived from answer history and picks what to show;
  points are cumulative practice and feed the scoreboard.
- Repeating a card within one sitting should not count as several successes; progress should need success
  across separate days.
- Likely track a level per verb *and* mode (and tense), with due-first card selection.
- Open: how strict "Known" is; what to do with existing piles (convert, or start fresh).

## Why
Both features are big. Doing the scoreboard first, with the event log of [0002](0002-answer-event-log.md),
means the algorithm can be designed later against real data without a backfill.
