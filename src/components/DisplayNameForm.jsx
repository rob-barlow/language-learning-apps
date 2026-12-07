// "Your scoreboard name": the signed-in player's opt-in to the scoreboard (decision 0003).
// Nobody is listed until they choose a name and tick the box. `onSaved` lets the board reload.

import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

export default function DisplayNameForm({ onSaved }) {
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState('');
  const [listed, setListed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [messages, setMessages] = useState([]); // what to tell the user: success text, or one line per problem
  const [ok, setOk] = useState(true);

  const tell = (isOk, lines) => {
    setOk(isOk);
    setMessages(lines);
  };

  useEffect(() => {
    let cancelled = false;
    api.getProfile().then(
      profile => {
        if (cancelled) return;
        setName(profile.displayName ?? '');
        setListed(profile.public);
        setLoaded(true);
      },
      () => !cancelled && tell(false, ["Couldn't load your profile."]),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    tell(true, []);
    try {
      const saved = await api.saveProfile({ displayName: name.trim(), public: listed });
      setName(saved.displayName); // the server trims it
      tell(true, [saved.public ? "Saved. You're on the scoreboard." : 'Saved. You are hidden from the scoreboard.']);
      onSaved();
    } catch (err) {
      // The API lists every problem with the name (too long, a bad character...); show each on its own line.
      tell(false, err.details ?? [err.detail || "Couldn't save. Please try again."]);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="sb-name" onSubmit={save}>
      <h3>Your scoreboard name</h3>
      <div className="sb-name-row">
        <input
          type="text"
          id="displayName"
          value={name}
          onChange={e => setName(e.target.value)}
          disabled={!loaded}
          placeholder="Choose a name (2-20 characters)"
          autoComplete="off"
          aria-label="Scoreboard name"
        />
        <button type="submit" disabled={!loaded || saving}>Save</button>
      </div>
      <label className="sb-check">
        <input type="checkbox" id="showMe" checked={listed} onChange={e => setListed(e.target.checked)} disabled={!loaded} />
        Show me on the scoreboard
      </label>
      <p className="sb-hint">Only this name is shown, never your account name or email. You can hide yourself at any time.</p>
      {messages.map(text => (
        <p key={text} className={ok ? 'sb-ok' : 'sb-error'} role="status">{text}</p>
      ))}
    </form>
  );
}
