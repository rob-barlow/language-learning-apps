// How well each verb is known (decision 0011): the answer history, kept like everything else in two places.
//
//   Signed out: a digest of the answers lives in localStorage (capped, see lib/localHistory.js).
//   Signed in:  the account's digest comes from the API. Answers given since it was fetched are kept in memory and
//               laid on top, so levels move at once without asking the API again.
//
// Either way the levels come from one pure function (lib/knowledge.js). `knowledge` is a Map of verb -> its level,
// score and so on; a verb that is not in it is New (use knowledgeOf). Nothing in the interface shows it yet.
//
// useProgress drives the rest: it calls `noteAnswer` with each answer, and at first sign-in offers the local history
// to the account (`offer`, `upload`, `clearLocal`) and then calls `refresh`.

import { useEffect, useMemo, useRef, useState } from 'react';
import language from '@language';
import { api, API_URL } from '../lib/api.js';
import { knowledgeByVerb, utcToday } from '../lib/knowledge.js';
import { addAnswer, answerEvent, mergeDigests, rowsFromEvents, toDigest, trim, uploadPayload } from '../lib/localHistory.js';

// Its own key: it is rewritten on every answer, unlike the settings.
const KEY = `${language.storageKey}.history`;
const EMPTY = { rows: [], claims: [] };

function loadLocal() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.rows) && Array.isArray(saved.claims)) return saved;
  } catch {
    // unavailable or junk: start empty
  }
  return EMPTY;
}

// `user` is the signed-in user ({ sub, ... }) or null.
export function useKnowledge(user) {
  const useAccount = Boolean(user && API_URL);
  const [local, setLocal] = useState(loadLocal); // { rows (counts, see localHistory.js), claims: [{ verb, day }] }
  const [account, setAccount] = useState(null); // { digest, claims } from the API; null until loaded
  const [events, setEvents] = useState([]); // answers since the last refresh, signed in only: { seq, ...event }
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

  useEffect(() => {
    if (!useAccount) {
      setAccount(null);
      setEvents([]);
    }
  }, [useAccount]);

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

  // Fetches the account's digest and claims. Answers up to `upToSeq` are on the server by now (the caller has waited
  // for them), so they stop being laid on top; later ones stay.
  async function refresh(upToSeq = seq.current) {
    const { digest, claims } = await api.getHistory();
    setAccount({ digest, claims });
    setEvents(list => list.filter(e => e.seq > upToSeq));
  }

  // "I already know this". The server dates a claim, but the first date is kept when it is repeated, so a claim shown here
  // at once only stands in until the next refresh. (There is no undo in the app; the API still has one.)
  function claim(verb) {
    const day = utcToday();
    const add = claims => (claims.some(c => c.verb === verb) ? claims : [...claims, { verb, day }]);
    if (!useAccount) return setLocal(l => ({ ...l, claims: add(l.claims) }));
    setAccount(a => a && { ...a, claims: add(a.claims) });
    api.claimVerb(verb).catch(() => refresh().catch(() => {}));
  }

  // What this browser could add to an account at first sign-in: { rows, claims } in the API's shape (possibly empty).
  const offer = () => uploadPayload(latestLocal.current.rows, latestLocal.current.claims);
  // "Already imported" (409) just means there is nothing more to do.
  async function upload(payload) {
    try {
      await api.importHistory(payload);
    } catch (err) {
      if (err.status !== 409) throw err;
    }
  }
  const clearLocal = () => setLocal(EMPTY);

  // The history the levels are worked out from (also what the Progress page draws): { digest, claims }
  const history = useMemo(() => {
    if (!useAccount) return { digest: toDigest(local.rows), claims: local.claims };
    if (!account) return { digest: [], claims: [] };
    return { digest: mergeDigests(account.digest, toDigest(rowsFromEvents(events))), claims: account.claims };
  }, [useAccount, local, account, events]);

  const knowledge = useMemo(() => {
    if (useAccount && !account) return new Map();
    return knowledgeByVerb(history.digest, history.claims, utcToday());
  }, [useAccount, account, history]);

  const claimed = useAccount ? account?.claims : local.claims;
  // Signed in, the levels are not known until the account's history has arrived.
  const ready = !useAccount || account !== null;
  return { knowledge, history, ready, claims: claimed ?? [], noteAnswer, refresh, claim, offer, upload, clearLocal };
}
