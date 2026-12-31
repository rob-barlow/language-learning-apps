import { countOf } from '../decks/index.js';

// What shows when a sitting is over (or there was nothing to practise): a line about it and the way on. `block` is the
// range of a block of the path when that is what was practised.

export default function SittingDone({ deck, sitting, block = null, onAnother, onPath }) {
  const empty = sitting.total === 0;
  return (
    <div className="card">
      <p className="prompt">{empty ? 'All caught up' : block ? `Vocab ${block.from}–${block.to} done` : 'Practice Session Complete'}</p>
      <p className="sub">
        {empty
          ? `Nothing is due for review and there are no new ${deck.names.many} left to start.`
          : block
            ? `Every ${deck.names.one} of this block was answered right at step 4 (typing the answer from English). Your progress has been updated.`
            : `You went through ${countOf(deck, sitting.total)}. Your progress has been updated.`}
      </p>
      <div className="actions">
        {!empty && <button type="button" onClick={onAnother}>{block ? 'Practise again' : 'Another practice session'}</button>}
        <button type="button" className={empty ? undefined : 'ghost'} onClick={onPath}>Back to home</button>
      </div>
    </div>
  );
}
