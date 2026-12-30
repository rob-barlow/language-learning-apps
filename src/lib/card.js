// A "card" is one question: an item of a deck (a verb, for now) plus how it is being asked.
//
//   { id, deck, v, mode, dir, tense, person, expected, format, options, answerIndex }
//
// deck: the id of the deck `v` belongs to (src/decks/); a card without one is a verbs card (see deckOf).
// v:    the item itself, read only through its deck.
//
// mode 'meaning': translate the verb. dir 'fr-en' means "from the language into English" and
//                 'en-fr' the other way (the codes are historical; they apply to every language).
// mode 'conj':    conjugate it; `tense` (a tense key) and `person` (index into language.persons)
//                 pick the form to type, and `expected` is that form.
// format 'choice' (meaning cards only, a setting): instead of typing, pick from `options` (strings, one of them right:
//                 `answerIndex`). Cards typed as usual have no `format`.

import { decksOf, deckOf } from '../decks/index.js';
import { shuffle } from './draw.js';

// A whole number from 0 to n-1, for `deck.conjugate`.
const randomIndex = n => Math.floor(Math.random() * n);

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
export function choiceOptions(verb, dir, deck, settings, random = Math.random, extra = {}) {
  const text = v => (dir === 'fr-en' ? deck.englishOf(v) : deck.promptOf(v));
  const mine = new Set(deck.meaningsOf(verb));
  const clash = v => deck.keyOf(v) === deck.keyOf(verb) || text(v) === text(verb) || deck.meaningsOf(v).some(m => mine.has(m));

  const top = Math.max(100, ...(settings.bands ?? []), settings.custom?.to ?? 0);
  const near = deck.items.filter(v => v.rank <= top && !clash(v));
  const pool = near.length >= CHOICE_COUNT - 1 ? near : deck.items.filter(v => !clash(v)); // a tiny selection: look further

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

// A card for `verb` of `deck`, asked as `settings` say (mode, direction, format and, for conjugation, the tenses picked).
// A deck with no `conjugate`, or a verb with no forms, gets a meaning card even in conjugation mode.
export function makeCard(verb, settings, id, deck, extra = {}) {
  const conj = settings.mode === 'conj' ? deck.conjugate?.(verb, { tenses: settings.tenses, pick: randomIndex }) : null;
  const card = { id, deck: deck.id, v: verb, mode: conj ? 'conj' : settings.mode === 'conj' ? 'meaning' : settings.mode, dir: settings.dir };
  if (conj) return Object.assign(card, conj);
  if (card.mode === 'meaning' && settings.format === 'choice') {
    Object.assign(card, { format: 'choice' }, choiceOptions(verb, settings.dir, deck, settings, Math.random, extra));
  }
  return card;
}

// The 1v1 race deals verbs by popularity rank (1 = most common) so both players get the same questions; this turns
// a rank into a card: a meaning question, by default language -> English (shown "aller", type "go"); dir 'en-fr'
// asks the other way (shown "go", type "aller"). Same rank and dir, same card.
// -> null if this language has no verb with that rank. `id` is only a key for React.
// Versus is verbs only, so these two work on the Verbs deck whichever deck the page has open.
const itemsByRank = new WeakMap(); // deck -> Map(rank -> item), built once

function itemWithRank(rank, deck) {
  if (!itemsByRank.has(deck)) itemsByRank.set(deck, new Map(deck.items.map(item => [item.rank, item])));
  return itemsByRank.get(deck).get(rank);
}

export function cardFromRank(rank, language, id = rank, dir = 'fr-en') {
  const deck = decksOf(language).verbs;
  const verb = itemWithRank(rank, deck);
  return verb ? { id, deck: deck.id, v: verb, mode: 'meaning', dir } : null;
}

// The card for one place in a 1v1 match, from the verb rank and the roll the server dealt with it, and the match's
// settings ({ mode: 'meaning' | 'conj' | 'both' | 'choice', dir, tenses, bands }). Both players run this on the same
// numbers and the same verb data, so they always get the same question: the server needs to know nothing about
// tenses, forms or options.
// - A meaning match has no rolls and this is just cardFromRank.
// - 'choice' is a meaning question with four options to pick from; the roll seeds the choosing and the order of the
//   options (seededRandom), so both players see the same options in the same order.
// - Otherwise the roll picks, in turn: meaning or conjugation (odd = conjugation, in 'both'), then the tense, then
//   the person, from only those the verb really has a form for (`conjugate` takes numbers off the roll for that).
export function cardFromDeal(rank, roll, language, id = rank, settings = {}) {
  const { mode = 'meaning', dir = 'fr-en', tenses } = settings;
  const deck = decksOf(language).verbs;
  const verb = itemWithRank(rank, deck);
  if (!verb) return null;
  const meaning = { id, deck: deck.id, v: verb, mode: 'meaning', dir };
  if (mode === 'choice' && Number.isInteger(roll)) {
    return { ...meaning, format: 'choice', ...choiceOptions(verb, dir, deck, settings, seededRandom(roll)) };
  }
  if (mode === 'meaning' || mode === 'choice' || !Number.isInteger(roll) || (mode === 'both' && roll % 2 === 0)) return meaning;

  let rest = mode === 'both' ? Math.floor(roll / 2) : roll;
  const pick = n => {
    const index = rest % n;
    rest = Math.floor(rest / n);
    return index;
  };
  const conj = deck.conjugate(verb, { tenses, pick });
  return conj ? { ...meaning, mode: 'conj', ...conj } : meaning; // a verb with no forms at all has nothing to conjugate
}

// What to show for a card: a small label, the big prompt, and a line underneath.
export function describeCard(card, language) {
  const { v } = card;
  const deck = deckOf(card, language);
  if (card.mode === 'conj') {
    const tense = language.tenses.find(t => t.key === card.tense);
    return {
      tag: 'Conjugate · ' + tense.label,
      prompt: deck.promptOf(v),
      sub: deck.englishOf(v) + ' — ' + language.persons[card.person],
    };
  }
  if (card.dir === 'fr-en') {
    return { tag: `${language.name} → English`, prompt: deck.promptOf(v), sub: '#' + v.rank };
  }
  return { tag: `English → ${language.name}`, prompt: deck.englishOf(v), sub: 'Type the infinitive · #' + v.rank };
}

// The question as one short line, for lists and the "last answer" line: "aller" for a meaning card, "aller (présent, je)"
// for a conjugation one, so it is clear which form was asked.
export function questionText(card, language) {
  const { prompt } = describeCard(card, language);
  if (card.mode !== 'conj') return prompt;
  return `${prompt} (${language.tenses.find(t => t.key === card.tense).label}, ${language.persons[card.person]})`;
}

// The fields that say which question a report is about (the API's POST /reports body, plus `typed`): the item's key
// and the mode, then the direction for a meaning card or the tense and person for a conjugation card. Together they are
// the same card key as `extraKey` in grade.js, which is how a reviewed report becomes an extra accepted answer.
// (The API calls the item's key `verb`; it is the infinitive, as it always was.)
export function reportBody(card, typed, language) {
  const which = card.mode === 'conj' ? { tense: card.tense, person: card.person } : { dir: card.dir };
  return { verb: deckOf(card, language).keyOf(card.v), mode: card.mode, ...which, typed };
}
