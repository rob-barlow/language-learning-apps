// Client for languages-api (the central API shared by all the language sites).
// Authentication is the shared session cookie set by the auth service, so every call sends
// credentials; there are no tokens to manage here.

import language from '@language';

// Where the API lives. Empty means "no account sync": the app works from localStorage only.
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

// `path` is relative to this language's section of the API, e.g. '/piles' or '/answers'.
async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API_URL}/languages/${language.code}${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const error = new Error(`API ${method} ${path} failed: ${res.status}`);
    error.status = res.status; // 401 means the session has expired
    throw error;
  }
  return res.json();
}

const verbPath = verb => '/piles/' + encodeURIComponent(verb);

export const api = {
  // -> { "être": "always", ... }
  listPiles: () => request('/piles').then(data => data.piles),
  setPile: (verb, pile) => request(verbPath(verb), { method: 'PUT', body: { pile } }),
  removePile: verb => request(verbPath(verb), { method: 'DELETE' }),
  clearPiles: () => request('/piles', { method: 'DELETE' }),
  // Adds verbs the account doesn't have yet; existing server piles win.
  importPiles: piles => request('/piles/import', { method: 'POST', body: { piles } }),

  // Tells the server what was answered; it decides the points. -> { awarded, total }
  // `card` is { v, mode, dir, tense } (see lib/card.js). `correction` marks "Count as correct" after a wrong answer.
  recordAnswer: (card, correct, correction = false) =>
    request('/answers', {
      method: 'POST',
      body: {
        verb: card.v.verb,
        mode: card.mode,
        ...(card.mode === 'meaning' ? { dir: card.dir } : { tense: card.tense }),
        correct,
        ...(correction && { correction }),
      },
    }),
  // One-off: adds a signed-out player's points to the account (the server caps them). -> { imported, total }
  importPoints: points => request('/answers/import', { method: 'POST', body: { points } }),
  // -> the account's all-time points in this language
  getScore: () => request('/score').then(data => data.total ?? 0),
};
