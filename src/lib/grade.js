// Marking an answer.

import { DEFAULT_DECK, deckIdOf, deckOf, keyOfCard } from '../decks/index.js';
import { norm, dropPronoun, withinOneEdit } from './text.js';

// The key under which a card's extra accepted answers are listed in a language's extra-answers.js:
// "aller|meaning|fr-en" for a meaning card, "être|conj|present|2" (tense key, person index) for a conjugation card.
// The first part is the item's key in its deck (the infinitive, for a verb). Every deck but Verbs puts its id in front
// ("phrases|a pesar de|meaning|fr-en"): the verbs' keys were written before there were decks and stay as they are, and
// since a key never contains "|" a phrase can never be mistaken for a verb.
export const extraKey = (card, language) => extraKeyFor(deckIdOf(card), keyOfCard(card, language), card);

// The same key from a deck id, an item's key and the rest of the card: all a stored report holds (see tools/reports).
export function extraKeyFor(deckId, itemKey, { mode, dir, tense, person }) {
  const key = mode === 'conj' ? `${itemKey}|conj|${tense}|${person}` : `${itemKey}|meaning|${dir}`;
  return deckId === DEFAULT_DECK ? key : `${deckId}|${key}`;
}

// Returns 'ok' (exactly right), 'near' (right except for accents), 'typo' (a small spelling slip, meaning cards only: see
// gradeTypo), 'bad', or null if nothing was typed. `language` supplies the accent and pronoun rules.
// An answer that fails the normal check still counts if it is in the card's list of extra accepted answers
// (reviewed player reports, see docs/specs/answer-feedback.md). Extras are never shown as the expected answer.
// `forgiveTypos: false` marks against the data and extras only (the extra-answers test uses it to spot redundant extras).
export function grade(input, card, language, { forgiveTypos = true } = {}) {
  const result = gradeAgainstData(input, card, language);
  if (result !== 'bad') return result;
  const extras = language.extraAnswers?.[extraKey(card, language)] ?? [];
  const best = extras.reduce((best, extra) => betterOf(best, gradeAgainstExtra(input, extra, card, language)), 'bad');
  return best === 'bad' && forgiveTypos ? gradeTypo(input, card, language) : best;
}

// A spelling slip is forgiven (decision 0010) only when all of these hold, so a typo is never a different answer:
//  - a meaning card. In conjugation one letter IS the answer ("mange" or "manges"), so it never applies there.
//  - the answer it is close to is at least TYPO_MIN_LENGTH letters long: one edit in "go" or "do" is another word.
//  - the typed text is not itself a real answer to some other card ("take" for "make"): that is a wrong answer.
// Accents do not count as edits (they are already forgiven), and "to" before an English answer is optional.
// The same function marks 1v1, so both players are judged by the same rules.
export const TYPO_MIN_LENGTH = 5;

function gradeTypo(input, card, language) {
  if (card.mode !== 'meaning') return 'bad';
  const intoEnglish = card.dir === 'fr-en';
  const clean = text => (intoEnglish ? norm(text).replace(/^to /, '') : norm(text));
  const typed = language.strip(clean(input));
  const deck = deckOf(card, language);
  if (!typed || realAnswers(deck, language, card.dir).has(typed)) return 'bad';

  const extras = (language.extraAnswers?.[extraKey(card, language)] ?? []).map(clean);
  const accepted = [...(intoEnglish ? deck.meaningsOf(card.v) : deck.formsOf(card.v).map(norm)), ...extras];
  const close = accepted.some(answer => answer.length >= TYPO_MIN_LENGTH && withinOneEdit(typed, language.strip(answer)));
  return close ? 'typo' : 'bad';
}

// Every answer some card of this deck has, in one direction, accents removed: the English meanings of all the items
// for 'fr-en', what may be typed for the language side for 'en-fr'. Built once per deck and direction.
const answerSets = new WeakMap();
function realAnswers(deck, language, dir) {
  if (!answerSets.has(deck)) answerSets.set(deck, {});
  const sets = answerSets.get(deck);
  sets[dir] ??= new Set(deck.items.flatMap(item => (dir === 'fr-en' ? deck.meaningsOf(item) : deck.formsOf(item).map(norm))).map(language.strip));
  return sets[dir];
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
  const deck = deckOf(card, language);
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
    const accepted = deck.meaningsOf(card.v);
    const typed = answer.replace(/^to /, '');
    if (accepted.includes(typed)) return 'ok';
    if (accepted.map(strip).includes(strip(typed))) return 'near';
    return 'bad';
  }

  // Into the language: the infinitive, or for Hindi its romanisation too ("karnā" and, losing the marks, "karna" is near).
  const expected = deck.formsOf(card.v).map(norm);
  if (expected.includes(answer)) return 'ok';
  if (expected.map(strip).includes(strip(answer))) return 'near';
  return 'bad';
}

// Does this result count as a correct answer? A near miss (accents) and a small typo do; giving up ('skip') does not.
export const isCorrect = gradeResult => gradeResult === 'ok' || gradeResult === 'near' || gradeResult === 'typo';

// The correct answer, as shown after answering.
export function expectedText(card, language) {
  if (card.mode === 'conj') return card.expected;
  const deck = deckOf(card, language);
  return card.dir === 'fr-en' ? deck.englishOf(card.v) : deck.promptOf(card.v);
}

// Headline, colour and an optional tip for the feedback box. 'skip' is "I don't know".
// A missing accent is shown as a plain right answer, green, with a gentle reminder (decision 0014): it already scores
// in full, and amber made a right answer look wrong. A spelling slip ('typo') stays amber for now.
export function feedbackFor(gradeResult) {
  const label =
    gradeResult === 'ok' || gradeResult === 'near' ? 'Correct!'
    : gradeResult === 'typo' ? 'Nearly — check the spelling'
    : gradeResult === 'skip' ? 'The answer is'
    : 'Not quite';
  const tone = gradeResult === 'skip' ? 'bad' : gradeResult === 'typo' ? 'near' : gradeResult === 'near' ? 'ok' : gradeResult; // CSS class: ok | near | bad
  const tip = gradeResult === 'near' ? 'Remember the accents' : null;
  return { label, tone, tip };
}
