// Numbers for the 1v1 race that the browser needs. The server (languages-api, src/config.js GAME) decides every
// outcome; these are only for what to display. A test pins them to the rules in docs/specs/versus-game.md.

export const VERSUS = {
  LEAD_TO_WIN: 5, // being this many correct answers ahead ends the match; the tug-of-war bar has this many steps each way
  // The server refuses an answer less than 500 ms after the player's last. We wait a little longer than that
  // ourselves, so network jitter (two messages arriving closer together than they were sent) cannot trip it.
  LOCAL_GAP_MS: 600,
  BANDS: [100, 300, 500, 1000], // verb bands the host can tick, each named by its last rank: 1-100, 101-300, ...
  DEFAULT_BANDS: [100, 300], // the top 300
  DEFAULT_DIR: 'fr-en', // the language into English; the other choice is 'en-fr'
};
