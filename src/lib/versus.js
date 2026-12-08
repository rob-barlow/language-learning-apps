// Numbers for the 1v1 race that the browser needs. The server (languages-api, src/config.js GAME) decides every
// outcome; these are only for what to display. A test pins them to the rules in docs/specs/versus-game.md.

export const VERSUS = {
  LEAD_TO_WIN: 5, // being this many correct answers ahead ends the match; the tug-of-war bar has this many steps each way
  // The server refuses an answer less than 500 ms after the player's last. We wait a little longer than that
  // ourselves, so network jitter (two messages arriving closer together than they were sent) cannot trip it.
  LOCAL_GAP_MS: 600,
  POOLS: [100, 300, 500, 1000], // how common the verbs are: the host picks one
  DEFAULT_POOL: 300,
};
