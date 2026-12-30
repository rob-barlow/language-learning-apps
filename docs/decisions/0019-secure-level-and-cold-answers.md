# 0019: A Secure level, and "cold" answers

Status: accepted. Changes part of [0011](0011-knowledge-levels-and-guided-practice.md) section 1 (Mastered, the miss
and decay rules, the Known due gap) and section 5 (where a review starts). Everything else in 0011 stands.

## The problem

The owner only felt sure of a verb after typing it from English on several separate days, first go each time, without
having seen it earlier that day. The old rules did not ask for that. Known came from two typed days, one of them from
English. Mastered came from any typed answer after a 21-day gap. And an English -> language answer counted in full even
when the player had just answered the same verb language -> English (or by multiple choice) in the same sitting, which
is a reminder, not a recall. Reviews also often started at language -> English: a Known verb unseen for 30 days *shows*
as Familiar, and the sitting started it from the shown level.

## 1. Rule

- **Cold answer.** A typed English -> language success on a day when that verb was asked *no other way* that day: no
  multiple choice (right or wrong), no language -> English. The verb being the question or the answer of a multiple-choice
  card counts as asking it; being only a wrong option on another verb's card does not (the log only holds the verb a
  card asks, so this is automatic). The digest has no order within a day, so a verb asked another way *later* that day is
  also not cold. That errs on the side of strictness and costs nothing in guided sittings, which climb upwards.
- **New level Secure, between Known and Mastered.** Known, then cold successes on **3 separate days in a row**. A typed
  miss starts the count again. A day that is not cold neither counts nor breaks the run.
- **Mastered** now needs Secure, then a *cold* success 21 or more days after the last typed success.
- **A typed miss** drops one step a day as before: Mastered -> Secure, Secure -> Known, Known -> Familiar. A Secure verb
  that falls to Known must earn its three cold days again.
- **Known is unchanged** (typed on 2 separate days, one from English), so the frontier and the first weeks feel the same.
- **Score:** Secure is 100, like Known and Mastered (the bar still reads 100% for a path of Known verbs).
- **Colour:** one new shade between Known and Mastered.

## 2. Reviews

- **Due gaps:** Known 3 days (was 21), Secure 21, Mastered 60. A Known verb is now in the stage where it needs separate
  days, so it comes round quickly. A verb that is Known only because of a claim ("I already know this") keeps the
  21-day gap, or a block claim would make a hundred verbs due three days later. The first typed answer ends that.
- **Decay:** Known 30 days (unchanged), Secure 60, Mastered 90.
- **A due review starts from the level *earned*, not the level shown.** A Known verb that only looks Familiar because
  it went unseen is asked cold, English -> language, with no language -> English warm-up. A verb that really fell after a
  miss still starts lower. A miss at the top rung drops a rung and climbs back as practice that earns no credit.

## Effects on existing players

Levels are computed from history, so nothing is migrated. Verbs that were Mastered under the old rule drop to Known or
Secure until they have cold days on record; most players' old typed answers were warm, so expect many verbs to show one
level lower. The history digest keeps 30 days, so cold days older than that cannot count for a player who returns.

## Rejected

- Only tightening Known (cold on 2 days): slower to reach, moves the frontier, no visible reward for more effort.
- A stored "cold" flag or an order inside the digest: more API work for little gain; day-level strictness is close enough.
- Counting "seen earlier that day" only for answers before the English -> language one: needs ordering in the digest.
- A shorter gap for everyone's Known verbs including claims.

## Check after a month

Whether Known -> Secure takes about a week and a half of reviews as intended, how large the 3-day due pile gets for
players with many Known verbs (the sitting holds 15; oldest first), and whether Secure -> Known on a single miss feels
too harsh.
