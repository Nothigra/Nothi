import { lazy } from 'react';

/**
 * Route-level code splitting.
 * Each page is its own chunk, so the first screen only downloads what it
 * needs. Once the app is idle, every page chunk is fetched in the background
 * (preloadPages) so later navigations never wait on the network.
 */
const loaders = [];

export function lazyPage(load) {
  let promise;
  const once = () => (promise ??= load().catch((err) => {
    promise = undefined; // allow a retry (e.g. flaky network)
    // A new release: the file is gone, or (while the release spreads) the server
    // answered with the page's HTML, which the browser then keeps for a year.
    // Fetch every app file again, then reload — at most once every 30 s.
    if (/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(String(err?.message))) {
      let last = 0;
      try { last = Number(sessionStorage.getItem('nothi-chunk-reload')) || 0; } catch { /* private mode */ }
      if (Date.now() - last > 30000) {
        try { sessionStorage.setItem('nothi-chunk-reload', String(Date.now())); } catch { /* private mode */ }
        const failed = String(err?.message).match(/https?:\/\/\S+\.js/)?.[0];
        const files = new Set(performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /\/assets\/.+\.(js|css)$/.test(u)));
        if (failed) files.add(failed);
        Promise.allSettled([...files].map((u) => fetch(u, { cache: 'reload' }))).then(() => window.location.reload());
      }
    }
    throw err;
  }));
  loaders.push(once);
  const Page = lazy(once);
  Page.preload = once;
  return Page;
}

export function preloadPages() {
  // One page at a time, and only while the phone has nothing else to do.
  // (They used to arrive every 40 ms right after launch — about two seconds of
  // parsing in the background, exactly while you start scrolling.)
  const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 300));
  let i = 0;
  const next = () => {
    if (i >= loaders.length) {
      try { sessionStorage.removeItem('nothi-chunk-reload'); } catch { /* ignore */ }
      return;
    }
    const load = loaders[i++];
    load().then(() => idle(next), () => idle(next));
  };
  setTimeout(() => idle(next), 3000);
}
