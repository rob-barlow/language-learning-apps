// Marking an answer.

import { norm, meanings, dropPronoun } from './text.js';

// The key under which a card's extra accepted answers are listed in a language's extra-answers.js:
// "aller|meaning|fr-en" for a meaning card, "être|conj|present|2" (tense key, person index) for a conjugation card.
export const extraKey = card =>
  card.mode === 'conj'
    ? `${card.v.verb}|conj|${card.tense}|${card.person}`
    : `${card.v.verb}|meaning|${card.dir}`;

// Returns 'ok' (exactly right), 'near' (right except for accents), 'bad', or
// null if nothing was typed. `language` supplies the accent and pronoun rules.
// An answer that fails the normal check still counts if it is in the card's list of extra accepted answers
// (reviewed player reports, see docs/specs/answer-feedback.md). Extras are never shown as the expected answer.
export function grade(input, card, language) {
  const result = gradeAgainstData(input, card, language);
  if (result !== 'bad') return result;
  const extras = language.extraAnswers?.[extraKey(card)] ?? [];
  return extras.reduce((best, extra) => betterOf(best, gradeAgainstExtra(input, extra, card, language)), 'bad');
}

const betterOf = (a, b) => (a === 'ok' || b === 'ok' ? 'ok' : a === 'near' || b === 'near' ? 'near' : 'bad');

// The same comparisons as the normal marking, but against one extra accepted answer.
function gradeAgainstExtra(input, extra, card, language) {
  const answer = norm(input);
  const accepted = norm(extra);
  const { strip } = language;
  const withoutPronoun = s => dropPronoun(s, language.pronouns);

  if (card.mode === 'conj') {
    const candidates = [answer, withoutPronoun(answer)];
    const targets = [accepted, withoutPronoun(accepted)];
    if (candidates.some(c => targets.includes(c))) return 'ok';
    if (candidates.some(c => targets.map(strip).includes(strip(c)))) return 'near';
    return 'bad';
  }
  const typed = card.dir === 'fr-en' ? answer.replace(/^to /, '') : answer;
  const target = card.dir === 'fr-en' ? accepted.replace(/^to /, '') : accepted;
  if (typed === target) return 'ok';
  return strip(typed) === strip(target) ? 'near' : 'bad';
}

function gradeAgainstData(input, card, language) {
  const answer = norm(input);
  if (!answer) return null;
  const { strip } = language;
  const withoutPronoun = s => dropPronoun(s, language.pronouns);

  if (card.mode === 'conj') {
    const expected = norm(card.expected);
    const expectedBare = withoutPronoun(expected);
    // The pronoun is optional: "je suis" and "suis" both count.
    const candidates = [answer, withoutPronoun(answer)];
    if (candidates.some(c => c === expected || c === expectedBare)) return 'ok';
    if (candidates.some(c => strip(c) === strip(expected) || strip(c) === strip(expectedBare))) return 'near';
    return 'bad';
  }

  if (card.dir === 'fr-en') {
    const accepted = meanings(card.v.english);
    const typed = answer.replace(/^to /, '');
    if (accepted.includes(typed)) return 'ok';
    if (accepted.map(strip).includes(strip(typed))) return 'near';
    return 'bad';
  }

  const expected = norm(card.v.verb);
  if (answer === expected) return 'ok';
  if (strip(answer) === strip(expected)) return 'near';
  return 'bad';
}

// Does this result count as a correct answer? A near miss (accents) does; giving up ('skip') does not.
export const isCorrect = gradeResult => gradeResult === 'ok' || gradeResult === 'near';

// The correct answer, as shown after answering.
export function expectedText(card) {
  if (card.mode === 'conj') return card.expected;
  return card.dir === 'fr-en' ? card.v.english : card.v.verb;
}

// In meaning mode the feedback also shows the other language in brackets.
export function otherSideText(card) {
  return card.dir === 'fr-en' ? card.v.verb : card.v.english;
}

// Headline and colour for the feedback box. 'skip' is "I don't know".
export function feedbackFor(gradeResult) {
  const label =
    gradeResult === 'ok' ? 'Correct!'
    : gradeResult === 'near' ? 'Nearly — watch the accents'
    : gradeResult === 'skip' ? 'The answer is'
    : 'Not quite';
  const tone = gradeResult === 'skip' ? 'bad' : gradeResult; // CSS class: ok | near | bad
  return { label, tone };
}
