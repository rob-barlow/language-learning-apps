// Numbers for the 1v1 race that the browser needs. The server (languages-api, src/config.js GAME) decides every
// outcome; these are only for what to display. A test pins them to the rules in docs/specs/versus-game.md.

export const VERSUS = {
  // The lengths of race the host can pick, each with the lead that ends it early (the tug-of-war bar has this many
  // steps each way). Longer races need a bigger lead.
  TIMES: [
    { seconds: 30, lead: 5, label: '30 seconds' },
    { seconds: 60, lead: 8, label: '1 minute' },
    { seconds: 120, lead: 12, label: '2 minutes' },
    { seconds: 300, lead: 20, label: '5 minutes' },
    { seconds: 1800, lead: 40, label: '30 minutes' },
  ],
  DEFAULT_SECONDS: 30,
  // The server refuses an answer less than 500 ms after the player's last. We wait a little longer than that
  // ourselves, so network jitter (two messages arriving closer together than they were sent) cannot trip it.
  LOCAL_GAP_MS: 600,
  BANDS: [100, 300, 500, 1000], // verb bands the host can tick, each named by its last rank: 1-100, 101-300, ...
  DEFAULT_BANDS: [100, 300], // the top 300
  MODES: [
    { mode: 'meaning', label: 'Meaning', playing: 'verbs' },
    { mode: 'conj', label: 'Conjugation', playing: 'verb conjugations' },
    { mode: 'both', label: 'Both, mixed', playing: 'verbs and conjugations' },
    { mode: 'choice', label: 'Multiple choice', playing: 'multiple choice verbs' },
  ],
  DEFAULT_MODE: 'meaning',
  DEFAULT_DIR: 'fr-en', // the language into English; the other choice is 'en-fr'
};

// The kind of questions for a match's settings. A match from before the choice existed has no `mode`: meaning.
export function modeOf(settings) {
  return VERSUS.MODES.find(m => m.mode === settings?.mode) ?? VERSUS.MODES[0];
}

// The time setting for a match's settings. A match from before the choice existed has no `seconds`: it was 30.
export function timeOf(settings) {
  return VERSUS.TIMES.find(t => t.seconds === settings?.seconds) ?? VERSUS.TIMES[0];
}
