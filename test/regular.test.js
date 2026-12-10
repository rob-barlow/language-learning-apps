// The "Conjugation tables" are built from model verbs in the verb data (lib/regular.js).

import test from 'node:test';
import assert from 'node:assert/strict';
import { regularGroups, regularTable, splitForm } from '../src/lib/regular.js';
import { dropPronoun } from '../src/lib/text.js';
import fr from '../src/languages/fr/index.js';
import it from '../src/languages/it/index.js';
import es from '../src/languages/es/index.js';

test('a form is split into the auxiliary, the stem and the ending, without its pronoun', () => {
  assert.deepEqual(splitForm('je parle', 'parl', fr.pronouns), { pronoun: 'je', lead: '', stem: 'parl', end: 'e' });
  assert.deepEqual(splitForm("j'ai parlé", 'parl', fr.pronouns), { pronoun: "j'", lead: 'ai', stem: 'parl', end: 'é' });
  assert.deepEqual(splitForm('ils parleront', 'parl', fr.pronouns), { pronoun: 'ils', lead: '', stem: 'parl', end: 'eront' });
  assert.deepEqual(splitForm('il vend', 'vend', fr.pronouns), { pronoun: 'il', lead: '', stem: 'vend', end: '' });
  assert.deepEqual(splitForm('noi abbiamo finito', 'fin', it.pronouns), { pronoun: 'noi', lead: 'abbiamo', stem: 'fin', end: 'ito' });
  assert.deepEqual(splitForm('yo he hablado', 'habl', es.pronouns), { pronoun: 'yo', lead: 'he', stem: 'habl', end: 'ado' });
  assert.deepEqual(splitForm('être', 'xyz', fr.pronouns), { pronoun: '', lead: '', stem: '', end: 'être' }); // not the pattern: all ending
});

for (const [code, language] of Object.entries({ fr, it, es })) {
  test(`${code}: every model verb exists, ends as its type says, and has all six forms in every tense`, () => {
    assert.ok(language.regularVerbs.length >= 3);
    for (const group of regularGroups(language)) {
      const verb = language.verbs.find(v => v.verb === group.model);
      assert.ok(verb, `${group.model} is in the verb data`);
      assert.ok(verb.verb.endsWith(group.ending), `${group.model} ends in -${group.ending}`);
      assert.ok(group.stem.length >= 2);
      for (const { key } of language.tenses) assert.ok(verb.conjugations[key].every(Boolean), `${group.model} ${key}`);
    }
  });

  test(`${code}: the tables put back together are the model verbs' real forms, and every form keeps its stem (the models are regular)`, () => {
    const groups = regularGroups(language);
    for (const { key } of language.tenses) {
      const table = regularTable(language, key);
      assert.equal(table.length, language.persons.length);
      table.forEach((row, person) => {
        assert.equal(row.cells.length, groups.length);
        row.cells.forEach((cell, i) => {
          const real = language.verbs.find(v => v.verb === groups[i].model).conjugations[key][person];
          // the form without its pronoun is: the cell's own auxiliary (if any), the auxiliary the label carries (if any), then the cell
          const bare = dropPronoun(real, language.pronouns).trim();
          const word = cell.stem + cell.end;
          assert.ok(bare.endsWith(word), `${groups[i].model} ${key}[${person}]: ${real}`);
          const before = bare.slice(0, bare.length - word.length).trim(); // everything ahead of the main word
          assert.equal(before, cell.lead || (row.label.endsWith(before) ? before : null), `${groups[i].model} ${key}[${person}] auxiliary: ${real}`);
          assert.equal(cell.stem, groups[i].stem, `${groups[i].model} ${key}[${person}] should keep the stem "${groups[i].stem}": ${real}`);
        });
      });
    }
  });
}

test('the left column reads naturally: "j\'ai" not "je ai", "il/elle a", and every type shares the auxiliary in all three languages', () => {
  const labels = (language, key) => regularTable(language, key).map(row => row.label);
  assert.deepEqual(labels(fr, 'passe_compose'), ["j'ai", 'tu as', 'il/elle a', 'nous avons', 'vous avez', 'ils/elles ont']);
  assert.deepEqual(labels(fr, 'present'), ['je', 'tu', 'il/elle', 'nous', 'vous', 'ils/elles']);
  assert.deepEqual(labels(it, 'passato_prossimo'), ['io ho', 'tu hai', 'lui/lei ha', 'noi abbiamo', 'voi avete', 'loro hanno']);
  assert.deepEqual(labels(es, 'perfecto')[0], 'yo he');
  // when every type takes the same auxiliary it is in the label only, and the cells are just stem and ending
  for (const language of [fr, it, es]) {
    for (const { key } of language.tenses) {
      for (const row of regularTable(language, key)) for (const cell of row.cells) assert.equal(cell.lead, '', `${language.code} ${key} ${row.label}`);
    }
  }
  // types that take different auxiliaries keep their own in the cell
  const mixed = { ...it, regularVerbs: [{ ending: 'are', model: 'parlare' }, { ending: 'ire', model: 'partire' }] };
  const first = regularTable(mixed, 'passato_prossimo')[0];
  assert.equal(first.label, 'io');
  assert.deepEqual(first.cells.map(c => c.lead), ['ho', 'sono']);
});
