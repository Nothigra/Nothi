import { useEffect, useState } from 'react';

/* Install the site as an app (Android: the browser's install prompt; iPhone: a how-to). */
function isInstalled() {
  return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
}
function isIos() {
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

/* Android / Chrome hands us an install event; we keep it for our own button. */
let deferredPrompt = null;
const listeners = new Set();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    listeners.forEach((f) => f());
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    listeners.forEach((f) => f());
  });
}

/** Whether the "Install the app" option makes sense here, and how to run it. */
export function useInstallApp() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    listeners.add(f);
    return () => listeners.delete(f);
  }, []);
  const installed = typeof window !== 'undefined' && isInstalled();
  const ios = typeof window !== 'undefined' && isIos();
  return {
    canInstall: !installed && (!!deferredPrompt || ios),
    ios,
    async install() {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice.catch(() => null);
        deferredPrompt = null;
        listeners.forEach((f) => f());
        return 'prompted';
      }
      return ios ? 'ios' : 'none';
    },
  };
}

