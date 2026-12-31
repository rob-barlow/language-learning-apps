// The logic of the review tool (no database, no files, so `npm test` can test it): grouping players' reports, checking
// each against the language data, deciding what to accept, and writing the extra-answers file.
// Design: docs/specs/answer-feedback.md, decision 0008.

import { DEFAULT_DECK, decksOf } from '../../src/decks/index.js';
import { extraKeyFor, grade, expectedText } from '../../src/lib/grade.js';

// Rows of answer_reports (status 'new' or 'rejected') -> one group per deck, card and typed answer that still has a `new`
// report. (The column that holds the item's key is still called `verb`, whatever the deck; see the API's migration 0010.) `id` is the lowest id in the group: it is what you pass to `accept` and `reject`, and it stays the same when
// more players report the same thing later. `players` counts different players among the new reports.
export function groupReports(rows) {
  const groups = new Map();
  for (const row of rows) {
    const deck = row.deck ?? DEFAULT_DECK;
    const key = extraKeyFor(deck, row.verb, row); // a report holds the item's key already
    const groupKey = `${row.lang}|${key}|${row.typed}`;
    if (!groups.has(groupKey)) {
      groups.set(groupKey, { lang: row.lang, key, deck, item: row.verb, mode: row.mode, dir: row.dir, tense: row.tense, person: row.person, typed: row.typed, ids: [], senders: new Set(), rejectedBefore: 0 });
    }
    const group = groups.get(groupKey);
    if (row.status === 'new') {
      group.ids.push(row.id);
      group.senders.add(row.user_sub);
    } else if (row.status === 'rejected') {
      group.rejectedBefore += 1;
    }
  }
  return [...groups.values()]
    .filter(g => g.ids.length > 0)
    .map(({ senders, ...g }) => ({ ...g, id: Math.min(...g.ids), players: senders.size }))
    .sort((a, b) => a.lang.localeCompare(b.lang) || a.deck.localeCompare(b.deck) || b.players - a.players || a.id - b.id);
}

// What the language data says about a group: { problem } if the report cannot be a real card, otherwise
// { expected, alreadyCounts } (alreadyCounts: the normal marking, without any extras, already accepts it).
export function inspect(group, language) {
  const deck = decksOf(language)[group.deck];
  if (!deck) return { problem: `${language.code} has no ${group.deck} deck` };
  const v = deck.items.find(x => deck.keyOf(x) === group.item);
  if (!v) return { problem: `${language.code} has no "${group.item}" in its ${deck.id} deck` };
  let card;
  if (group.mode === 'meaning') {
    if (!['fr-en', 'en-fr'].includes(group.dir)) return { problem: `bad direction "${group.dir}"` };
    card = { deck: deck.id, mode: 'meaning', dir: group.dir, v };
  } else {
    if (!deck.conjugate) return { problem: `the ${deck.id} deck has no conjugation cards` };
    if (!language.tenses.some(t => t.key === group.tense)) return { problem: `${language.code} has no tense "${group.tense}"` };
    const expected = v.conjugations[group.tense]?.[group.person];
    if (!expected) return { problem: `"${group.item}" has no ${group.tense} form for person ${group.person}` };
    card = { deck: deck.id, mode: 'conj', v, tense: group.tense, person: group.person, expected };
  }
  const alreadyCounts = grade(group.typed, card, { ...language, extraAnswers: undefined }) !== 'bad';
  return { expected: expectedText(card, language), alreadyCounts };
}

// Decide what accepting or rejecting the groups with these ids (`wanted`) means. Nothing is applied here.
// -> { additions: [{ lang, key, typed }], markIds, notes, problems }. If `problems` is not empty, apply nothing.
export function planDecision(decision, wanted, groups, languages) {
  const plan = { additions: [], markIds: [], notes: [], problems: [] };
  for (const id of wanted) {
    const group = groups.find(g => g.id === id);
    if (!group) {
      plan.problems.push(`#${id}: no group with that number (run list again; a group is named after its lowest report id)`);
      continue;
    }
    if (decision === 'accept') {
      const found = inspect(group, languages[group.lang]);
      if (found.problem) {
        plan.problems.push(`#${id}: ${found.problem}. Reject it instead.`);
        continue;
      }
      if (found.alreadyCounts) plan.notes.push(`#${id}: "${group.typed}" already counts for ${group.key}; marked accepted, nothing added.`);
      else plan.additions.push({ lang: group.lang, key: group.key, typed: group.typed });
    }
    plan.markIds.push(...group.ids);
  }
  return plan;
}

// extras (the object in an extra-answers.js) + one more answer -> a new object; adding twice changes nothing.
export function addExtra(extras, key, typed) {
  const list = extras[key] ?? [];
  return list.includes(typed) ? extras : { ...extras, [key]: [...list, typed] };
}

const HEADER = `// Extra answers that count as correct but are never shown: players reported them and the owner approved them.
// Written by the review script (tools/reports), not by hand (see docs/specs/answer-feedback.md).
//
//   "<verb>|meaning|<dir>"            -> English meanings or verbs, as typed, lower case
//   "<verb>|conj|<tense key>|<person>" -> forms, with or without the pronoun (person = index into \`persons\`)
`;

// The text of an extra-answers.js file: keys in alphabetical order, one per line, so diffs stay small.
export function renderExtras(extras) {
  const keys = Object.keys(extras).sort();
  if (keys.length === 0) return `${HEADER}export default {};\n`;
  const lines = keys.map(key => `  ${JSON.stringify(key)}: ${JSON.stringify(extras[key])},`);
  return `${HEADER}export default {\n${lines.join('\n')}\n};\n`;
}

// 'fr-en' is the app's code for "the language being learned to English" on every site (Spanish verbs use it too),
// so say it in words.
const direction = (dir, name) => (dir === 'fr-en' ? `${name} → English` : dir === 'en-fr' ? `English → ${name}` : dir);

// The list the owner reads. `languages` maps a code to its language data (for the expected answer).
export function formatList(groups, languages) {
  if (groups.length === 0) return 'No new reports.';
  const out = [];
  let lang = null;
  for (const g of groups) {
    if (g.lang !== lang) {
      lang = g.lang;
      out.push(`${languages[lang]?.name ?? lang}`);
    }
    const found = languages[g.lang] ? inspect(g, languages[g.lang]) : { problem: `unknown language ${g.lang}` };
    const card = g.mode === 'meaning' ? `meaning, ${direction(g.dir, languages[g.lang]?.name ?? g.lang)}` : `${g.tense}, person ${g.person}`;
    const note = found.problem ? `NOT A REAL CARD: ${found.problem}` : found.alreadyCounts ? 'already counts' : `expected: ${found.expected}`;
    const name = g.deck === DEFAULT_DECK ? g.item : `${g.deck}: ${g.item}`;
    out.push(`  #${g.id}  ${name} (${card})  typed: "${g.typed}"  ${g.players} player${g.players === 1 ? '' : 's'}  ${note}`);
    if (g.rejectedBefore) out.push(`       (rejected ${g.rejectedBefore} time${g.rejectedBefore === 1 ? '' : 's'} before)`);
  }
  out.push('', 'Accept: node review.mjs accept <#...> --remote     Reject: node review.mjs reject <#...> --remote');
  return out.join('\n');
}
