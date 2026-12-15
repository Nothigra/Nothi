import { lazy } from 'react';

/**
 * Route-level code splitting.
 * Each page is its own chunk, so the first screen only downloads what it
 * needs. Once the app is idle, every page chunk is fetched in the background
 * (preloadPages) so later navigations never wait on the network.
 */
const loaders = [];

// Fetch again, past the browser cache: every app file loaded so far, plus the
// failed page and the files it imports (a stale copy can hide anywhere in that tree).
async function refreshFiles(failed) {
  const seen = new Set(performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /\/assets\/.+\.(js|css)$/.test(u)));
  let next = failed ? [failed] : [];
  for (let depth = 0; depth < 4 && next.length && seen.size < 200; depth++) {
    const found = [];
    await Promise.allSettled(next.map(async (u) => {
      seen.add(u);
      const code = await (await fetch(u, { cache: 'reload' })).text();
      for (const [, f] of code.matchAll(/from\s*"\.\/([\w.-]+\.js)"/g)) {
        const url = new URL(f, u).href;
        if (!seen.has(url)) { seen.add(url); found.push(url); }
      }
    }));
    next = found;
  }
  await Promise.allSettled([...seen].map((u) => fetch(u, { cache: 'reload' })));
}

export function lazyPage(load) {
  let promise;
  // quiet: background preloads only retry later, they never reload the page
  const get = () => (promise ??= load().catch((err) => {
    promise = undefined; // allow a retry (e.g. flaky network)
    throw err;
  }));
  // shown on screen: a stale file after a release is repaired with one reload
  const once = () => get().catch((err) => {
    recover(err);
    throw err;
  });
  loaders.push(get);
  const Page = lazy(once);
  Page.preload = get;
  return Page;
}

// A new release: the file is gone, or (while the release spreads) the server
// answered with the page's HTML, which the browser then keeps for a year.
// Fetch every app file again, then reload — at most once every 30 s.
function recover(err) {
  if (!/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(String(err?.message))) return;
  let last = 0;
  try { last = Number(sessionStorage.getItem('nothi-chunk-reload')) || 0; } catch { /* private mode */ }
  if (Date.now() - last < 30000) return;
  try { sessionStorage.setItem('nothi-chunk-reload', String(Date.now())); } catch { /* private mode */ }
  const failed = String(err?.message).match(/https?:\/\/\S+\.js/)?.[0];
  refreshFiles(failed).then(() => window.location.reload());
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
