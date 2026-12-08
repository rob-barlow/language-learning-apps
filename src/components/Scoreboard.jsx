// The scoreboard: a modal with tabs for All languages and each language, an All-time / This week switch,
// the top players, and (signed in) your own position and your scoreboard name.
// `user` is the signed-in user or null; the board itself is public. `initialLang` is the tab to open on.

import { useEffect, useRef, useState } from 'react';
import { signInUrl } from '../hooks/useUser.js';
import { api } from '../lib/api.js';
import { LANGUAGES } from '../lib/constants.js';
import DisplayNameForm from './DisplayNameForm.jsx';

const TABS = [{ code: 'all', name: 'All languages' }, ...LANGUAGES];
const PERIODS = [{ key: 'all', label: 'All time' }, { key: 'week', label: 'This week' }];
const formatPoints = n => n.toLocaleString('en-GB');

function YourPosition({ you }) {
  if (!you) return null;
  if (you.rank) return <p className="sb-you">{`You are #${you.rank} with ${formatPoints(you.points)} points.`}</p>;
  if (you.points === 0) return <p className="sb-you">You have no points here yet.</p>;
  return (
    <p className="sb-you">
      {`You have ${formatPoints(you.points)} points. ${you.listed ? '' : 'Choose a name below and tick "Show me" to appear on the board.'}`}
    </p>
  );
}

export default function Scoreboard({ user, initialLang, onClose }) {
  const dialog = useRef(null);
  const [lang, setLang] = useState(initialLang); // each site opens on its own language, the home page on 'all'
  const [period, setPeriod] = useState('all');
  const [board, setBoard] = useState(null); // null while loading
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0); // bump to fetch again (after saving your name)

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    api.getScoreboard({ lang, period }).then(
      data => !cancelled && setBoard({ ...data, lang, period }), // remember which board this is
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [lang, period, reload, user?.sub]);

  // The old board stays on screen (dimmed) while the next one is fetched, so the dialog doesn't jump.
  const loading = !board || board.lang !== lang || board.period !== period;

  return (
    <dialog
      ref={dialog}
      className="scoreboard"
      id="scoreboard"
      onClose={onClose} // Esc and the Close button both end up here
      onClick={e => e.target === dialog.current && dialog.current.close()} // a click on the backdrop
    >
      <div className="sb-head">
        <h2>Scoreboard</h2>
        <button type="button" className="ghost" onClick={() => dialog.current.close()}>Close</button>
      </div>

      <div className="sb-tabs" role="tablist" aria-label="Language">
        {TABS.map(t => (
          <button
            key={t.code}
            type="button"
            role="tab"
            aria-selected={lang === t.code}
            className={lang === t.code ? 'sb-tab on' : 'sb-tab'}
            onClick={() => setLang(t.code)}
          >
            {t.name}
          </button>
        ))}
      </div>
      <div className="sb-tabs" role="tablist" aria-label="Period">
        {PERIODS.map(p => (
          <button
            key={p.key}
            type="button"
            role="tab"
            aria-selected={period === p.key}
            className={period === p.key ? 'sb-tab on' : 'sb-tab'}
            onClick={() => setPeriod(p.key)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {failed && <p className="sb-error">Couldn't load the scoreboard.</p>}
      {!failed && !board && <p className="sb-empty">Loading…</p>}
      <div className={loading ? 'sb-board loading' : 'sb-board'}>
        {!failed && board && board.entries.length === 0 && (
          <p className="sb-empty">Nobody is on this board yet. Be the first!</p>
        )}
        {!failed && board && board.entries.length > 0 && (
          <table className="sb-table">
            <tbody>
              {board.entries.map(entry => (
                <tr key={entry.name} className={entry.you ? 'you' : undefined}>
                  <td className="rank">{entry.rank}</td>
                  <td className="name">{entry.name}{entry.you ? ' (you)' : ''}</td>
                  <td className="pts">{formatPoints(entry.points)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {period === 'week' && <p className="sb-hint">Weeks start on Monday at 00:00 UTC.</p>}

      {user ? (
        <>
          {board && <YourPosition you={board.you} />}
          <DisplayNameForm onSaved={() => setReload(n => n + 1)} />
        </>
      ) : (
        <p className="sb-you">
          <a href={signInUrl()}>Sign in</a> to join the scoreboard.
        </p>
      )}
    </dialog>
  );
}
