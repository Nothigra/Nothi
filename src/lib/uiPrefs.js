import { useEffect, useState } from 'react';

/* Layout preferences of this device: which side the menu sits on, and whether it stays open. */
const KEY = 'nothi-ui';
const DEFAULTS = { side: 'left' }; // pinned: unset = open on wide screens (see SideNav)

export function getUiPrefs() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function setUiPrefs(patch) {
  const next = { ...getUiPrefs(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: only for this visit */
  }
  window.dispatchEvent(new CustomEvent('nothi-ui', { detail: next }));
  return next;
}

export function useUiPrefs() {
  const [prefs, setPrefs] = useState(getUiPrefs);
  useEffect(() => {
    const onChange = (e) => setPrefs(e.detail || getUiPrefs());
    const onStorage = (e) => e.key === KEY && setPrefs(getUiPrefs());
    window.addEventListener('nothi-ui', onChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('nothi-ui', onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return [prefs, setUiPrefs];
}
