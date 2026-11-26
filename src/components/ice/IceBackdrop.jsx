import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import './IceBackdrop.css';

function watchTheme(scene) {
  const obs = new MutationObserver(() => scene.setTheme());
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  return obs;
}

/* Smoke behind every page; on the home page the glass app tiles float around the hero.
   Three.js is loaded on its own, after the page, so it never slows the first paint. */
export default function IceBackdrop() {
  const smokeRef = useRef(null);
  const blobsRef = useRef(null);
  const { pathname } = useLocation();
  const phone =
    typeof window !== 'undefined' &&
    matchMedia('(pointer:coarse)').matches &&
    Math.min(screen.width, screen.height) <= 760;
  const showTiles = pathname === '/' && !phone;

  // smoke: started once, lives behind every page
  useEffect(() => {
    let scene = null, obs = null, cancelled = false;
    import('./iceScene').then(({ startIce }) => {
      if (cancelled || !smokeRef.current) return;
      try { scene = startIce({ smoke: smokeRef.current }); } catch { return; }
      obs = watchTheme(scene);
      document.documentElement.classList.add('ice-on');
    });
    return () => { cancelled = true; if (obs) obs.disconnect(); if (scene) scene.stop(); };
  }, []);

  // glass tiles: home page only (not on phones, like the original design)
  useEffect(() => {
    if (!showTiles) return undefined;
    let scene = null, obs = null, cancelled = false;
    import('./iceScene').then(({ startIce }) => {
      if (cancelled || !blobsRef.current) return;
      try {
        scene = startIce({
          blobs: blobsRef.current,
          hero: '.hero-section',
          lanes: ['.categories-section', '.featured-products', '.footer'],
        });
      } catch { return; }
      obs = watchTheme(scene);
    });
    return () => { cancelled = true; if (obs) obs.disconnect(); if (scene) scene.stop(); };
  }, [showTiles]);

  return (
    <>
      <canvas ref={smokeRef} className="ice-smoke" aria-hidden="true" />
      {showTiles && <canvas ref={blobsRef} className="ice-blobs" aria-hidden="true" />}
    </>
  );
}
