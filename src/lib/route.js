// The pages, told apart by the address after the #, so the browser's back button works between them:
//   #/ (or nothing)       Learn (the home page): the roadmap
//   #/games               Games: the list of games (1v1 race first)
//   #/scoreboard          the Scoreboard
//   #/progress            Progress: figures and charts from the answer history (components/Progress/)
//   #/practice            free practice: the settings and the card
//   #/practice/31-40      practise exactly those ranks (a block of the roadmap)
//   #/practice/next       "Practise next": a planned sitting (see lib/sitting.js)
//   #/practice/next/101-200   the same, with only the verbs of those ranks (a group of 100 on the path)
//   #/group/301-400       the page of a group of 100: its blocks, a practice session and the test (GroupPage.jsx);
//                         the result has `group: { from, to }` and page 'group'
//   #/test/31-40          the vocab test of a block or a group (lib/vocabTest.js); the result has `test: { from, to }`
//                         (other addresses have no `test` at all)
// A hash rather than a path, because each site is static and answers only at its root.

export const PATH_HASH = '#/';
export const GAMES_HASH = '#/games';
export const SCOREBOARD_HASH = '#/scoreboard';
export const PROGRESS_HASH = '#/progress';

export function parseHash(hash) {
  if (hash === GAMES_HASH) return { page: 'games', range: null, next: false, within: null };
  if (hash === PROGRESS_HASH) return { page: 'progress', range: null, next: false, within: null };
  if (hash === SCOREBOARD_HASH) return { page: 'scoreboard', range: null, next: false, within: null };
  const group = /^#\/group\/(\d+)-(\d+)$/.exec(hash || '');
  if (group && Number(group[1]) >= 1 && Number(group[1]) <= Number(group[2])) {
    return { page: 'group', range: null, next: false, within: null, group: { from: Number(group[1]), to: Number(group[2]) } };
  }
  const test = /^#\/test\/(\d+)-(\d+)$/.exec(hash || '');
  if (test && Number(test[1]) >= 1 && Number(test[1]) <= Number(test[2])) {
    return { page: 'practice', range: null, next: false, within: null, test: { from: Number(test[1]), to: Number(test[2]) } };
  }
  const sitting = /^#\/practice\/next(?:\/(\d+)-(\d+))?$/.exec(hash || '');
  if (sitting) {
    const from = Number(sitting[1]);
    const to = Number(sitting[2]);
    // A group that makes no sense is the ordinary sitting
    const within = sitting[1] !== undefined && from >= 1 && from <= to ? { from, to } : null;
    return { page: 'practice', range: null, next: true, within };
  }
  const match = /^#\/practice(?:\/(\d+)-(\d+))?$/.exec(hash || '');
  if (!match) return { page: 'path', range: null, next: false, within: null };
  if (match[1] === undefined) return { page: 'practice', range: null, next: false, within: null };
  const from = Number(match[1]);
  const to = Number(match[2]);
  // A range that makes no sense is just free practice
  return from >= 1 && from <= to ? { page: 'practice', range: { from, to }, next: false, within: null } : { page: 'practice', range: null, next: false, within: null };
}

export const practiceHash = range => (range ? `#/practice/${range.from}-${range.to}` : '#/practice');
export const groupHash = range => `#/group/${range.from}-${range.to}`;
export const testHash = range => `#/test/${range.from}-${range.to}`;
export const NEXT_HASH = '#/practice/next';
export const nextHash = within => (within ? `#/practice/next/${within.from}-${within.to}` : NEXT_HASH);
