// Text helpers for comparing what the user typed with the expected answer.
// Anything that differs between languages (accent rules, pronouns) comes from the language config.

// "été" -> "ete" (removes accents). Letters listed in `keep` are real letters in their own right,
// not accented variants, so they survive: stripAccents('soñar', 'ñ') -> 'soñar', not 'sonar'.
export function stripAccents(s, keep = '') {
  const protectedLetters = [...keep];
  const placeholder = i => String.fromCharCode(0xe000 + i); // private-use characters, never in real text
  let t = s.normalize('NFC');
  protectedLetters.forEach((ch, i) => { t = t.split(ch).join(placeholder(i)); });
  t = t.normalize('NFD').replace(/[̀-ͯ]/g, '');
  protectedLetters.forEach((ch, i) => { t = t.split(placeholder(i)).join(ch); });
  return t;
}

// How a verb is shown: the infinitive, with its romanisation in brackets for a language written in another script
// (Hindi: "करना (karnā)"). The other languages have no `roman` and show the infinitive alone.
// A verb that only exists reflexively has a `label` ("se souvenir") to show; its `verb` stays "souvenir", because that
// is the key for the answer history and the extra answers.
export const verbLabel = v => (v.roman ? `${v.verb} (${v.roman})` : v.label ?? v.verb);

// What a player may type for a verb when translating into the language: the infinitive (with or without its
// label, "se souvenir" or "souvenir"; "se moquer de" also as "se moquer"), or its romanisation.
export const verbForms = v =>
  v.roman ? [v.verb, v.roman] : v.label ? [...new Set([v.label, v.label.replace(/ de$/, ''), v.verb])] : [v.verb];

// Lower-case, straighten apostrophes, collapse whitespace.
export const norm = s =>
  s.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();

// English meanings, as written in the data: "to be, to exist (somewhere)" -> ["be", "exist"].
// Each is an acceptable answer. Commas inside brackets don't separate meanings, and the bracketed
// notes are ignored: "to strip, to rob (votes, mail)" -> ["strip", "rob"].
// A label before a colon is a note too, so only the meaning after it counts:
// "to sit (someone) down; s'asseoir: to sit down" -> ["sit down"] (the label "s'asseoir:" is never typed).
// (The English side is the same for every language.)
export const meanings = english =>
  english
    .split(/[,;](?![^(]*\))/)
    .map(m => norm(m.replace(/\([^)]*\)/g, '').replace(/^[^:]*:/, '')).replace(/^to /, ''))
    .filter(Boolean)
    .filter((m, i, all) => all.indexOf(m) === i); // "sit down" once, not twice

// Every English answer that counts for a verb: its `english`, plus the meaning in `also` when that has one
// ("se lever: to get up" -> "get up"). `also` is only shown after answering, so the card never gives away the French.
export const answerMeanings = v =>
  [...meanings(v.english), ...(v.also?.includes(':') ? meanings(v.also) : [])].filter((m, i, all) => all.indexOf(m) === i);

// Are these two strings at most one edit apart? An edit is a letter added, a letter left out, one letter changed, or two
// neighbouring letters swapped ("beleive" is one edit from "believe"). Equal strings are zero edits, so true.
export function withinOneEdit(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  if (a.length === b.length) {
    while (a[i] === b[i]) i++; // the first place they differ
    // one letter changed, or the two letters here swapped
    return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  while (i < short.length && short[i] === long[i]) i++;
  return short.slice(i) === long.slice(i + 1); // the longer one has one extra letter here
}

// "je suis" -> "suis", using the language's subject-pronoun pattern.
export const dropPronoun = (s, pronouns) => s.replace(pronouns, '');
