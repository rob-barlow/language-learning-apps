// Which stage of the vocab test (lib/vocabTest.js) has been passed for each range. Kept in this browser only, for each
// language: { "31-40": 2 } means stages 1 and 2 of that block are passed. (Milestones, K16, may move it to the account.)

import { useState } from 'react';
import language from '@language';
import { withPass } from '../lib/vocabTest.js';

const KEY = `${language.storageKey}.testpasses`;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {}; // unavailable or junk: start fresh
  }
}

export function useTestPasses() {
  const [passes, setPasses] = useState(load);
  function pass(range, stage) {
    setPasses(old => {
      const next = withPass(old, range, stage);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* full or blocked: kept for this visit only */ }
      return next;
    });
  }
  return { passes, pass };
}
