// What shows when a sitting is over (or there was nothing to practise): a line about it and the way on.

export default function SittingDone({ sitting, onAnother, onPath }) {
  const empty = sitting.total === 0;
  return (
    <div className="card">
      <p className="prompt">{empty ? 'All caught up' : 'Sitting done'}</p>
      <p className="sub">
        {empty
          ? 'Nothing is due for review and there are no new verbs left to start.'
          : `You went through ${sitting.total} verb${sitting.total === 1 ? '' : 's'}. Your path has been updated.`}
      </p>
      <div className="actions">
        {!empty && <button type="button" onClick={onAnother}>Another sitting</button>}
        <button type="button" className={empty ? undefined : 'ghost'} onClick={onPath}>Back to your path</button>
      </div>
    </div>
  );
}
