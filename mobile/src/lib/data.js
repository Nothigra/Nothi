import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supa';

/* ── tiny cache: screens show the last data at once, then refresh quietly ── */
const cache = new Map();
const listeners = new Map();

export function useQuery(key, fn, { enabled = true } = {}) {
  const [state, setState] = useState(() => ({ data: cache.get(key), loading: !cache.has(key), error: null }));
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async () => {
    if (!enabled) return;
    setState((s) => ({ ...s, loading: s.data === undefined, error: null }));
    try {
      const data = await fnRef.current();
      cache.set(key, data);
      setState({ data, loading: false, error: null });
      (listeners.get(key) || []).forEach((l) => l(data));
    } catch (error) {
      setState((s) => ({ ...s, loading: false, error }));
    }
  }, [key, enabled]);

  useEffect(() => {
    setState({ data: cache.get(key), loading: enabled && !cache.has(key), error: null });
    run();
    const l = (data) => setState({ data, loading: false, error: null });
    const arr = listeners.get(key) || [];
    listeners.set(key, [...arr, l]);
    return () => listeners.set(key, (listeners.get(key) || []).filter((x) => x !== l));
  }, [key, run, enabled]);

  return { ...state, reload: run };
}

export function invalidate(prefix) {
  for (const k of cache.keys()) if (k.startsWith(prefix)) cache.delete(k);
}

/* ── formatting ── */
export function text(field, lang) {
  if (!field) return '';
  let f = field;
  if (typeof f === 'string' && f.trim().startsWith('{')) {
    try { f = JSON.parse(f); } catch { return field; }
  }
  if (typeof f === 'string') return f;
  return f[lang] || f.en || f.fr || Object.values(f)[0] || '';
}

export function priceOf(p) {
  if (!p) return 0;
  const saleOn = p.sale_price != null && (!p.sale_ends_at || new Date(p.sale_ends_at) > new Date());
  return Number(saleOn ? p.sale_price : p.price) || 0;
}
export function onSale(p) {
  return p?.sale_price != null && Number(p.sale_price) < Number(p.price) && (!p.sale_ends_at || new Date(p.sale_ends_at) > new Date());
}
export function money(n, lang = 'en') { // euros, like the website
  return new Intl.NumberFormat(lang === 'fr' ? 'fr-BE' : 'en-IE', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0);
}
export function thumbOf(p) {
  const m = p?.media?.[0];
  if (m) return m.thumbUrl || (m.type === 'image' ? m.url : m.posterUrl) || '';
  return p?.images?.[0] || '';
}
const isSound = (m) => /^audio/.test(m?.type || '') || /\.(mp3|wav|ogg|m4a)(\?|$)/i.test(m?.url || '');
export function mediaOf(p) {
  if (p?.media?.length) {
    return p.media.filter((m) => !isSound(m)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((m) => ({ type: m.type, src: m.type === 'video' ? m.url : m.url, poster: m.posterUrl || m.thumbUrl }));
  }
  const imgs = (p?.images || []).map((src) => ({ type: 'image', src }));
  if (!imgs.length && p?.video_url) return [{ type: 'video', src: p.video_url }];
  return imgs;
}
/** How a product can be tried: before / after, a sound, a clip, or just its cover. */
export function previewOf(p) {
  const c = p?.compare_media;
  if (c?.before && c?.after) return { kind: 'compare', before: c.before, after: c.after };
  const snd = (p?.media || []).find(isSound);
  if (snd) return { kind: 'sound', src: snd.url };
  const vid = (p?.media || []).find((m) => m.type === 'video' && m.url)?.url || p?.video_url;
  if (vid) return { kind: 'video', src: vid };
  return { kind: 'cover' };
}
export function isNew(p) {
  return p?.created_at && Date.now() - new Date(p.created_at) < 14 * 864e5;
}
export function ago(d, lang) {
  const s = (Date.now() - new Date(d)) / 1000;
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto', style: 'short' });
  if (s < 60) return rtf.format(0, 'second');
  if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  if (s < 604800) return rtf.format(-Math.round(s / 86400), 'day');
  return new Date(d).toLocaleDateString(lang, { day: 'numeric', month: 'short' });
}

/* ── products ── */
const LIST_COLS = 'id,title,price,sale_price,sale_ends_at,category,software,media,images,video_url,rating,reviews_count,sales_count,seller_id,creator_username,creator_avatar,creator_is_pro,created_at,popular_score,is_boosted';

export async function fetchProducts() {
  const list = (cols) => supabase.from('public_products').select(cols).order('created_at', { ascending: false }).limit(300);
  let { data, error } = await list(`${LIST_COLS},description,format,file_size,compare_media`);
  if (error) ({ data, error } = await list(LIST_COLS)); // a database without the v2 columns yet
  if (error) throw error;
  return data || [];
}

export async function fetchProduct(id) {
  const { data, error } = await supabase.from('public_products').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchReviews(productId) {
  const { data, error } = await supabase.from('reviews').select('id,rating,comment,created_at,buyer_id').eq('product_id', productId).order('created_at', { ascending: false }).limit(30);
  if (error) return [];
  const ids = [...new Set((data || []).map((r) => r.buyer_id))];
  if (!ids.length) return [];
  const { data: people } = await supabase.from('public_profiles').select('id,username,avatar_url').in('id', ids);
  return data.map((r) => ({ ...r, buyer: people?.find((x) => x.id === r.buyer_id) }));
}

export async function fetchCreator(id) {
  const [{ data: profile, error }, { data: products }, { count }] = await Promise.all([
    supabase.from('public_profiles').select('id,username,avatar_url,bio,software,is_pro,level,tier').eq('id', id).maybeSingle(),
    supabase.from('public_products').select(LIST_COLS).eq('seller_id', id).order('created_at', { ascending: false }),
    supabase.from('follows').select('creator_id', { count: 'exact', head: true }).eq('creator_id', id),
  ]);
  if (error) throw error;
  return { profile, products: products || [], followers: count || 0 };
}

export async function fetchCreators() {
  const { data } = await supabase.from('public_profiles').select('id,username,avatar_url,is_pro,level').not('username', 'is', null).order('level', { ascending: false }).limit(20);
  return data || [];
}

/* ── purchases ── */
export async function fetchPurchases(userId) {
  const { data, error } = await supabase.from('purchases').select('*').eq('buyer_id', userId).order('purchased_at', { ascending: false });
  if (error) throw error;
  const rows = (data || []).filter((p) => !p.refunded_at && p.status !== 'refunded');
  const ids = [...new Set(rows.map((p) => p.product_id).filter(Boolean))];
  if (!ids.length) return [];
  const { data: products } = await supabase.from('public_products').select(LIST_COLS).in('id', ids);
  return rows.map((p) => ({ ...p, product: products?.find((x) => x.id === p.product_id) })).filter((p) => p.product);
}

export async function claimFree(userId, product) {
  const { error } = await supabase.from('purchases').insert({
    buyer_id: userId,
    seller_id: product.seller_id || product.creator_id,
    product_id: product.id,
    price_paid: 0,
    currency: 'USD',
    is_free: true,
    status: 'completed',
  });
  if (error && error.code !== '23505') throw error;
}

/* ── follows ── */
export async function isFollowing(me, creatorId) {
  const { count } = await supabase.from('follows').select('creator_id', { count: 'exact', head: true }).eq('follower_id', me).eq('creator_id', creatorId);
  return (count || 0) > 0;
}
export async function setFollow(me, creatorId, on) {
  if (on) {
    const { error } = await supabase.from('follows').insert({ follower_id: me, creator_id: creatorId });
    if (error && error.code !== '23505') throw error;
  } else {
    const { error } = await supabase.from('follows').delete().eq('follower_id', me).eq('creator_id', creatorId);
    if (error) throw error;
  }
}

/* ── messages ── */
const MSG_SELECT = '*, sender:public_profiles!sender_id(id,username,avatar_url), receiver:public_profiles!receiver_id(id,username,avatar_url), product:public_products!product_id(id,title,media,images,seller_id)';

export async function fetchMessages(me) {
  const { data, error } = await supabase.from('messages').select(MSG_SELECT)
    .or(`sender_id.eq.${me},receiver_id.eq.${me}`).order('created_at', { ascending: true }).limit(1000);
  if (error) throw error;
  return data || [];
}

export function toConversations(messages, me) {
  const map = new Map();
  for (const m of messages) {
    const mine = m.sender_id === me;
    const partnerId = mine ? m.receiver_id : m.sender_id;
    const id = [me, partnerId].sort().join('_') + '_' + (m.product_id || 'general');
    if (!map.has(id)) {
      map.set(id, { id, partnerId, partner: mine ? m.receiver : m.sender, productId: m.product_id, product: Array.isArray(m.product) ? m.product[0] : m.product, messages: [], unread: 0 });
    }
    const c = map.get(id);
    c.messages.push(m);
    c.last = m;
    if (!mine && !m.read_at) c.unread += 1;
  }
  return [...map.values()].sort((a, b) => new Date(b.last.created_at) - new Date(a.last.created_at));
}

export async function sendMessage({ me, partnerId, productId, content }) {
  const { data, error } = await supabase.from('messages').insert({ sender_id: me, receiver_id: partnerId, product_id: productId || null, content }).select(MSG_SELECT).single();
  if (error) throw error;
  return data;
}

export async function markRead(me, partnerId, productId) {
  let q = supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('receiver_id', me).eq('sender_id', partnerId).is('read_at', null);
  q = productId ? q.eq('product_id', productId) : q.is('product_id', null);
  await q;
}

export const CATEGORIES = ['packs', 'effects', 'transitions', 'luts', 'sfx', 'overlays', 'templates', 'projects', 'scripts', 'plugins', 'extensions'];
const MARKS = { 'After Effects': 'Ae', 'Premiere Pro': 'Pr', 'DaVinci Resolve': 'Dv', 'Final Cut Pro': 'Fc', CapCut: 'Cc', 'Alight Motion': 'Am', Photoshop: 'Ps', Lightroom: 'Lr', Blender: 'Bl', 'Cinema 4D': 'C4', 'Vegas Pro': 'Vg', Filmora: 'Fi' };
export const swMark = (name) => MARKS[name] || String(name).split(/\s+/).map((w) => w[0]).join('').slice(0, 2);
/** 'All' (sounds, overlays…) works with every software. */
export const worksWith = (p, list) => !list.length || (p.software || []).some((s) => s === 'All' || list.includes(s));
export const SOFTWARE = ['After Effects', 'CapCut', 'Premiere Pro', 'DaVinci Resolve', 'Alight Motion', 'Blender', 'Cinema 4D', 'Final Cut Pro', 'Filmora', 'iMovie', 'Blurrr', 'Vegas Pro'];

/** Put fresh data in the cache and update every screen showing it. */
export function prime(key, data) {
  cache.set(key, data);
  (listeners.get(key) || []).forEach((l) => l(data));
}
export function peek(key) { return cache.get(key); }
