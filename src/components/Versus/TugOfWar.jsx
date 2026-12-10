// The tug-of-war bar. The marker starts in the middle and slides toward whoever is ahead; you are always on the
// left, so being ahead moves it left. Reaching either end is a win. It never relies on colour alone: there is a line
// of text under it that screen readers announce too.

import { leadText } from '../../lib/matchState.js';

// Always 11 marks along the bar, however long the race: they are only a guide. In a 30 second race (a lead of 5 wins)
// there is one for every step.
const STEPS = Array.from({ length: 11 }, (_, i) => i);

// `limit` is the lead that wins early, which depends on how long the race is.
export default function TugOfWar({ tug, lead, limit }) {
  // tug +limit (you are winning) is the left end, -limit the right end
  const left = 50 - (tug / limit) * 50;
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
