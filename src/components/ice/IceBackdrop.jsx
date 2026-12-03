import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { useUiPrefs } from '../../lib/uiPrefs';
import './IceBackdrop.css';

function watchTheme(scene) {
  const obs = new MutationObserver(() => scene.setTheme());
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
  return obs;
}

/* Smoke behind every page; on the home page the glass app tiles float around the hero.
   Three.js is loaded on its own, after the page, so it never slows the first paint. */
export default function IceBackdrop() {
  const smokeRef = useRef(null);
  const blobsRef = useRef(null);
  const { pathname } = useLocation();
  // no floating tiles on phones / tablets / small windows
  const small =
    typeof window !== 'undefined' &&
    (matchMedia('(pointer:coarse)').matches || innerWidth < 900);
  const showTiles = pathname === '/sell' && !small;
  // Settings › Appearance › Animated background: auto (stops by itself on a slow device), on, off
  const [prefs] = useUiPrefs();
  const effects = prefs.effects || 'auto';
  const [slowSeen, setSlowSeen] = useState(() => {
    try { return sessionStorage.getItem('nothi-slow') === '1'; } catch { return false; }
  });
  // small or power-saving devices get the smoke as a still picture from the start
  const weak = typeof navigator !== 'undefined' && (
    navigator.connection?.saveData ||
    (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const motion = {
    still: effects === 'off' || (effects === 'auto' && (slowSeen || weak)),
    auto: effects === 'auto',
    // the device can't keep up: everything (smoke and tiles) goes still for this visit
    onSlow: () => {
      try { sessionStorage.setItem('nothi-slow', '1'); } catch { /* ignore */ }
      setSlowSeen(true);
    },
  };
  const motionKey = motion.still ? 'still' : effects;

  // smoke: started once, lives behind every page
  useEffect(() => {
    let scene = null, obs = null, cancelled = false;
    import('./iceScene').then(({ startIce }) => {
      if (cancelled || !smokeRef.current) return;
      try { scene = startIce({ smoke: smokeRef.current, ...motion }); } catch { return; }
      obs = watchTheme(scene);
      document.documentElement.classList.add('ice-on');
    });
    return () => { cancelled = true; if (obs) obs.disconnect(); if (scene) scene.stop(); };
  }, [motionKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // glass tiles: home page hero only; they scroll away with it and stop drawing once it is gone
  useEffect(() => {
    if (!showTiles) return undefined;
    let scene = null, obs = null, cancelled = false;
    import('./iceScene').then(({ startIce }) => {
      if (cancelled || !blobsRef.current) return;
      try {
        scene = startIce({
          blobs: blobsRef.current,
          hero: '.hero-section',
          heroOnly: true,
          still: motion.still,
        });
      } catch { return; }
      obs = watchTheme(scene);
    });
    return () => { cancelled = true; if (obs) obs.disconnect(); if (scene) scene.stop(); };
  }, [showTiles, motionKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <canvas key={`s-${motionKey}`} ref={smokeRef} className="ice-smoke" aria-hidden="true" />
      {showTiles && <canvas key={`t-${motionKey}`} ref={blobsRef} className="ice-blobs" aria-hidden="true" />}
    </>
  );
}
