// The tug-of-war bar. The marker starts in the middle and slides toward whoever is ahead; you are always on the
// left, so being ahead moves it left. Reaching either end is a win. It never relies on colour alone: there is a line
// of text under it that screen readers announce too.

import { leadText } from '../../lib/matchState.js';
import { VERSUS } from '../../lib/versus.js';

const STEPS = Array.from({ length: 2 * VERSUS.LEAD_TO_WIN + 1 }, (_, i) => i); // 11 marks, from -5 to +5

export default function TugOfWar({ tug, lead }) {
  // tug +5 (you are winning) is the left end, -5 the right end
  const left = 50 - (tug / VERSUS.LEAD_TO_WIN) * 50;
  return (
    <div className="tug">
      <div className="tug-track" id="raceTug" role="img" aria-label={leadText(lead)}>
        <span className="tug-goal tug-goal-me" />
        <span className="tug-goal tug-goal-them" />
        {STEPS.map(i => (
          <span key={i} className="tug-step" style={{ left: `${(i / (STEPS.length - 1)) * 100}%` }} />
        ))}
        <span className="tug-marker" id="tugMarker" data-tug={tug} style={{ left: `${left}%` }} />
      </div>
      <p className="tug-lead" id="raceLead" aria-live="polite">{leadText(lead)}</p>
    </div>
  );
}
