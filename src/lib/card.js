// A "card" is one question: a verb plus how it is being asked.
//
//   { id, v, mode, dir, tense, person, expected }
//
// mode 'meaning': translate the verb. dir 'fr-en' means "from the language into English" and
//                 'en-fr' the other way (the codes are historical; they apply to every language).
// mode 'conj':    conjugate it; `tense` (a tense key) and `person` (index into language.persons)
//                 pick the form to type, and `expected` is that form.

const randomItem = items => items[Math.floor(Math.random() * items.length)];

export function makeCard(verb, settings, id, language) {
  const card = { id, v: verb, mode: settings.mode, dir: settings.dir };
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

export function cardFromRank(rank, language, id = rank, dir = 'fr-en') {
  if (!verbsByRank.has(language)) verbsByRank.set(language, new Map(language.verbs.map(v => [v.rank, v])));
  const verb = verbsByRank.get(language).get(rank);
  return verb ? { id, v: verb, mode: 'meaning', dir } : null;
}

// What to show for a card: a small label, the big prompt, and a line underneath.
export function describeCard(card, language) {
  const { v } = card;
  if (card.mode === 'conj') {
    const tense = language.tenses.find(t => t.key === card.tense);
    return {
      tag: 'Conjugate · ' + tense.label,
      prompt: v.verb,
      sub: v.english + ' — ' + language.persons[card.person],
    };
  }
  if (card.dir === 'fr-en') {
    return { tag: `${language.name} → English`, prompt: v.verb, sub: '#' + v.rank };
  }
  return { tag: `English → ${language.name}`, prompt: v.english, sub: 'Type the infinitive · #' + v.rank };
}

// The fields that say which question a report is about (the API's POST /reports body, plus `typed`): the verb and
// the mode, then the direction for a meaning card or the tense and person for a conjugation card. Together they are
// the same card key as `extraKey` in grade.js, which is how a reviewed report becomes an extra accepted answer.
export function reportBody(card, typed) {
  const which = card.mode === 'conj' ? { tense: card.tense, person: card.person } : { dir: card.dir };
  return { verb: card.v.verb, mode: card.mode, ...which, typed };
}
