// "My piles": the collapsible list of every verb the user has sorted, with buttons to move them.

import { useState } from 'react';
import language from '@language';
import { PILES } from '../lib/constants.js';
import { verbLabel } from '../lib/text.js';

function PileSection({ pile, piles, setPile }) {
  const verbs = language.verbs.filter(v => piles[v.verb] === pile);
  const otherPiles = Object.keys(PILES).filter(p => p !== pile);

  return (
    <>
      <h3>{`${PILES[pile]} (${verbs.length})`}</h3>
      {verbs.length === 0 && <p className="empty">Empty</p>}
      {verbs.map(v => (
        <div className="prow" key={v.verb}>
          <span className="ptxt">
            <b>{verbLabel(v)}</b>{' — ' + v.english}
          </span>
          {otherPiles.map(target => (
            <button type="button" className="ghost small" key={target} onClick={() => setPile(v.verb, target)}>
              {`→ ${PILES[target]}`}
            </button>
          ))}
        </div>
      ))}
    </>
  );
}

export default function PilesPanel({ piles, setPile }) {
  const [open, setOpen] = useState(false);

  return (
    <details id="piles" className="piles" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>My piles</summary>
      <div id="pilesPanel">
        {/* only built while open: it can list hundreds of verbs */}
        {open && Object.keys(PILES).map(pile => (
          <PileSection key={pile} pile={pile} piles={piles} setPile={setPile} />
        ))}
      </div>
    </details>
  );
}
