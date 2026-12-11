// The score line: the streak (and this visit's best), the points total, and totals across all saved piles.
// The streak animates: the number pops when it grows and shakes when it breaks, and
// from FLAME_FROM in a row a flame appears that gets bigger with longer runs and puffs out when the streak breaks.
import { useRef } from 'react';

const FLAME_FROM = 3;
const flameSize = n => (n >= 20 ? 'f4' : n >= 10 ? 'f3' : n >= 5 ? 'f2' : 'f1');

export default function Stats({ streak, piles, points, saveFailed, onReset }) {
  const sorted = Object.values(piles);
  const known = sorted.filter(p => p === 'always').length;
  const unknown = sorted.filter(p => p === 'dont').length;

  // Remember the streak before the last change (not the last render), so the animation survives unrelated re-renders
  // such as the points total arriving a moment later. Keying the elements on `changes` replays the CSS animation.
  const seen = useRef({ streak: streak.now, prev: streak.now, changes: 0 });
  if (seen.current.streak !== streak.now) {
    seen.current = { streak: streak.now, prev: seen.current.streak, changes: seen.current.changes + 1 };
  }
  const { prev, changes } = seen.current;
  const grew = changes > 0 && streak.now > prev;
  const broke = changes > 0 && streak.now < prev;
  const flameOut = broke && prev >= FLAME_FROM;

  return (
    <div className="stats">
      <span className="streak">
        Streak <b id="sStreak" key={changes} className={grew ? 'pop' : broke ? 'lost' : undefined}>{streak.now}</b>
        {streak.now >= FLAME_FROM && <span className={`flame ${flameSize(streak.now)}`} aria-hidden="true">🔥</span>}
        {flameOut && <span className="flame out" key={`out${changes}`} aria-hidden="true">🔥</span>}
      </span>
      <span>Best streak <b id="sBest">{streak.best}</b></span>
      <span>Points <b id="sPoints">{typeof points === 'number' ? points.toLocaleString('en-GB') : '…'}</b></span>
      <span>Know it <b id="sLearned">{known}</b></span>
      <span>Don't know <b id="sDont">{unknown}</b></span>
      {saveFailed && <span className="syncerror">Couldn't save to your account</span>}
      <button className="ghost" id="reset" style={{ marginLeft: 'auto', padding: '2px 10px' }} onClick={onReset}>
        Reset progress
      </button>
    </div>
  );
}
