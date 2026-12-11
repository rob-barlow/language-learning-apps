// The score line: this session's results, the points total, and totals across all saved piles.
// The streak animates: the number pops when it grows and shakes when it breaks, and
// from FLAME_FROM in a row a flame appears that gets bigger with longer runs and puffs out when the streak breaks.
import { useRef } from 'react';

const FLAME_FROM = 3;
const flameSize = n => (n >= 20 ? 'f4' : n >= 10 ? 'f3' : n >= 5 ? 'f2' : 'f1');

export default function Stats({ session, piles, points, saveFailed, onReset }) {
  const sorted = Object.values(piles);
  const known = sorted.filter(p => p === 'always').length;
  const unknown = sorted.filter(p => p === 'dont').length;

  // Remember the streak before the last change (not the last render), so the animation survives unrelated re-renders
  // such as the points total arriving a moment later. Keying the elements on `changes` replays the CSS animation.
  const seen = useRef({ streak: session.streak, prev: session.streak, changes: 0 });
  if (seen.current.streak !== session.streak) {
    seen.current = { streak: session.streak, prev: seen.current.streak, changes: seen.current.changes + 1 };
  }
  const { prev, changes } = seen.current;
  const grew = changes > 0 && session.streak > prev;
  const broke = changes > 0 && session.streak < prev;
  const flameOut = broke && prev >= FLAME_FROM;

  return (
    <div className="stats">
      <span>Session <b id="sCorrect">{session.correct}</b>/<b id="sTotal">{session.total}</b></span>
      <span className="streak">
        Streak <b id="sStreak" key={changes} className={grew ? 'pop' : broke ? 'lost' : undefined}>{session.streak}</b>
        {session.streak >= FLAME_FROM && <span className={`flame ${flameSize(session.streak)}`} aria-hidden="true">🔥</span>}
        {flameOut && <span className="flame out" key={`out${changes}`} aria-hidden="true">🔥</span>}
      </span>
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
