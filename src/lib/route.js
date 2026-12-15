// The two pages, told apart by the address after the #, so the browser's back button works between them:
//   #/ (or nothing)       "Your path": the roadmap
//   #/practice            free practice: the settings and the card
//   #/practice/31-40      practise exactly those ranks (a block of the roadmap)
//   #/practice/next       "Practise next": a planned sitting (see lib/sitting.js)
// A hash rather than a path, because each site is static and answers only at its root.

export const PATH_HASH = '#/';

export function parseHash(hash) {
  if (hash === '#/practice/next') return { page: 'practice', range: null, next: true };
  const match = /^#\/practice(?:\/(\d+)-(\d+))?$/.exec(hash || '');
  if (!match) return { page: 'path', range: null, next: false };
  if (match[1] === undefined) return { page: 'practice', range: null, next: false };
  const from = Number(match[1]);
  const to = Number(match[2]);
  // A range that makes no sense is just free practice
  return from >= 1 && from <= to ? { page: 'practice', range: { from, to }, next: false } : { page: 'practice', range: null, next: false };
}

export const practiceHash = range => (range ? `#/practice/${range.from}-${range.to}` : '#/practice');
export const NEXT_HASH = '#/practice/next';
