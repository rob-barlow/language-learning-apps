// The score line: this session's results, the points total, and totals across all saved piles.

export default function Stats({ session, piles, points, saveFailed, onReset }) {
  const sorted = Object.values(piles);
  const known = sorted.filter(p => p === 'always').length;
  const unknown = sorted.filter(p => p === 'dont').length;

  return (
    <div className="stats">
      <span>Session <b id="sCorrect">{session.correct}</b>/<b id="sTotal">{session.total}</b></span>
      <span>Streak <b id="sStreak">{session.streak}</b></span>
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
