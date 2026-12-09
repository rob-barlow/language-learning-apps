// "Join a match": for someone who was told the code (or pasted the whole link) rather than clicking the link.
// The code is checked with the server first, so a wrong one is reported here and the player stays on this screen;
// only a match that exists is opened (by the parent, exactly as if the link had been clicked).

import { useState } from 'react';
import { api } from '../../lib/api.js';
import { codeFromText } from '../../lib/matchLink.js';

const NOT_FOUND = 'Match not found. Check the code and try again.';

export default function JoinMatch({ onJoin, onBack }) {
  const [text, setText] = useState('');
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState(null);

  async function join(e) {
    e.preventDefault();
    const code = codeFromText(text);
    if (!code) return setError(NOT_FOUND); // cannot be a code, so there is nothing to ask the server
    setJoining(true);
    setError(null);
    try {
      await api.findMatch(code);
      onJoin(code);
    } catch (err) {
      setError(
        err.status === 404 ? NOT_FOUND
        : err.status === 401 ? 'Your sign-in has expired. Please sign in again.'
        : "Couldn't check that code. Please try again.",
      );
      setJoining(false);
    }
  }

  return (
    <form className="vs-join" onSubmit={join} autoComplete="off">
      <p className="vs-rules">Enter the code or link your friend sent you.</p>
      <div className="sb-name-row">
        <input
          type="text"
          id="joinCode"
          value={text}
          onChange={e => { setText(e.target.value); setError(null); }}
          placeholder="Match code or link"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Match code or link"
        />
      </div>
      {error && <p className="sb-error" role="alert">{error}</p>}
      <div className="vs-actions">
        <button type="button" className="ghost" id="vsBack" onClick={onBack}>← Back</button>
        <button type="submit" id="joinMatch" disabled={joining || text.trim() === ''}>{joining ? 'Joining…' : 'Join'}</button>
      </div>
    </form>
  );
}
