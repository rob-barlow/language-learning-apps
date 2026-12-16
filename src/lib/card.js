// A "card" is one question: a verb plus how it is being asked.
//
//   { id, v, mode, dir, tense, person, expected, format, options, answerIndex }
//
// mode 'meaning': translate the verb. dir 'fr-en' means "from the language into English" and
//                 'en-fr' the other way (the codes are historical; they apply to every language).
// mode 'conj':    conjugate it; `tense` (a tense key) and `person` (index into language.persons)
//                 pick the form to type, and `expected` is that form.
// format 'choice' (meaning cards only, a setting): instead of typing, pick from `options` (strings, one of them right:
//                 `answerIndex`). Cards typed as usual have no `format`.

import { shuffle } from './deck.js';
import { answerMeanings, verbLabel } from './text.js';

const randomItem = items => items[Math.floor(Math.random() * items.length)];

// How many options a multiple choice card offers, the right one included.
export const CHOICE_COUNT = 4;

// A repeatable source of random numbers in [0, 1) from a whole-number seed (mulberry32): the same seed gives the same
// sequence, which is how both players of a 1v1 match get the same multiple choice options from the server's roll.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The options for a multiple choice meaning card: the right answer and wrong ones, in a random order (`random` is
// Math.random, or a seeded one to repeat the same options).
// -> { options: [string], answerIndex }. Going language -> English the options are English meanings (as the verb's
// `english` is written, with its hints such as "(permanent)"); English -> language they are the infinitives.
// The wrong ones are never a verb that shares a meaning with the right answer ("to start" and "to begin" must not
// both be offered), so exactly one option is right. Where they come from:
//   extra.session  the verbs being practised right now (an array, or a function that gives one, so it is only worked out
//                  for a multiple choice card). The wrong options are drawn from these, so a player cannot learn "the odd
//                  one out" of a fixed set of options; only when the session has too few other verbs are the rest taken
//                  from the ranks of the selection, as before. A 1v1 race gives none: its options are dealt by seed.
//   extra.avoid    the wrong options this verb was asked with last time: verbs not among them are drawn first, so the
//                  options change from one asking to the next as far as the session allows.
export function choiceOptions(verb, dir, language, settings, random = Math.random, extra = {}) {
  const text = v => (dir === 'fr-en' ? v.english : verbLabel(v));
  const mine = new Set(answerMeanings(verb));
  const clash = v => v.verb === verb.verb || text(v) === text(verb) || answerMeanings(v).some(m => mine.has(m));

  const top = Math.max(100, ...(settings.bands ?? []), settings.custom?.to ?? 0);
  const near = language.verbs.filter(v => v.rank <= top && !clash(v));
  const pool = near.length >= CHOICE_COUNT - 1 ? near : language.verbs.filter(v => !clash(v)); // a tiny selection: look further

  const wrong = [];
  const take = candidates => {
    for (const v of candidates) {
      if (wrong.length === CHOICE_COUNT - 1) break;
      if (!wrong.some(w => text(w) === text(v))) wrong.push(v);
    }
  };
  const session = typeof extra.session === 'function' ? extra.session() : extra.session;
  if (session) {
    const avoid = new Set(extra.avoid ?? []);
    const fresh = shuffle(session.filter(v => !clash(v)), random);
    take([...fresh.filter(v => !avoid.has(text(v))), ...fresh.filter(v => avoid.has(text(v)))]);
  }
  take(shuffle([...pool], random)); // too few in the session: top up from the selection's ranks
  const options = shuffle([verb, ...wrong], random);
  return { options: options.map(text), answerIndex: options.indexOf(verb) };
}

export function makeCard(verb, settings, id, language, extra = {}) {
  const card = { id, v: verb, mode: settings.mode, dir: settings.dir };
  if (settings.mode === 'meaning' && settings.format === 'choice') {
    Object.assign(card, { format: 'choice' }, choiceOptions(verb, settings.dir, language, settings, Math.random, extra));
  }
  if (settings.mode === 'conj') {
    // Some verbs have gaps (empty strings) for forms that don't exist; only ask about real ones.
    // Only the tenses the user picked (settings.tenses; null = all).
    const wanted = settings.tenses ?? language.tenses.map(t => t.key);
    const tenses = language.tenses.map(t => t.key)
      .filter(key => wanted.includes(key) && verb.conjugations[key].some(Boolean));
    // This verb has none of the chosen tenses (e.g. a defective verb): fall back to any it has.
    if (!tenses.length) tenses.push(...language.tenses.map(t => t.key).filter(key => verb.conjugations[key].some(Boolean)));
    card.tense = randomItem(tenses);
    const forms = verb.conjugations[card.tense];
    card.person = randomItem(forms.map((form, i) => (form ? i : -1)).filter(i => i >= 0));
    card.expected = forms[card.person];
  }
  return card;
}

// The 1v1 race deals verbs by popularity rank (1 = most common) so both players get the same questions; this turns
// a rank into a card: a meaning question, by default language -> English (shown "aller", type "go"); dir 'en-fr'
// asks the other way (shown "go", type "aller"). Same rank and dir, same card.
// -> null if this language has no verb with that rank. `id` is only a key for React.
const verbsByRank = new WeakMap(); // language -> Map(rank -> verb), built once

function verbWithRank(rank, language) {
  if (!verbsByRank.has(language)) verbsByRank.set(language, new Map(language.verbs.map(v => [v.rank, v])));
  return verbsByRank.get(language).get(rank);
}

export function cardFromRank(rank, language, id = rank, dir = 'fr-en') {
  const verb = verbWithRank(rank, language);
  return verb ? { id, v: verb, mode: 'meaning', dir } : null;
}

// The card for one place in a 1v1 match, from the verb rank and the roll the server dealt with it, and the match's
// settings ({ mode: 'meaning' | 'conj' | 'both' | 'choice', dir, tenses, bands }). Both players run this on the same
// numbers and the same verb data, so they always get the same question: the server needs to know nothing about
// tenses, forms or options.
// - A meaning match has no rolls and this is just cardFromRank.
// - 'choice' is a meaning question with four options to pick from; the roll seeds the choosing and the order of the
//   options (seededRandom), so both players see the same options in the same order.
// - Otherwise the roll picks, in turn: meaning or conjugation (odd = conjugation, in 'both'), then the tense, then
//   the person, from only those the verb really has a form for.
export function cardFromDeal(rank, roll, language, id = rank, settings = {}) {
  const { mode = 'meaning', dir = 'fr-en', tenses: picked } = settings;
  const verb = verbWithRank(rank, language);
  if (!verb) return null;
  const meaning = { id, v: verb, mode: 'meaning', dir };
  if (mode === 'choice' && Number.isInteger(roll)) {
    return { ...meaning, format: 'choice', ...choiceOptions(verb, dir, language, settings, seededRandom(roll)) };
  }
  if (mode === 'meaning' || mode === 'choice' || !Number.isInteger(roll) || (mode === 'both' && roll % 2 === 0)) return meaning;

  const has = key => verb.conjugations[key]?.some(Boolean);
  const keys = language.tenses.map(t => t.key);
  // The host's tenses (none given, or none we know: all of them); a verb without any of those falls back to its own.
  let choices = keys.filter(key => (picked?.length ? picked.includes(key) : true) && has(key));
  if (!choices.length) choices = keys.filter(has);
  if (!choices.length) return meaning; // a verb with no forms at all
  let rest = mode === 'both' ? Math.floor(roll / 2) : roll;
  const tense = choices[rest % choices.length];
  rest = Math.floor(rest / choices.length);
  const forms = verb.conjugations[tense];
  const persons = forms.map((form, i) => (form ? i : -1)).filter(i => i >= 0);
  const person = persons[rest % persons.length];
  return { id, v: verb, mode: 'conj', dir, tense, person, expected: forms[person] };
}

// What to show for a card: a small label, the big prompt, and a line underneath.
export function describeCard(card, language) {
  const { v } = card;
  if (card.mode === 'conj') {
    const tense = language.tenses.find(t => t.key === card.tense);
    return {
      tag: 'Conjugate · ' + tense.label,
      prompt: verbLabel(v),
      sub: v.english + ' — ' + language.persons[card.person],
    };
  }
  if (card.dir === 'fr-en') {
    return { tag: `${language.name} → English`, prompt: verbLabel(v), sub: '#' + v.rank };
  }
  return { tag: `English → ${language.name}`, prompt: v.english, sub: 'Type the infinitive · #' + v.rank };
}

// The question as one short line, for lists and the "last answer" line: "aller" for a meaning card, "aller (présent, je)"
// for a conjugation one, so it is clear which form was asked.
export function questionText(card, language) {
  const { prompt } = describeCard(card, language);
  if (card.mode !== 'conj') return prompt;
  return `${prompt} (${language.tenses.find(t => t.key === card.tense).label}, ${language.persons[card.person]})`;
}

// The fields that say which question a report is about (the API's POST /reports body, plus `typed`): the verb and
// the mode, then the direction for a meaning card or the tense and person for a conjugation card. Together they are
// the same card key as `extraKey` in grade.js, which is how a reviewed report becomes an extra accepted answer.
export function reportBody(card, typed) {
  const which = card.mode === 'conj' ? { tense: card.tense, person: card.person } : { dir: card.dir };
  return { verb: card.v.verb, mode: card.mode, ...which, typed };
}
