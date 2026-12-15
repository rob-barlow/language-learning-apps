# 0012: "View all" shows the groups up to two hundreds ahead, the farthest greyed out

Status: accepted (K16, first part). Partly supersedes the "no dimmed soft lock" line in 0011 section 3, for the "View all"
list only.

## Context
"View all" listed all ten groups of 100 (1-100 ... 901-1000). The owner wants the path to show less: only what is behind
the player, what they are on, and a glimpse of what is coming.

## Decision
- The **current group** is the group of 100 that holds the frontier block (0011 section 3).
- "View all" lists every group **before** the current one, the current one, and the **next**. The group **after that**
  is shown **greyed out**: its range, bar and percentage, but it cannot be opened, practised or tested. Anything beyond
  is not shown. Working on 301-400 shows 1-600, with 501-600 greyed out.
- Nothing else is locked. The blocks in the home window, "Practise next" and free practice still reach any verb; this is
  about what the list shows, not about what may be practised.
- Moving on is the frontier's rule, unchanged: a block is passed with 8 of its 10 verbs Familiar or better (as shown).

## Consequences
- The frontier is worked out from the levels as shown, so decay can move it back and the list can shrink again. The
  earlier K16 wish that an unlock "resists decay" is **not** met by this; if it is still wanted, the unlocked hundreds
  would need to be stored (a later K16 step, with the 70% rule and milestones).

## Alternatives rejected
- Unlock by reaching 70% of the current hundred: not now; the frontier already says when to move on.
- Hiding the greyed group entirely: a glimpse of what is next is the point.
