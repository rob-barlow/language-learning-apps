// Client for languages-api (the central API shared by all the language sites).
// Authentication is the shared session cookie set by the auth service, so every call sends
// credentials; there are no tokens to manage here.

import language from '@language';
import { reportBody } from './card.js';

// Where the API lives. Empty means "no account sync": the app works from localStorage only.
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

// `path` is anything under the API root, e.g. '/scoreboard?lang=fr'. Failures throw an Error with
// `status` (401 = the session has expired), `detail`, the API's own message when it sent one, and `details`,
// the same as a list when there were several problems.
async function call(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const error = new Error(`API ${method} ${path} failed: ${res.status}`);
    error.status = res.status;
    const body = await res.json().catch(() => ({}));
    error.detail = body.error;
    error.details = body.errors; // one message per problem, when the API lists several
    throw error;
  }
  return res.json();
}

// The same, for this site's language: '/piles' becomes '/languages/<code>/piles'.
const request = (path, options) => call(`/languages/${language.code}${path}`, options);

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
        ...(card.format === 'choice' && { format: 'choice' }),
        correct,
        ...(correction && { correction }),
      },
    }),
  // "I think what I typed should have counted": stored for the owner to review (see docs/specs/answer-feedback.md).
  reportAnswer: (card, typed) => request('/reports', { method: 'POST', body: reportBody(card, typed) }),
  // One-off: adds a signed-out player's points to the account (the server caps them). -> { imported, total }
  importPoints: points => request('/answers/import', { method: 'POST', body: { points } }),
  // -> the account's all-time points in this language
  getScore: () => request('/score').then(data => data.total ?? 0),

  // What the browser needs to work out how well each verb is known (decision 0011): the answer digest (one row per
  // verb, tier and UTC day) and the "I already know this" claims. -> { digest: [{ verb, tier, day, right, wrong }], claims: [{ verb, day }] }
  getHistory: () => request('/history'),
  // "I already know this" (dated today by the server) and its undo.
  claimVerb: verb => request('/claims/' + encodeURIComponent(verb), { method: 'PUT' }),
  unclaimVerb: verb => request('/claims/' + encodeURIComponent(verb), { method: 'DELETE' }),
  // One-off: adds a signed-out player's local history and claims to the account (409 if already done).
  importHistory: ({ rows, claims }) => request('/history/import', { method: 'POST', body: { rows, claims } }),

  // Starts a 1v1 race with the caller as host. `bands` is the verb bands to use, each named by its last rank (100, 300, 500, 1000);
  // `dir` is 'fr-en' (the language into English) or 'en-fr'; `seconds` the length; `mode` 'meaning', 'conj' or 'both' and
  // `tenses` the tense keys to conjugate (see the API README).
  // -> { code }: share it in a link; both players then open the match's WebSocket (see lib/match.js).
  createMatch: settings => request('/games', { method: 'POST', body: settings }),
  // The host pressed Back before anyone joined: closes their match. Rejects with status 409 if a guest has joined.
  cancelMatch: code => call(`/games/${encodeURIComponent(code)}`, { method: 'DELETE' }),
  // Does a match with this code exist? Resolves if so; rejects with status 404 if not.
  findMatch: code => call(`/games/${encodeURIComponent(code)}`),

  // The scoreboard is the same for every site. `lang` is 'all' or a language code, `period` is 'all' or 'week'.
  // -> { entries: [{ rank, name, points, you }], you: { points, rank, listed } | null }
  getScoreboard: ({ lang, period }) => call(`/scoreboard?lang=${lang}&period=${period}`),
  // -> { displayName, public }
  getProfile: () => call('/me/profile'),
  saveProfile: ({ displayName, public: isPublic }) =>
    call('/me/profile', { method: 'PUT', body: { displayName, public: isPublic } }),
};
