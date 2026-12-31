// How well each item of a deck is known (decision 0011): the answer history, kept like everything else in two places.
//
//   Signed out: a digest of the answers lives in localStorage (capped, see lib/localHistory.js), every deck in one list.
//   Signed in:  the account's digest comes from the API, one deck at a time (the one on screen, and each other deck the
//               first time it is shown). Answers given since it was fetched are kept in memory and laid on top, so
//               levels move at once without asking the API again.
//
// Either way the levels come from one pure function (lib/knowledge.js). `knowledge` is a Map of item -> its level,
// score and so on, for the deck given; an item that is not in it is New (use knowledgeOf).
//
// useProgress drives the rest: it calls `noteAnswer` with each answer, and at first sign-in offers the local history
// to the account (`offer`, `upload`, `clearLocal`) and then calls `refresh`.

import { useEffect, useMemo, useRef, useState } from 'react';
import language from '@language';
import { api, API_URL } from '../lib/api.js';
import { knowledgeByItem, utcToday } from '../lib/knowledge.js';
import {
  addAnswer, answerEvent, inDeck, mergeDigests, readSaved, rowsFromEvents, toDigest, trim, uploadPayloads,
} from '../lib/localHistory.js';

// Its own key: it is rewritten on every answer, unlike the settings.
const KEY = `${language.storageKey}.history`;
const EMPTY = { rows: [], claims: [] };
const NONE = { digest: [], claims: [] };

function loadLocal() {
  try {
    const saved = readSaved(JSON.parse(localStorage.getItem(KEY)));
    if (saved) return saved;
  } catch {
    // unavailable or junk: start empty
  }
  return EMPTY;
}

// `user` is the signed-in user ({ sub, ... }) or null. `deck` is the deck being practised: the levels, the claims and
// the history returned are its own.
export function useKnowledge(user, deck) {
  const useAccount = Boolean(user && API_URL);
  const [local, setLocal] = useState(loadLocal); // { rows (counts, see localHistory.js), claims: [{ deck, item, day }] }
  const [accounts, setAccounts] = useState({}); // deck id -> { digest, claims } from the API; a deck is missing until loaded
  const [events, setEvents] = useState([]); // answers since each deck was last refreshed, signed in only: { seq, ...event }
  const seq = useRef(0);
  const latestLocal = useRef(local);
  latestLocal.current = local;

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(local));
    } catch {
      // not being able to save locally is not fatal
    }
  }, [local]);

  // Nothing fetched or laid on top belongs to anyone else: signing out, or in as someone else, starts again.
  useEffect(() => {
    setAccounts({});
    setEvents([]);
  }, [useAccount, user?.sub]);

  // Records one answer. -> its sequence number, which `refresh` can use to say "everything up to this is on the server".
  function noteAnswer(card, correct, correction = false) {
    const event = answerEvent(card, correct, correction, utcToday(), language);
    if (!event) return seq.current;
    seq.current += 1;
    const n = seq.current;
    if (useAccount) setEvents(list => [...list, { ...event, seq: n }]);
    else setLocal(l => ({ ...l, rows: trim(addAnswer(l.rows, event)) }));
    return n;
  }

  // Fetches a deck's digest and claims (the shown deck's unless told). Answers in that deck up to `upToSeq` are on the
  // server by now (the caller has waited for them), so they stop being laid on top; later ones stay.
  async function refresh(upToSeq = seq.current, deckId = deck.id) {
    const { digest, claims } = await api.getHistory(deckId);
    setAccounts(all => ({ ...all, [deckId]: { digest, claims } }));
    setEvents(list => list.filter(e => e.deck !== deckId || e.seq > upToSeq));
  }

  // Showing a deck the account's history has not been fetched for yet (the first fetch, after sign-in, is useProgress's).
  const loadedSome = Object.keys(accounts).length > 0;
  const loadedThis = deck.id in accounts;
  useEffect(() => {
    if (useAccount && loadedSome && !loadedThis) refresh().catch(() => {});
  }, [useAccount, loadedSome, loadedThis, deck.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // "I already know this". The server dates a claim, but the first date is kept when it is repeated, so a claim shown here
  // at once only stands in until the next refresh. (There is no undo in the app; the API still has one.)
  function claim(item) {
    const day = utcToday();
    const add = claims => (claims.some(c => c.item === item) ? claims : [...claims, { item, day }]);
    if (!useAccount) {
      const stored = l => (inDeck(deck.id, l.claims).some(c => c.item === item) ? l.claims : [...l.claims, { deck: deck.id, item, day }]);
      return setLocal(l => ({ ...l, claims: stored(l) }));
    }
    setAccounts(all => (all[deck.id] ? { ...all, [deck.id]: { ...all[deck.id], claims: add(all[deck.id].claims) } } : all));
    api.claimItem(deck.id, item).catch(() => refresh().catch(() => {}));
  }

  // What this browser could add to an account at first sign-in: one payload per deck that has anything, in the API's shape
  // (see uploadPayloads; empty when there is nothing).
  const offer = () => uploadPayloads(latestLocal.current.rows, latestLocal.current.claims);
  // "Already imported" (409) just means there is nothing more to do for that deck.
  async function upload(payloads) {
    for (const payload of payloads) {
      try {
        await api.importHistory(payload);
      } catch (err) {
        if (err.status !== 409) throw err;
      }
    }
  }
  const clearLocal = () => setLocal(EMPTY);

  // The history the levels are worked out from (also what the Progress page draws): { digest, claims }
  const history = useMemo(() => {
    if (!useAccount) return { digest: toDigest(inDeck(deck.id, local.rows)), claims: inDeck(deck.id, local.claims) };
    const account = accounts[deck.id];
    if (!account) return NONE;
    return { digest: mergeDigests(account.digest, toDigest(rowsFromEvents(inDeck(deck.id, events)))), claims: account.claims };
  }, [useAccount, local, accounts, events, deck.id]);

  const knowledge = useMemo(() => {
    if (useAccount && !loadedThis) return new Map();
    return knowledgeByItem(history.digest, history.claims, utcToday());
  }, [useAccount, loadedThis, history]);

  // Signed in, the levels are not known until the account's history has arrived.
  const ready = !useAccount || loadedThis;
  return { knowledge, history, ready, claims: history.claims, noteAnswer, refresh, claim, offer, upload, clearLocal };
}
