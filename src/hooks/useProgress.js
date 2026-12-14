// The user's saved progress: their settings, their piles and their points.
//
//   Signed out: kept in localStorage only.
//   Signed in:  the account (languages-api) is the source of truth. localStorage keeps a copy, so
//               the app still opens instantly and works if the network is down.
//
// Points: while signed out they add up in the browser. Once signed in, each answer is sent to the account
// and the server's total is shown; the browser's own total is left alone (it is offered to the account later).
//
// This is the one place that knows where progress is stored; the quiz and the UI just read
// `piles` and call `setPile`.

import { useEffect, useRef, useState } from 'react';
import language from '@language';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { api, API_URL } from '../lib/api.js';
import { DEFAULT_SETTINGS } from '../lib/constants.js';
import { bandsFromTier } from '../lib/deck.js';
import { MAX_IMPORT_REQUEST_POINTS, MAX_IMPORTED_POINTS, pointsFor } from '../lib/points.js';
import { importQuestion, mergePiles, planSync, samePiles } from '../lib/sync.js';

// What's saved: { settings, piles, points, owner }. `points` is what was earned in this browser while signed out.
// `owner` is the account these piles were last synced
// with (null for anonymous progress); it stops one person's progress being offered to another
// person's account on a shared browser.
function load() {
  const fresh = { settings: DEFAULT_SETTINGS, piles: {}, points: 0, owner: null };
  try {
    const saved = JSON.parse(localStorage.getItem(language.storageKey));
    if (saved && saved.settings) {
      const settings = { ...DEFAULT_SETTINGS, ...saved.settings };
      // Older saves chose "top N" with one number; it becomes the matching ticked bands.
      if (!saved.settings.bands && saved.settings.tier) settings.bands = bandsFromTier(saved.settings.tier, language.tiers);
      delete settings.tier;
      return {
        settings,
        piles: saved.piles || {},
        points: saved.points || 0,
        owner: saved.owner ?? null,
      };
    }
  } catch {
    // localStorage can be unavailable or hold junk: start fresh
  }
  return fresh;
}

// `user` is the signed-in user ({ sub, ... }) or null. `knowledge` is the result of useKnowledge: every answer is also
// noted there, and the browser's answer history is offered to the account in the same first-sign-in question.
export function useProgress(user, knowledge) {
  const confirm = useConfirm();
  const [progress, setProgress] = useState(load);
  const [saveFailed, setSaveFailed] = useState(false);
  const [syncCount, setSyncCount] = useState(0); // goes up whenever the account's piles replace the local ones
  const [accountPoints, setAccountPoints] = useState(null); // the account's total in this language; null until loaded
  const latest = useRef(progress);
  latest.current = progress;

  const useAccount = Boolean(user && API_URL);

  // Keep the local copy up to date.
  useEffect(() => {
    try {
      localStorage.setItem(language.storageKey, JSON.stringify(progress));
    } catch {
      // not being able to save locally is not fatal
    }
  }, [progress]);

  // Server calls run one at a time, in the order they were made, so quickly ticking and unticking
  // a box can't arrive out of order. A failure only shows a warning; the local copy still works.
  const queue = useRef(Promise.resolve());
  function enqueue(task) {
    queue.current = queue.current.then(task).then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  }

  // Adds the browser's points to the account (the server caps them and allows it once per language).
  // "Already imported" (409) just means there is nothing more to do.
  async function importPoints(points) {
    try {
      const { total } = await api.importPoints(Math.min(points, MAX_IMPORT_REQUEST_POINTS));
      setAccountPoints(total);
    } catch (err) {
      if (err.status !== 409) throw err;
    }
  }

  // When someone signs in: load their piles from the account.
  useEffect(() => {
    if (!useAccount) return;
    let cancelled = false; // set if this effect is torn down (user changed, or React dev re-run)

    enqueue(async () => {
      const server = await api.listPiles();
      if (cancelled) return;

      let piles = server;
      const { extra, mayOffer } = planSync({
        local: latest.current.piles,
        server,
        owner: latest.current.owner,
        sub: user.sub,
      });
      const count = Object.keys(extra).length;
      // Points earned here while signed out. Like the piles, they are only offered if they're plausibly
      // this person's; otherwise (a different account used this browser) they are dropped below.
      const localPoints = mayOffer ? latest.current.points : 0;
      // The same goes for the answers and "already known" claims made here (see useKnowledge).
      const history = mayOffer ? knowledge.offer() : { rows: [], claims: [] };
      const historyVerbs = new Set(history.rows.map(r => r.verb)).size;
      const hasHistory = historyVerbs > 0 || history.claims.length > 0;

      if (count > 0 || localPoints > 0 || hasHistory) {
        // No "no" by Esc or a click outside: "no" discards this device's progress, so it has to be a clear choice.
        const add = await confirm({
          ...importQuestion(count, localPoints, MAX_IMPORTED_POINTS, { verbs: historyVerbs, claims: history.claims.length }),
          confirmLabel: 'Add to my account',
          cancelLabel: 'Discard it',
          dismissible: false,
        });
        if (add) {
          if (count > 0) {
            await api.importPiles(extra);
            piles = mergePiles(server, extra);
          }
          if (localPoints > 0) await importPoints(localPoints);
          if (hasHistory) await knowledge.upload(history);
        }
      }
      if (cancelled) return;
      knowledge.clearLocal(); // in the account now, or discarded: either way start from nothing again
      await knowledge.refresh();

      const changed = !samePiles(latest.current.piles, piles);
      // The browser's points are now either in the account or discarded, so start from zero again.
      setProgress(p => ({ ...p, piles, points: 0, owner: user.sub }));
      if (changed) setSyncCount(n => n + 1);
    });

    return () => {
      cancelled = true;
    };
  }, [user?.sub, useAccount]); // eslint-disable-line react-hooks/exhaustive-deps

  // When someone signs in: load their points total. (Signed out: nothing to show from an account.)
  useEffect(() => {
    if (!useAccount) {
      setAccountPoints(null);
      return;
    }
    let cancelled = false;
    enqueue(async () => {
      const total = await api.getScore();
      if (!cancelled) setAccountPoints(total);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.sub, useAccount]); // eslint-disable-line react-hooks/exhaustive-deps

  const setSettings = settings => setProgress(p => ({ ...p, settings }));

  // pile = 'dont' | 'sometimes' | 'always', or null to take the verb out of every pile
  function setPile(verb, pile) {
    setProgress(p => {
      const piles = { ...p.piles };
      if (pile) piles[verb] = pile;
      else delete piles[verb];
      return { ...p, piles };
    });
    if (useAccount) enqueue(() => (pile ? api.setPile(verb, pile) : api.removePile(verb)));
  }

  // An answer was given (or marked correct afterwards). `card` is the question (see lib/card.js).
  // Signed in: the server alone decides the points (it caps how often one card pays each day), so the total
  // shown is whatever it replies with; we don't guess.
  function recordAnswer(card, correct, correction = false) {
    const noted = knowledge.noteAnswer(card, correct, correction);
    if (!useAccount) {
      const earned = pointsFor(card, correct);
      if (earned) setProgress(p => ({ ...p, points: p.points + earned }));
      return;
    }
    enqueue(async () => {
      const { total } = await api.recordAnswer(card, correct, correction);
      setAccountPoints(total);
      // The server cancels the wrong answer a correction corrects; the browser can't be sure of that count, so ask.
      if (correction) await knowledge.refresh(noted);
    });
  }

  // "Count as correct" also tells us the marking may be too strict (decision 0008). Only signed-in players can report.
  // It is not queued with the saves and its failure is ignored: the credit never depends on it.
  // -> whether a report was sent.
  function reportAnswer(card, typed) {
    if (!useAccount) return false;
    api.reportAnswer(card, typed).catch(() => {});
    return true;
  }

  function clearPiles() {
    setProgress(p => ({ ...p, piles: {} }));
    if (useAccount) enqueue(() => api.clearPiles());
  }

  return {
    settings: progress.settings,
    piles: progress.piles,
    points: useAccount ? accountPoints : progress.points, // null while the account's total is loading
    recordAnswer,
    reportAnswer,
    setSettings,
    setPile,
    clearPiles,
    saveFailed,
    syncCount,
  };
}
