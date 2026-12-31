// Learn, the language's home page: where you are, and a way into practice. The roadmap is the whole page; free
// practice (the old page with all its settings) is in the menu.

import Roadmap from './Roadmap.jsx';
import { knownCount } from '../../lib/roadmap.js';

export default function PathPage({ deck, blocks, frontier, plan, points, onPractiseNext, onOpenGroup, dueIn }) {
  return (
    <>
      <div className="stats">
        <span>Points <b>{typeof points === 'number' ? points.toLocaleString('en-GB') : '…'}</b></span>
        <span>Vocab known <b>{knownCount(blocks)}</b></span>
      </div>
      <Roadmap
        deck={deck}
        blocks={blocks}
        frontier={frontier}
        plan={plan}
        onPractiseNext={onPractiseNext}
        onOpenGroup={onOpenGroup}
        dueIn={dueIn}
      />
    </>
  );
}
