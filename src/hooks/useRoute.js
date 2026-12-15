// Which page is showing, from the address after the # (see lib/route.js). `go(hash)` changes page and adds a history
// entry, so the browser's back button returns to the previous page.

import { useEffect, useState } from 'react';
import { parseHash } from '../lib/route.js';

export function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const route = parseHash(hash);
  const go = next => {
    if (window.location.hash === next) return;
    window.location.hash = next;
    window.scrollTo(0, 0);
  };
  // `key` changes whenever the page or range does, for effects that must restart the quiz.
  return { ...route, key: `${route.page}:${route.group ? `group${route.group.from}-${route.group.to}` : ''}${route.test ? `test${route.test.from}-${route.test.to}` : route.next ? `next${route.within ? `${route.within.from}-${route.within.to}` : ''}` : route.range ? `${route.range.from}-${route.range.to}` : ''}`, go };
}
