// The drop-downs above the card (plus tense tick-boxes in conjugation mode). Changing any of them starts a fresh deck (see App).

import { useState } from 'react';
import language from '@language';
import { bandsOf, customRange, rangeProblem } from '../lib/deck.js';

const MAX_RANK = language.tiers.at(-1);
const PRESETS = [10, 25, 50]; // quick "1-N" ranges that fill in the custom boxes

// The "Custom" part of the Verbs box: tick it, then give an exact range of ranks, such as 1-17. The boxes keep what is
// being typed and the setting changes when focus leaves the pair (or on Enter, or a preset), not on every key or when
// moving from one box to the other: a new range starts a new card, and the card's answer box would take the focus away
// mid-typing. A problem is only shown once you have finished (left the pair or pressed Enter), and goes away when you
// start typing again, so "Fill in both boxes" never flashes while the first digit is still being typed.
function CustomRange({ custom, onChange }) {
  const [from, setFrom] = useState(String(custom?.from ?? 1));
  const [to, setTo] = useState(String(custom?.to ?? 10));
  const [finished, setFinished] = useState(false);
  function commit(nextFrom = from, nextTo = to) {
    setFinished(true);
    const range = customRange(nextFrom, nextTo, MAX_RANK);
    if (range && (range.from !== custom?.from || range.to !== custom?.to)) onChange(range);
  }
  function preset(n) {
    setFrom('1');
    setTo(String(n));
    commit('1', String(n));
  }
  const problem = finished ? rangeProblem(from, to, MAX_RANK) : null;
  // Digits only (a number box would also let "e", "+" and "-" through), and a number above the last rank is cut down to
  // it as it is typed (Hindi stops at 100), so neither is ever an error.
  const field = (label, value, set) => ({
    type: 'text', inputMode: 'numeric', pattern: '[0-9]*', maxLength: String(MAX_RANK).length, value, 'aria-label': label,
    onChange: e => {
      const digits = e.target.value.replace(/\D/g, '');
      set(Number(digits) > MAX_RANK ? String(MAX_RANK) : digits);
      setFinished(false);
    },
    onKeyDown: e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } },
  });
  return (
    <span className="custom-range" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) commit(); }}>
      from <input {...field('From rank', from, setFrom)} />
      to <input {...field('To rank', to, setTo)} />
      {PRESETS.filter(n => n <= MAX_RANK).map(n => (
        <button type="button" className="ghost small" key={n} onClick={() => preset(n)}>{`1-${n}`}</button>
      ))}
      {problem && <span className="syncerror">{problem}</span>}
    </span>
  );
}

// `range` is set when practising a block of the roadmap: the verbs are then fixed, and only meaning questions are asked
// (they are what builds the levels), so the Mode, Practise and Verbs choices give way to a note saying so.
export default function Settings({ settings, onChange, range = null, onChooseVerbs }) {
  const conj = !range && settings.mode === 'conj';
  const guided = settings.guided && !conj; // guided questions are meaning questions: the app, not these boxes, picks how each is asked
  const field = key => ({ id: key, value: settings[key], onChange: e => onChange(key, e.target.value) });

  const allKeys = language.tenses.map(t => t.key);
  const selected = settings.tenses ?? allKeys;
  function toggleTense(key) {
    const next = selected.includes(key) ? selected.filter(k => k !== key) : allKeys.filter(k => k === key || selected.includes(k));
    onChange('tenses', next.length === allKeys.length ? null : next);
  }

  // The selection is the ticked bands plus the custom range, if any; it must never be empty, so the last of them stays.
  const custom = settings.custom ?? null;
  const onlyOne = settings.bands.length + (custom ? 1 : 0) === 1;
  function toggleCustom() {
    onChange('custom', custom ? null : customRange(1, Math.min(10, MAX_RANK), MAX_RANK));
  }

  function toggleBand(to) {
    const next = settings.bands.includes(to) ? settings.bands.filter(b => b !== to) : [...settings.bands, to];
    onChange('bands', next.sort((a, b) => a - b));
  }

  return (
    <div className="settings">
      <label className={range ? 'f hidden' : 'f'}>
        Mode
        <select {...field('mode')}>
          <option value="meaning">Meaning</option>
          {allKeys.length > 0 && <option value="conj">Conjugation</option>}
        </select>
      </label>

      {/* Direction only applies to meaning questions; display:none keeps the grid layout identical. */}
      <label className={conj || guided ? 'f hidden' : 'f'} id="dirWrap">
        Direction
        <select {...field('dir')}>
          <option value="fr-en">{`${language.name} → English`}</option>
          <option value="en-fr">{`English → ${language.name}`}</option>
        </select>
      </label>

      {/* How a meaning question is answered; conjugation is always typed. Hidden, not removed, to keep the grid. */}
      <label className={conj || guided ? 'f hidden' : 'f'} id="formatWrap">
        Answer by
        <select {...field('format')}>
          <option value="typed">Typing</option>
          <option value="choice">Choosing</option>
        </select>
      </label>

      <label className={range ? 'f hidden' : 'f'}>
        Practise
        <select {...field('pile')}>
          <option value="all">All verbs</option>
          <option value="notmastered">Not mastered</option>
          <option value="dont">Don't know</option>
          <option value="sometimes">Know sometimes</option>
          <option value="always">Know every time</option>
        </select>
      </label>

      {/* Guided: each verb is asked the way that suits how well it is known (easier at first, harder as it sticks). */}
      <label className="guided">
        <input type="checkbox" checked={guided} disabled={conj} onChange={e => onChange('guided', e.target.checked)} />
        Guided questions
        <span>{conj ? '(meaning questions only)' : '(easier for new verbs, harder as you learn them)'}</span>
      </label>

      {/* Which verbs, by how common they are: any mix of bands. At least one stays ticked. */}
      {range && (
        <fieldset className="tenses fixed">
          <legend>Verbs</legend>
          <span>{`${range.from}-${range.to}, from your path`}</span>
          <button type="button" className="ghost small" onClick={onChooseVerbs}>Choose verbs yourself</button>
        </fieldset>
      )}
      <fieldset className={range ? 'tenses hidden' : 'tenses'}>
        <legend>Verbs</legend>
        {bandsOf(language.tiers).map(({ from, to }) => (
          <label key={to}>
            <input
              type="checkbox"
              checked={settings.bands.includes(to)}
              disabled={onlyOne && settings.bands.includes(to)}
              onChange={() => toggleBand(to)}
            />
            {`${from}-${to}`}
          </label>
        ))}
        <label>
          <input type="checkbox" checked={custom != null} disabled={onlyOne && custom != null} onChange={toggleCustom} />
          Custom
        </label>
        {custom && <CustomRange custom={custom} onChange={range => onChange('custom', range)} />}
      </fieldset>

      {/* Conjugation only: which tenses to be asked about. At least one stays ticked. */}
      {conj && (
        <fieldset className="tenses">
          <legend>Tenses</legend>
          {language.tenses.map(({ key, label }) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={selected.includes(key)}
                disabled={selected.length === 1 && selected.includes(key)}
                onChange={() => toggleTense(key)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
