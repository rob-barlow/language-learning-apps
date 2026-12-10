// The "Conjugation tables": for each tense, how a regular verb of each type (-er, -ir, -re in French) is built.
//
// There is no separate data for this: a model verb of each type is taken from the verb data (language.regularVerbs lists
// them) and every form is split into the part that stays, the stem (the infinitive without its ending), and the
// ending that changes. So the tables always agree with what the quiz asks, and a test checks that each model verb really
// is regular. Compound tenses ("ai parlé", "ho finito", "he hablado") keep the auxiliary as it is and split the participle.

import { dropPronoun } from './text.js';

// One form -> { pronoun, lead, stem, end }: the subject pronoun as written ("je", "j'"), then lead, which is what comes
// before the main verb word (the auxiliary, "ai"), then the stem and the ending of the main word. A form that does not
// start with the stem (an irregular model) has an empty stem and is all ending, which the test refuses.
export function splitForm(form, stem, pronouns) {
  const pronoun = form.match(pronouns)?.[0].trim() ?? '';
  const words = dropPronoun(form, pronouns).trim().split(' ');
  const main = words.pop();
  const k = main.startsWith(stem) ? stem.length : 0;
  return { pronoun, lead: words.join(' '), stem: main.slice(0, k), end: main.slice(k) };
}

// The groups for a language: [{ ending, model, note?, stem }] with the model's stem filled in.
export function regularGroups(language) {
  return language.regularVerbs.map(group => ({ ...group, stem: group.model.slice(0, -group.ending.length) }));
}

// The table for one tense: one row per person, one cell per verb type, in the language's order.
// -> [{ label, cells: [{ lead, stem, end }, ...] }]
// `label` is the left-hand column: the person with the auxiliary that all the types share, so a compound tense reads
// "j'ai" | parlé | fini | vendu rather than "je" | "ai parlé" (which looks like "je ai"). The pronoun is taken from the
// real form, so an elided one shows as written ("j'ai"); otherwise it is the person's label ("il/elle a"). If the types
// do not share the auxiliary (some take être, some avoir), each cell keeps its own.
export function regularTable(language, tenseKey) {
  const groups = regularGroups(language).map(group => ({
    ...group,
    forms: language.verbs.find(v => v.verb === group.model).conjugations[tenseKey],
  }));
  return language.persons.map((person, i) => {
    const cells = groups.map(group => splitForm(group.forms[i], group.stem, language.pronouns));
    const shared = cells.every(cell => cell.lead === cells[0].lead);
    const elided = /['’]$/.test(cells[0].pronoun);
    const who = elided ? cells[0].pronoun : person;
    const aux = shared ? cells[0].lead : '';
    const label = elided ? who + aux : [who, aux].filter(Boolean).join(' '); // "j'" + "ai" but "il/elle" + " " + "a"
    return {
      label,
      cells: cells.map(({ lead, stem, end }) => ({ lead: shared ? '' : lead, stem, end })),
    };
  });
}
