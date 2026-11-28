// Small on-device settings (theme, language, first launch, favourites).
const KEY = 'nothi-app';

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
export function getPref(name, fallback) {
  const v = readAll()[name];
  return v === undefined ? fallback : v;
}
export function setPref(name, value) {
  const all = readAll();
  all[name] = value;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode */ }
}
