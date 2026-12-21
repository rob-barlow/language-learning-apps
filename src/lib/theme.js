// Dark or light, two choices only. The first visit follows the device; after a press the choice is kept in this
// browser. The script in index.html applies it before first paint (so there is no flash); this is the part the
// switch uses to read and change it. The switch exists twice (top bar on a wide screen, menu on a phone, one of them
// hidden by CSS), so the current theme is shared through subscribe/getTheme and both always agree.

const KEY = 'theme';
const listeners = new Set();

export function getTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(KEY, theme); } catch { /* private mode: the choice lasts until the page closes */ }
  listeners.forEach(l => l());
}
