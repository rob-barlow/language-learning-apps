// A sun-and-moon switch in the top bar: dark is "on". Pressing it flips between the two themes and keeps the choice
// (see lib/theme.js). The icons are drawn so the one under the knob is dark on the accent colour.

import { useSyncExternalStore } from 'react';
import { getTheme, setTheme, subscribe } from '../lib/theme.js';

export default function ThemeSwitch() {
  const dark = useSyncExternalStore(subscribe, getTheme) === 'dark';
  const flip = () => setTheme(dark ? 'light' : 'dark');

  return (
    <button type="button" className="themesw" role="switch" aria-checked={dark} aria-label="Dark mode" onClick={flip}>
      <span className="knob" aria-hidden="true" />
      <svg className="sun" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <circle cx="8" cy="8" r="3" fill="currentColor" stroke="none" />
        <path d="M8 1.5v1.8M8 12.7v1.8M1.5 8h1.8M12.7 8h1.8M3.4 3.4l1.3 1.3M11.3 11.3l1.3 1.3M3.4 12.6l1.3-1.3M11.3 4.7l1.3-1.3" />
      </svg>
      <svg className="moon" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M13.5 9.6A6 6 0 0 1 6.4 2.5a6 6 0 1 0 7.1 7.1z" fill="currentColor" />
      </svg>
    </button>
  );
}
