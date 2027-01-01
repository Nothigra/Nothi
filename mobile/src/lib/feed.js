/**
 * The order of the feed.
 *  - never seen first; what I have already seen goes to the end, oldest first
 *  - what works with my software before the rest
 *  - never twice the same creator in a row when it can be avoided
 *  - a pack that can be tried (before/after, sound, clip) goes before one with only a cover
 *  - one pack in four comes from a shop with few sales, so new sellers get a chance
 * Deterministic for a given `seed`, so the list never moves while it is being read.
 */
export function buildFeed(products, { seen = [], exclude = [], works = () => true, lively = () => false, seed = 1 } = {}) {
  const out = new Set(exclude);
  const rank = new Map(seen.map((id, i) => [id, i])); // most recent first
  const pool = products.filter((p) => !out.has(p.id));
  const sales = {};
  for (const p of products) sales[p.seller_id] = (sales[p.seller_id] || 0) + (p.sales_count || 0);
  const mid = Object.values(sales).sort((a, b) => a - b)[Math.floor(Object.keys(sales).length / 2)] || 0;

  const noise = (id) => { let h = seed * 2654435761; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
  const top = Math.max(1, ...pool.map((p) => p.popular_score || p.sales_count || 0));
  const score = (p) => (p.is_boosted ? 0.35 : 0) + (lively(p) ? 0.3 : 0) + 0.45 * ((p.popular_score || p.sales_count || 0) / top) + 0.15 * ((p.rating || 0) / 5) + 0.5 * noise(p.id);

  const fresh = pool.filter((p) => !rank.has(p.id)).sort((a, b) => score(b) - score(a));
  const old = pool.filter((p) => rank.has(p.id)).sort((a, b) => rank.get(b.id) - rank.get(a.id));
  const small = (p) => sales[p.seller_id] < mid;
  return [...spread(fresh.filter(works), small), ...spread(fresh.filter((p) => !works(p)), small), ...old];
}

function spread(list, isSmall) {
  const left = [...list];
  const res = [];
  while (left.length) {
    const last = res[res.length - 1]?.seller_id;
    const ok = (p) => p.seller_id !== last;
    let i = -1;
    if (res.length % 4 === 3) i = left.findIndex((p) => ok(p) && isSmall(p));
    if (i < 0) {
      // the creator who has more than half of what is left must go now, or they end up side by side
      const n = {};
      for (const p of left) n[p.seller_id] = (n[p.seller_id] || 0) + 1;
      i = left.findIndex((p) => ok(p) && n[p.seller_id] * 2 > left.length);
    }
    if (i < 0) i = left.findIndex(ok);
    res.push(...left.splice(Math.max(0, i), 1));
  }
  return res;
}
