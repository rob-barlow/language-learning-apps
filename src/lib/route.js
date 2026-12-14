// The two pages, told apart by the address after the #, so the browser's back button works between them:
//   #/ (or nothing)       "Your path": the roadmap
//   #/practice            free practice: the settings and the card
//   #/practice/31-40      practise exactly those ranks (a block of the roadmap)
// A hash rather than a path, because each site is static and answers only at its root.

export const PATH_HASH = '#/';

export function parseHash(hash) {
  const match = /^#\/practice(?:\/(\d+)-(\d+))?$/.exec(hash || '');
  if (!match) return { page: 'path', range: null };
  if (match[1] === undefined) return { page: 'practice', range: null };
  const from = Number(match[1]);
  const to = Number(match[2]);
  // A range that makes no sense is just free practice
  return from >= 1 && from <= to ? { page: 'practice', range: { from, to } } : { page: 'practice', range: null };
}

export const practiceHash = range => (range ? `#/practice/${range.from}-${range.to}` : '#/practice');
