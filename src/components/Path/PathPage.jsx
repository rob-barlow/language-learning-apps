// The language's home page: where you are, and a way into practice. The roadmap is the main thing; "Free practice" is
// the old page with all its settings.

import Roadmap from './Roadmap.jsx';
import { knownCount } from '../../lib/roadmap.js';

export default function PathPage({ blocks, frontier, plan, points, onPractise, onPractiseNext, onPractiseGroup, planWithin, onFreePractice }) {
  const total = blocks.reduce((n, b) => n + b.verbs.length, 0);
  return (
    <>
      <div className="stats">
        <span>Points <b>{typeof points === 'number' ? points.toLocaleString('en-GB') : '…'}</b></span>
        <span>Vocab known <b>{knownCount(blocks)}</b> of {total.toLocaleString('en-GB')}</span>
      </div>
      <Roadmap
        blocks={blocks}
        frontier={frontier}
        plan={plan}
        onPractise={onPractise}
        onPractiseNext={onPractiseNext}
        onPractiseGroup={onPractiseGroup}
        planWithin={planWithin}
      />
      <section className="panel free">
        <h2>Free practice</h2>
        <p className="sub">Pick your own verbs, tenses and question types.</p>
        <button type="button" className="ghost" onClick={onFreePractice}>Start</button>
      </section>
    </>
  );
}
