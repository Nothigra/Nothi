/**
 * Demo mode: a pretend database that lives in memory, so the app runs with no
 * Supabase keys (for working on the look only). Nothing is sent anywhere.
 * It understands just the queries the app uses.
 */
import * as D from './data';

const db = {
  public_products: D.products,
  products: D.products,
  public_profiles: [...D.creators],
  profiles: [D.myProfile],
  purchases: [...D.purchases],
  follows: [...D.follows],
  reviews: [...D.reviews],
  messages: [...D.messages],
};

const profileOf = (id) => {
  const p = id === D.ME ? D.myProfile : D.creators.find((x) => x.id === id);
  return p ? { id: p.id, username: p.username, avatar_url: p.avatar_url } : null;
};
const productOf = (id) => {
  const p = D.products.find((x) => x.id === id);
  return p ? { id: p.id, title: p.title, media: p.media, images: p.images, seller_id: p.seller_id } : null;
};
const withLinks = (m) => ({ ...m, sender: profileOf(m.sender_id), receiver: profileOf(m.receiver_id), product: productOf(m.product_id) });

class Query {
  constructor(table) { this.t = table; this.op = 'select'; this.filters = []; this.sort = null; this.max = null; this.mode = 'many'; this.head = false; this.back = false; }

  select(_cols, opts = {}) { if (this.op === 'select') this.head = !!opts.head; else this.back = true; return this; }
  insert(rows) { this.op = 'insert'; this.rows = Array.isArray(rows) ? rows : [rows]; return this; }
  update(patch) { this.op = 'update'; this.patch = patch; return this; }
  delete() { this.op = 'delete'; return this; }

  eq(k, v) { this.filters.push((r) => r[k] === v); return this; }
  in(k, list) { this.filters.push((r) => list.includes(r[k])); return this; }
  is(k, v) { this.filters.push((r) => (r[k] ?? null) === v); return this; }
  not(k, _op, v) { this.filters.push((r) => (r[k] ?? null) !== v); return this; }
  or(expr) {
    const parts = expr.split(',').map((s) => s.split('.eq.'));
    this.filters.push((r) => parts.some(([k, v]) => r[k] === v));
    return this;
  }
  order(k, { ascending = true } = {}) { this.sort = [k, ascending]; return this; }
  limit(n) { this.max = n; return this; }
  maybeSingle() { this.mode = 'maybe'; return this; }
  single() { this.mode = 'one'; return this; }

  run() {
    let rows = db[this.t] || [];
    const match = (r) => this.filters.every((f) => f(r));

    if (this.op === 'insert') {
      const added = [];
      for (const row of this.rows) {
        const dup = (this.t === 'purchases' && rows.some((r) => r.buyer_id === row.buyer_id && r.product_id === row.product_id))
          || (this.t === 'follows' && rows.some((r) => r.follower_id === row.follower_id && r.creator_id === row.creator_id));
        if (dup) return { data: null, error: { code: '23505', message: 'already there' } };
        const full = { id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, created_at: new Date().toISOString(), purchased_at: new Date().toISOString(), ...row };
        rows.push(full);
        added.push(this.t === 'messages' ? withLinks(full) : full);
      }
      return this.shape(this.back ? added : null);
    }
    if (this.op === 'update') {
      rows.filter(match).forEach((r) => Object.assign(r, this.patch));
      return { data: null, error: null };
    }
    if (this.op === 'delete') {
      db[this.t] = rows.filter((r) => !match(r));
      return { data: null, error: null };
    }

    let out = rows.filter(match);
    if (this.head) return { data: null, count: out.length, error: null };
    if (this.sort) {
      const [k, asc] = this.sort;
      out = [...out].sort((a, b) => ((a[k] ?? 0) > (b[k] ?? 0) ? 1 : (a[k] ?? 0) < (b[k] ?? 0) ? -1 : 0) * (asc ? 1 : -1));
    }
    if (this.max != null) out = out.slice(0, this.max);
    if (this.t === 'messages') out = out.map(withLinks);
    return this.shape(out);
  }

  shape(list) {
    if (list == null) return { data: null, error: null };
    if (this.mode === 'many') return { data: list.map((r) => ({ ...r })), error: null };
    return { data: list[0] ? { ...list[0] } : null, error: null };
  }

  then(ok, fail) {
    return new Promise((r) => setTimeout(r, 120)).then(() => this.run()).then(ok, fail);
  }
}

/* ── pretend sign-in: you start signed in as "noah"; any email / password works ── */
const KEY = 'nothi-demo-signed-out';
const listeners = new Set();
const makeSession = () => ({
  access_token: 'demo', refresh_token: 'demo', expires_at: Math.floor(Date.now() / 1000) + 86400,
  user: { id: D.ME, email: D.myProfile.email, aud: 'authenticated' },
});
let session = (() => { try { return localStorage.getItem(KEY) === '1' ? null : makeSession(); } catch { return makeSession(); } })();
const setSession = (s) => {
  session = s;
  try { localStorage.setItem(KEY, s ? '0' : '1'); } catch { /* ignore */ }
  listeners.forEach((cb) => cb(s ? 'SIGNED_IN' : 'SIGNED_OUT', s));
};
const signIn = async () => { setSession(makeSession()); return { data: { session }, error: null }; };

export const demoClient = {
  from: (table) => new Query(table),
  channel: () => { const ch = { on: () => ch, subscribe: () => ch }; return ch; },
  removeChannel: () => {},
  auth: {
    getSession: async () => ({ data: { session } }),
    onAuthStateChange: (cb) => { listeners.add(cb); return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } }; },
    signInWithPassword: signIn,
    signUp: signIn,
    signInWithOAuth: async () => { await signIn(); return { data: { url: null }, error: null }; },
    signOut: async () => { setSession(null); return { error: null }; },
    resetPasswordForEmail: async () => ({ data: {}, error: null }),
    exchangeCodeForSession: async () => ({}),
    setSession: async () => ({}),
  },
};
