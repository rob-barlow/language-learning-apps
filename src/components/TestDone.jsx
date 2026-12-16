// The result of a vocab test (lib/vocabTest.js): the score, which verbs were right or wrong, whether the stage was
// passed, and the verbs that were missed.

import { STAGES } from '../lib/vocabTest.js';
import { verbLabel } from '../lib/text.js';

export default function TestDone({ sitting, range, stage, onAgain, onNextStage, onHome }) {
  const results = sitting.results ?? [];
  const right = results.filter(r => r.correct).length;
  const missed = results.filter(r => !r.correct);
  const passed = results.length > 0 && missed.length === 0;
  const hasNext = passed && stage < STAGES;
  return (
    <div className="card testdone">
      <p className="score">
        <span className={passed ? 'ok' : 'bad'}>{right}</span>
        <small>{` / ${results.length}`}</small>
      </p>
      <p className="sub">
        {`Vocab ${range.from}–${range.to} · Stage ${stage} of ${STAGES} · `}
        <span className={passed ? 'pill' : 'pill no'}>{passed ? 'Passed' : 'Not passed'}</span>
      </p>
      {/* the test in one row, in the order asked: green right, red wrong */}
      <div className="segments" aria-hidden="true">
        {results.map((r, i) => <i key={i} className={r.correct ? 'on' : 'bad'} />)}
      </div>
      {hasNext && <p className="sub">{`Stage ${stage + 1} is now open.`}</p>}
      {passed && stage === STAGES && <p className="sub">All four stages are passed.</p>}
      {missed.length > 0 && (
        <>
          <p className="sub">Every verb has to be right to pass the stage. Missed:</p>
          <ul className="missed">
            {missed.map(({ verb }) => <li key={verb.verb}><b>{verbLabel(verb)}</b><span>{verb.english}</span></li>)}
          </ul>
        </>
      )}
      <div className="actions">
        {hasNext && <button type="button" onClick={onNextStage}>{`Stage ${stage + 1}`}</button>}
        <button type="button" className={hasNext ? 'ghost' : undefined} onClick={onAgain}>Try again</button>
        <button type="button" className="ghost" onClick={onHome}>Back to Learn</button>
      </div>
    </div>
  );
}
