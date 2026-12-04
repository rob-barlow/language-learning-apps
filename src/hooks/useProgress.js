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
import { api, API_URL } from '../lib/api.js';
import { DEFAULT_SETTINGS } from '../lib/constants.js';
import { pointsFor } from '../lib/points.js';
import { mergePiles, planSync, samePiles } from '../lib/sync.js';

// What's saved: { settings, piles, points, owner }. `points` is what was earned in this browser while signed out.
// `owner` is the account these piles were last synced
// with (null for anonymous progress); it stops one person's progress being offered to another
// person's account on a shared browser.
function load() {
  const fresh = { settings: DEFAULT_SETTINGS, piles: {}, points: 0, owner: null };
  try {
    const saved = JSON.parse(localStorage.getItem(language.storageKey));
    if (saved && saved.settings) {
      return {
        settings: { ...DEFAULT_SETTINGS, ...saved.settings },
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

// `user` is the signed-in user ({ sub, ... }) or null.
export function useProgress(user) {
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

  // When someone signs in: load their piles from the account.
  useEffect(() => {
    if (!useAccount) return;
    let cancelled = false; // set if this effect is torn down (user changed, or React dev re-run)

    enqueue(async () => {
      const server = await api.listPiles();
      if (cancelled) return;

      let piles = server;
      const { extra } = planSync({
        local: latest.current.piles,
        server,
        owner: latest.current.owner,
        sub: user.sub,
      });
      const count = Object.keys(extra).length;
      if (count > 0) {
        const add = window.confirm(
          `${count} verb${count === 1 ? '' : 's'} you sorted on this device ${count === 1 ? "isn't" : "aren't"} in your account yet.\n\n` +
            `OK: add them to your account.\nCancel: discard them and use your account's progress.`,
        );
        if (add) {
          await api.importPiles(extra);
          piles = mergePiles(server, extra);
        }
      }
      if (cancelled) return;

      const changed = !samePiles(latest.current.piles, piles);
      setProgress(p => ({ ...p, piles, owner: user.sub }));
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
  // Signed in: the server decides the points, so show our guess straight away and swap in its total when it replies.
  function recordAnswer(card, correct, correction = false) {
    const earned = pointsFor(card, correct);
    if (!useAccount) {
      if (earned) setProgress(p => ({ ...p, points: p.points + earned }));
      return;
    }
    setAccountPoints(total => (total === null ? total : total + earned));
    enqueue(async () => {
      const { total } = await api.recordAnswer(card, correct, correction);
      setAccountPoints(total);
    });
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
    setSettings,
    setPile,
    clearPiles,
    saveFailed,
    syncCount,
  };
}
