// "Conjugation tables": a collapsible table comparing how regular verbs of each type are built, one tense at a time (pick the
// tense with the tabs). The stem is grey and the ending bold, so what changes stands out. See lib/regular.js.

import { useState } from 'react';
import language from '@language';
import { regularGroups, regularTable } from '../lib/regular.js';

export default function RegularVerbs() {
  const [tense, setTense] = useState(language.tenses[0].key);
  const groups = regularGroups(language);

  return (
    <details id="regular" className="regular">
      <summary>Conjugation tables</summary>
      <p className="rv-hint">How regular verbs are built, by the ending of the infinitive. Grey is the stem; bold is what changes.</p>
      <div className="rv-tabs" role="tablist" aria-label="Tense">
        {language.tenses.map(({ key, label }) => (
          <button key={key} type="button" role="tab" aria-selected={key === tense} className={key === tense ? 'rv-tab on' : 'rv-tab'} onClick={() => setTense(key)}>
            {label}
          </button>
        ))}
      </div>
      <div className="rv-scroll">
        <table className="rv-table">
          <thead>
            <tr>
              <th />
              {groups.map(g => (
                <th key={g.model}>
                  -{g.ending}
                  <span>{g.model}{g.note ? ` (${g.note})` : ''}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {regularTable(language, tense).map(row => (
              <tr key={row.label}>
                <td>{row.label}</td>
                {row.cells.map((cell, i) => (
                  <td key={i}>
                    {cell.lead}
                    <span className="rv-stem">{cell.stem}</span>
                    <b>{cell.end || '·'}</b>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* what the tense is for, with an example */}
      <p className="rv-about" id="rvAbout">{language.tenses.find(t => t.key === tense).about}</p>
    </details>
  );
}
