// The user's saved progress: their settings and their points. (What they know comes from their answers: useKnowledge.)
//
//   Signed out: kept in localStorage only.
//   Signed in:  the account (languages-api) is the source of truth. localStorage keeps a copy, so
//               the app still opens instantly and works if the network is down.
//
// Points: while signed out they add up in the browser. Once signed in, each answer is sent to the account
// and the server's total is shown; the browser's own total is left alone (it is offered to the account later).
//
// This is the one place that knows where settings and points are stored.

import { useEffect, useRef, useState } from 'react';
import language from '@language';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { api, API_URL } from '../lib/api.js';
import { DEFAULT_SETTINGS } from '../lib/constants.js';
import { settingsFor, storeSettings } from '../lib/deckSettings.js';
import { deckIdOf } from '../decks/index.js';
import { bandsFromTier } from '../lib/draw.js';
import { MAX_IMPORT_REQUEST_POINTS, MAX_IMPORTED_POINTS, pointsFor } from '../lib/points.js';
import { importQuestion, mayOffer } from '../lib/sync.js';

// What's saved: { settings, points, owner }. `points` is what was earned in this browser while signed out.
// `owner` is the account this browser's progress was last synced
// with (null for anonymous progress); it stops one person's progress being offered to another
// person's account on a shared browser. (Older saves also hold `piles`, which are ignored and dropped on the next save.)
function load() {
  const fresh = { settings: DEFAULT_SETTINGS, points: 0, owner: null };
  try {
    const saved = JSON.parse(localStorage.getItem(language.storageKey));
    if (saved && saved.settings) {
      const settings = { ...DEFAULT_SETTINGS, ...saved.settings };
      // Older saves chose "top N" with one number; it becomes the matching ticked bands.
      if (!saved.settings.bands && saved.settings.tier) settings.bands = bandsFromTier(saved.settings.tier, language.tiers);
      delete settings.tier;
      delete settings.pile; // the old pile filter; "hide Known" replaced it
      return {
        settings,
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
export function useProgress(user, knowledge, deck) {
  const confirm = useConfirm();
  const [progress, setProgress] = useState(load);
  const [saveFailed, setSaveFailed] = useState(false);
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

  // When someone signs in: offer them this browser's points and answers.
  useEffect(() => {
    if (!useAccount) return;
    let cancelled = false; // set if this effect is torn down (user changed, or React dev re-run)

    enqueue(async () => {
      // Points earned here while signed out are only offered if they're plausibly this person's; otherwise
      // (a different account used this browser) they are dropped below.
      const offerable = mayOffer(latest.current.owner, user.sub);
      const localPoints = offerable ? latest.current.points : 0;
      // The same goes for the answers and "already known" claims made here (see useKnowledge).
      const history = offerable ? knowledge.offer() : []; // one payload per deck
      const historyItems = history.reduce((n, p) => n + new Set(p.rows.map(r => r.item)).size, 0);
      const historyClaims = history.reduce((n, p) => n + p.claims.length, 0);
      const hasHistory = history.length > 0;

      if (localPoints > 0 || hasHistory) {
        // No "no" by Esc or a click outside: "no" discards this device's progress, so it has to be a clear choice.
        const add = await confirm({
          ...importQuestion(localPoints, MAX_IMPORTED_POINTS, { words: historyItems, claims: historyClaims }),
          confirmLabel: 'Add to my account',
          cancelLabel: 'Discard it',
          dismissible: false,
        });
        if (add) {
          if (localPoints > 0) await importPoints(localPoints);
          if (hasHistory) await knowledge.upload(history);
        }
      }
      if (cancelled) return;
      knowledge.clearLocal(); // in the account now, or discarded: either way start from nothing again
      await knowledge.refresh();

      // The browser's points are now either in the account or discarded, so start from zero again.
      setProgress(p => ({ ...p, points: 0, owner: user.sub }));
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

  // The settings are the deck's own (see lib/deckSettings.js): the pages get and give the flat settings of the deck on screen.
  const setSettings = flat => setProgress(p => ({ ...p, settings: storeSettings(p.settings, flat, deck) }));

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
      if (correction) await knowledge.refresh(noted, deckIdOf(card));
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

  return {
    settings: settingsFor(progress.settings, deck),
    points: useAccount ? accountPoints : progress.points, // null while the account's total is loading
    recordAnswer,
    reportAnswer,
    setSettings,
    saveFailed,
  };
}
