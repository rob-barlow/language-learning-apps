// Constants that are the same for every language.
// (Anything language-specific lives in src/languages/<code>/index.js.)

// The piles a verb can be in. A verb with no entry in `piles` hasn't been sorted yet.
export const PILES = {
  dont: "Don't know",
  sometimes: 'Know sometimes',
  always: 'Know every time',
};

// Every language site: for the scoreboard's tabs (a player's points in all of them can be compared) and for
// sending someone to the right site (a 1v1 match is for one language). `host` is where the site is served.
// A test checks this against each language's own meta.js.
export const LANGUAGES = [
  { code: 'fr', name: 'French', host: 'fr.robdev.uk' },
  { code: 'it', name: 'Italian', host: 'it.robdev.uk' },
  { code: 'es', name: 'Spanish', host: 'es.robdev.uk' },
  { code: 'hi', name: 'Hindi', host: 'hi.robdev.uk' },
];

export const DEFAULT_SETTINGS = {
  mode: 'meaning', dir: 'fr-en', format: 'typed', bands: [100], custom: null, pile: 'all', guided: false,
  // format: meaning questions only: 'typed', or 'choice' (pick the answer from a few options; it pays less)
  // guided: meaning questions only: the app picks each verb's format and direction from how well it is known (lib/sitting.js)
  // custom: null, or { from, to }: an exact range of ranks to practise as well as the bands ("1-17")
  // bands: which verb ranks to practise, each named by its last rank (see bandsOf in deck.js)
  tenses: null, // conjugation mode: the tense keys to ask about; null means all of them
};
