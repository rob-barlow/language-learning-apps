# 0010: Small spelling slips are accepted on meaning questions

Status: accepted

## Context
Players who know a word still lose the question over a slip such as "rember" for "remember". Accents already have a
"nearly" result. The risk is accepting a different answer: in conjugation one letter is the answer ("mange" vs
"manges"), and short words differ by one letter ("go" / "do").

## Decision
A typed answer counts as correct, with full points (like a missing accent), and is shown as "Nearly: check the
spelling" when all of these hold:
- It is a **meaning** question. Conjugation answers are never forgiven.
- The accepted answer it is close to is **at least 5 letters** long.
- It is **one edit** away (a letter added, dropped, changed, or two neighbours swapped). Accents do not count as extra edits.
- It is **not a real answer to another card** (same language and direction).
- "to" before an English verb stays optional.
- Extra accepted answers (decision 0008) are checked for slips too.

1v1 uses the same marking, as it shares `grade()`.

## Alternatives rejected
- Edit distance 2 for long words: too many real neighbours become acceptable.
- Forgiving conjugation: it would mark wrong forms right.

## Consequences
The extra-answers test grades with typo forgiveness off, so real alternate spellings ("recognise") stay valid.
