// "Challenge a friend": the host ticks which verb bands to use and creates the match; the parent then shows the
// waiting room for the new code. See docs/specs/versus-game.md.

import { useState } from 'react';
import language from '@language';
import { api } from '../../lib/api.js';
import { bandsOf } from '../../lib/deck.js';
import { VERSUS, timeOf } from '../../lib/versus.js';

const ALL_TENSES = language.tenses.map(t => t.key);
// Only the bands this language has verbs for (Hindi stops at 100), and a default that fits; the API refuses the rest.
const BANDS = VERSUS.BANDS.filter(to => language.tiers.includes(to));
const DEFAULT_BANDS = VERSUS.DEFAULT_BANDS.some(to => BANDS.includes(to)) ? VERSUS.DEFAULT_BANDS.filter(to => BANDS.includes(to)) : [BANDS[0]];

// `initial` is the settings last used ({ bands, dir, seconds }), so going Back from the waiting room finds them as they were.
export default function CreateMatch({ initial, onCreated, onBack }) {
  const [bands, setBands] = useState(initial?.bands ?? DEFAULT_BANDS);
  const [dir, setDir] = useState(initial?.dir ?? VERSUS.DEFAULT_DIR);
  const [seconds, setSeconds] = useState(initial?.seconds ?? VERSUS.DEFAULT_SECONDS);
  const [mode, setMode] = useState(initial?.mode ?? VERSUS.DEFAULT_MODE);
  const [tenses, setTenses] = useState(initial?.tenses ?? ALL_TENSES);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  async function create(e) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const { code } = await api.createMatch({ bands, dir, seconds, mode, tenses });
      onCreated(code, { bands, dir, seconds, mode, tenses });
    } catch (err) {
      setError(err.status === 401 ? 'Your sign-in has expired. Please sign in again.' : err.detail || "Couldn't create the match. Please try again.");
      setCreating(false);
    }
  }

  // Any mix of bands; at least one stays ticked.
  function toggle(to) {
    setBands(bands.includes(to) ? bands.filter(b => b !== to) : [...bands, to].sort((a, b) => a - b));
  }

  // Which tenses to conjugate, in the language's own order; at least one stays ticked.
  function toggleTense(key) {
    setTenses(ALL_TENSES.filter(k => (k === key ? !tenses.includes(k) : tenses.includes(k))));
  }

  return (
    <form className="vs-create" onSubmit={create}>
      <p className="vs-rules">
        Race a friend over the same verbs. {mode === 'meaning' ? 'Translate each verb' : mode === 'conj' ? 'Type the form of each verb that is asked for' : mode === 'choice' ? 'Pick the meaning of each verb' : 'Answer each question'} as fast as you can: the first to get{' '}
        <b>{timeOf({ seconds }).lead} answers ahead</b> wins, or whoever is ahead when {timeOf({ seconds }).label} are up.
        Wrong answers cost nothing.
      </p>
      <fieldset>
        <legend>How long?</legend>
        {VERSUS.TIMES.map(({ seconds: value, label }) => (
          <label key={value} className="vs-option">
            <input type="radio" name="vsTime" value={value} checked={seconds === value} onChange={() => setSeconds(value)} />
            {label}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>What kind of questions?</legend>
        {VERSUS.MODES.filter(({ mode: value }) => value === 'meaning' || value === 'choice' || ALL_TENSES.length > 0).map(({ mode: value, label }) => (
          <label key={value} className="vs-option">
            <input type="radio" name="vsMode" value={value} checked={mode === value} onChange={() => setMode(value)} />
            {label}
          </label>
        ))}
      </fieldset>
      {/* The direction is for meaning questions (typed or multiple choice), and the tenses for conjugation. */}
      {mode !== 'conj' && (
        <fieldset>
          <legend>Which way?</legend>
          {[['fr-en', `${language.name} → English`], ['en-fr', `English → ${language.name}`]].map(([value, label]) => (
            <label key={value} className="vs-option">
              <input type="radio" name="vsDir" value={value} checked={dir === value} onChange={() => setDir(value)} />
              {label}
            </label>
          ))}
        </fieldset>
      )}
      {(mode === 'conj' || mode === 'both') && (
        <fieldset>
          <legend>Which tenses?</legend>
          {language.tenses.map(({ key, label }) => (
            <label key={key} className="vs-option">
              <input
                type="checkbox"
                checked={tenses.includes(key)}
                disabled={tenses.length === 1 && tenses.includes(key)}
                onChange={() => toggleTense(key)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}
      <fieldset>
        <legend>Which verbs?</legend>
        {bandsOf(BANDS).map(({ from, to }) => (
          <label key={to} className="vs-option">
            <input
              type="checkbox"
              value={to}
              checked={bands.includes(to)}
              disabled={bands.length === 1 && bands.includes(to)}
              onChange={() => toggle(to)}
            />
            {`${from}-${to}`}
            {to === 100 && ' (the most common verbs)'}
            {to === 1000 && ' (the hardest)'}
          </label>
        ))}
      </fieldset>
      <div className="vs-actions">
        <button type="button" className="ghost" id="vsBack" onClick={onBack}>← Back</button>
        <button type="submit" id="createMatch" disabled={creating}>{creating ? 'Creating…' : 'Create match'}</button>
      </div>
      {error && <p className="sb-error" role="alert">{error}</p>}
    </form>
  );
}
