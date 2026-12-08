// Invite links for 1v1 matches. A link is the site's own address with ?match=CODE; the person who opens it
// goes straight into the match (after signing in, if they need to).

// The same shape the server hands out: six characters, no 0 O 1 I L (see languages-api, src/game/lobby.js).
const CODE_PATTERN = /^[A-HJKMNP-Z2-9]{6}$/;

// -> the match code in a page's query string (`location.search`), or null if there isn't a usable one.
export function codeFromSearch(search) {
  const code = new URLSearchParams(search).get('match')?.trim().toUpperCase();
  return code && CODE_PATTERN.test(code) ? code : null;
}

// -> the match code from what a person typed or pasted into the "join" box: the bare code (any case, stray spaces)
// or a whole invite link. null if it can't be a code.
export function codeFromText(text) {
  const typed = String(text ?? '').trim();
  const queryAt = typed.indexOf('?');
  if (queryAt !== -1) return codeFromSearch(typed.slice(queryAt));
  const code = typed.toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

// The link to share. `site` is { origin, pathname } (pass `window.location`), or a bare host such as 'es.robdev.uk'
// to point at another language's site.
export function matchLink(code, site) {
  const base = typeof site === 'string' ? `https://${site}/` : `${site.origin}${site.pathname}`;
  return `${base}?match=${code}`;
}
