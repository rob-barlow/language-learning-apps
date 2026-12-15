// The two pages, told apart by the address after the #, so the browser's back button works between them:
//   #/ (or nothing)       "Your path": the roadmap
//   #/practice            free practice: the settings and the card
//   #/practice/31-40      practise exactly those ranks (a block of the roadmap)
//   #/practice/next       "Practise next": a planned sitting (see lib/sitting.js)
//   #/practice/next/101-200   the same, with only the verbs of those ranks (a group of 100 on the path)
// A hash rather than a path, because each site is static and answers only at its root.

export const PATH_HASH = '#/';

export function parseHash(hash) {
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
export const NEXT_HASH = '#/practice/next';
export const nextHash = within => (within ? `#/practice/next/${within.from}-${within.to}` : NEXT_HASH);
