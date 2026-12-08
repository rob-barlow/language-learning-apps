// "Challenge a friend": the host picks how common the verbs are and creates the match; the parent then shows the
// waiting room for the new code. See docs/specs/versus-game.md.

import { useState } from 'react';
import { api } from '../../lib/api.js';
import { VERSUS } from '../../lib/versus.js';

const POOL_LABELS = { 100: 'Top 100 (the most common verbs)', 300: 'Top 300', 500: 'Top 500', 1000: 'Top 1000 (everything, hardest)' };

export default function CreateMatch({ onCreated }) {
  const [maxRank, setMaxRank] = useState(VERSUS.DEFAULT_POOL);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  async function create(e) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const { code } = await api.createMatch({ maxRank });
      onCreated(code);
    } catch (err) {
      setError(err.status === 401 ? 'Your sign-in has expired. Please sign in again.' : err.detail || "Couldn't create the match. Please try again.");
      setCreating(false);
    }
  }

  return (
    <form className="vs-create" onSubmit={create}>
      <p className="vs-rules">
        Race a friend over the same verbs. Type each verb's meaning as fast as you can: the first to get{' '}
        <b>{VERSUS.LEAD_TO_WIN} answers ahead</b> wins, or whoever is ahead when 30 seconds are up. Wrong answers cost
        nothing.
      </p>
      <fieldset>
        <legend>Which verbs?</legend>
        {VERSUS.POOLS.map(pool => (
          <label key={pool} className="vs-option">
            <input type="radio" name="pool" value={pool} checked={maxRank === pool} onChange={() => setMaxRank(pool)} />
            {POOL_LABELS[pool]}
          </label>
        ))}
      </fieldset>
      <button type="submit" id="createMatch" disabled={creating}>{creating ? 'Creating…' : 'Create match'}</button>
      {error && <p className="sb-error" role="alert">{error}</p>}
    </form>
  );
}
