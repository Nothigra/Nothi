// v2Api.js — everything the Nothi v2 features read and write.
//
// Real mode: Supabase tables / functions from migration 028 + edge functions.
// If migration 028 is not applied yet (e.g. a preview on the live database),
// reads return empty results instead of breaking the page.
// Test-data mode (local dev without keys): a small demo store in localStorage.

import { supabase, isMockMode, invokeFunction } from '../lib/supabase';

// ─────────────────────────────────────────────────────────────────────────
// helpers
// ─────────────────────────────────────────────────────────────────────────
const MISSING = ['42P01', 'PGRST205', 'PGRST202', '42883', 'PGRST200'];
const isMissing = (error) => !!error && (MISSING.includes(error.code) || /does not exist|Could not find/i.test(error.message || ''));
export const v2Ready = { value: true };

async function read(query, fallback) {
  const { data, error } = await query;
  if (error) {
    if (isMissing(error)) { v2Ready.value = false; return fallback; }
    console.warn('[v2]', error.message);
    return fallback;
  }
  return data ?? fallback;
}
async function write(query) {
  const { data, error } = await query;
  if (error) {
    const e = new Error(isMissing(error) ? 'not_ready' : (error.message || 'error'));
    e.code = error.code;
    throw e;
  }
  return data;
}
const uid = async () => {
  if (isMockMode) return demoUserId();
  const { data } = await supabase.auth.getSession();
  return data?.session?.user?.id ?? null;
};

// ── Demo store (test-data mode only) ─────────────────────────────────────
const DEMO_KEY = 'nothi-v2-demo';
function demoUserId() {
  try { return localStorage.getItem('digilab-session') || 'demo-user'; } catch { return 'demo-user'; }
}
const ago = (h) => new Date(Date.now() - h * 3600000).toISOString();
function seedDemo() {
  const ideas = [
    ['Écouter les packs de sons avant d\'acheter', 'Une forme d\'onde cliquable sur chaque pack SFX, et le son au survol des cartes.', 'buyer', 'planned', 48, 6, 70],
    ['Panneau Nothi dans After Effects et Premiere', 'Retrouver ses packs achetés dans le logiciel et les glisser dans la timeline.', 'buyer', 'in_progress', 41, 9, 120],
    ['Envoyer un pack sur mon ordinateur depuis l\'appli', 'Un bouton dans la bibliothèque de l\'appli pour recevoir le lien sur l\'ordinateur.', 'app', 'done', 35, 4, 300],
    ['Codes promo pour les créateurs', 'Créer un code -20 % pour sa communauté TikTok.', 'seller', 'done', 29, 3, 400],
    ['Avant / après pour les LUTs', 'Un curseur pour comparer l\'image avec et sans la LUT.', 'buyer', 'reviewing', 22, 2, 30],
    ['Concours de montage chaque mois', 'Un thème, des packs imposés, et la communauté vote.', 'other', 'proposed', 17, 5, 12],
    ['Rayon « utilisable sur téléphone »', 'Les packs CapCut, Alight Motion et VN regroupés.', 'app', 'proposed', 9, 1, 6],
    ['Mode hors-ligne pour la bibliothèque', 'Voir mes achats même sans réseau.', 'app', 'proposed', 4, 0, 3],
  ].map(([title, body, category, status, vote_count, comment_count, h], i) => ({
    id: `idea-${i + 1}`, author_id: null, author_username: i % 2 ? 'lea.edits' : null, title, body, category, status,
    vote_count, comment_count, created_at: ago(h), official_note: status === 'in_progress' ? 'On s\'y met ! Première version prévue pour janvier.' : null,
  }));
  const services = [
    { id: 'svc-1', seller_id: 'demo-seller-1', seller_username: 'lea.edits', seller_level: 12, seller_is_pro: true, title: 'Je monte ta vidéo TikTok avec effets et sous-titres', category: 'editing', software: ['After Effects', 'Premiere Pro'], rating: 4.9, reviews_count: 38, orders_count: 52, from_price: 25, fastest_days: 2, media: [{ url: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=800&q=70' }],
      description: 'Envoie-moi tes rushs, je m\'occupe du rythme, des transitions, des sous-titres animés et du son. Format 9:16 prêt à poster.',
      packages: [
        { id: 'pkg-1a', tier: 1, name: 'Essentiel', description: '30 s, coupes + sous-titres', price: 25, delivery_days: 3, revisions: 1 },
        { id: 'pkg-1b', tier: 2, name: 'Standard', description: '60 s, transitions + sound design', price: 45, delivery_days: 3, revisions: 2 },
        { id: 'pkg-1c', tier: 3, name: 'Premium', description: '90 s, motion design sur mesure', price: 80, delivery_days: 5, revisions: 3 },
      ] },
    { id: 'svc-2', seller_id: 'demo-seller-2', seller_username: 'kaito.motion', seller_level: 18, seller_is_pro: false, title: 'Étalonnage cinéma de ton clip ou court-métrage', category: 'color', software: ['DaVinci Resolve'], rating: 5, reviews_count: 14, orders_count: 19, from_price: 40, fastest_days: 2, media: [{ url: 'https://images.unsplash.com/photo-1536240478700-b869070f9279?w=800&q=70' }],
      description: 'Look cinéma, peau naturelle, ciel travaillé. Je livre le projet DaVinci et une LUT de ton look.',
      packages: [
        { id: 'pkg-2a', tier: 1, name: 'Clip court', description: 'Jusqu\'à 2 min', price: 40, delivery_days: 2, revisions: 1 },
        { id: 'pkg-2b', tier: 2, name: 'Clip long', description: 'Jusqu\'à 5 min + LUT', price: 90, delivery_days: 4, revisions: 2 },
      ] },
    { id: 'svc-3', seller_id: 'demo-seller-3', seller_username: 'sound.by.max', seller_level: 7, seller_is_pro: false, title: 'Sound design et mixage pour tes edits', category: 'sound', software: ['Premiere Pro', 'CapCut'], rating: 4.8, reviews_count: 9, orders_count: 11, from_price: 15, fastest_days: 1, media: [{ url: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=800&q=70' }],
      description: 'Whooshs, impacts, ambiance et mix propre. Ton edit sonne pro.',
      packages: [{ id: 'pkg-3a', tier: 1, name: 'Edit court', description: 'Jusqu\'à 60 s', price: 15, delivery_days: 1, revisions: 2 }] },
    { id: 'svc-4', seller_id: 'demo-seller-1', seller_username: 'lea.edits', seller_level: 12, seller_is_pro: true, title: 'Miniature YouTube qui donne envie de cliquer', category: 'thumbnail', software: ['Photoshop'], rating: 4.7, reviews_count: 21, orders_count: 30, from_price: 12, fastest_days: 1, media: [{ url: 'https://images.unsplash.com/photo-1611162616305-c69b3fa7fbe0?w=800&q=70' }],
      description: 'Une miniature claire, lisible sur téléphone, avec 2 variantes.',
      packages: [{ id: 'pkg-4a', tier: 1, name: '1 miniature', description: '2 variantes', price: 12, delivery_days: 1, revisions: 2 }] },
  ];
  const me = demoUserId();
  const orders = [{
    id: 'ord-1', service_id: 'svc-1', package_id: 'pkg-1b', buyer_id: me, seller_id: 'demo-seller-1', seller_username: 'lea.edits', buyer_username: 'toi',
    title: services[0].title, package_name: 'Standard', price_cents: 4500, status: 'delivered', revisions_allowed: 2, revisions_used: 0,
    delivery_days: 3, due_at: ago(-30), delivered_at: ago(5), auto_complete_at: ago(-67), created_at: ago(50),
    brief: 'Montage de mon voyage au Japon, 60 secondes, musique énergique.',
  }];
  const events = [
    { id: 'e1', order_id: 'ord-1', actor_id: me, kind: 'created', body: orders[0].brief, created_at: ago(50) },
    { id: 'e2', order_id: 'ord-1', actor_id: me, kind: 'paid', created_at: ago(50) },
    { id: 'e3', order_id: 'ord-1', actor_id: 'demo-seller-1', kind: 'started', body: 'Merci ! Je commence ce soir 🙌', created_at: ago(44) },
    { id: 'e4', order_id: 'ord-1', actor_id: 'demo-seller-1', kind: 'delivery', body: 'Voilà ta vidéo, dis-moi si tu veux changer quelque chose.', attachment_name: 'japon_v1.mp4', attachment_url: '#', created_at: ago(5) },
  ];
  const notifications = [
    { id: 'n1', category: 'sales', kind: 'sale', data: { title: 'Glitch Transitions Vol. 2', amount_cents: 855, country: 'US' }, created_at: ago(0.3), read_at: null },
    { id: 'n2', category: 'orders', kind: 'order_delivery', data: { title: services[0].title, order_id: 'ord-1' }, created_at: ago(5), read_at: null },
    { id: 'n3', category: 'price_drops', kind: 'price_drop', data: { title: 'Cinematic LUTs', price: 29, sale_price: 19, product_id: 'p1' }, created_at: ago(20), read_at: null },
    { id: 'n4', category: 'follows', kind: 'new_product', data: { title: 'Anime Speed Ramps', creator: 'kaito.motion', product_id: 'p2' }, created_at: ago(30), read_at: ago(1) },
    { id: 'n5', category: 'ideas', kind: 'idea_status', data: { title: 'Panneau Nothi dans After Effects et Premiere', status: 'in_progress', idea_id: 'idea-2' }, created_at: ago(70), read_at: ago(60) },
  ];
  return { ideas, votes: ['idea-2'], comments: [
    { id: 'c1', idea_id: 'idea-2', username: 'nothi', is_official: true, body: 'On s\'y met ! Première version prévue pour janvier.', created_at: ago(100) },
    { id: 'c2', idea_id: 'idea-2', username: 'lea.edits', body: 'Trop hâte, ça va me faire gagner un temps fou.', created_at: ago(90) },
  ], services, orders, events, notifications, seller: null, coupons: [
    { id: 'cp1', code: 'TIKTOK20', percent_off: 20, product_id: null, max_uses: 100, used_count: 14, expires_at: null, active: true },
  ], videos: [] };
}
function demo() {
  try {
    const s = JSON.parse(localStorage.getItem(DEMO_KEY));
    if (s && s.ideas) return s;
  } catch { /* ignore */ }
  const s = seedDemo();
  saveDemo(s);
  return s;
}
function saveDemo(s) { try { localStorage.setItem(DEMO_KEY, JSON.stringify(s)); } catch { /* ignore */ } }
const rid = () => Math.random().toString(36).slice(2, 10);

// ─────────────────────────────────────────────────────────────────────────
// Ideas
// ─────────────────────────────────────────────────────────────────────────
export const IDEA_STATUSES = ['proposed', 'reviewing', 'planned', 'in_progress', 'done', 'declined'];
export const IDEA_CATEGORIES = ['buyer', 'seller', 'app', 'bug', 'other'];
const trending = (i) => i.vote_count / Math.pow((Date.now() - new Date(i.created_at).getTime()) / 3600000 + 2, 1.5);

export async function listIdeas({ sort = 'trending', category = 'all', status = 'open' } = {}) {
  let rows;
  if (isMockMode) {
    rows = demo().ideas.map((i) => ({ ...i, trending_score: trending(i) }));
  } else {
    rows = await read(supabase.from('ideas_ranked').select('*').neq('status', 'duplicate').limit(200), []);
  }
  if (category !== 'all') rows = rows.filter((i) => i.category === category);
  if (status === 'open') rows = rows.filter((i) => !['done', 'declined', 'duplicate'].includes(i.status));
  else if (status !== 'all') rows = rows.filter((i) => i.status === status);
  const by = {
    trending: (a, b) => b.trending_score - a.trending_score,
    top: (a, b) => b.vote_count - a.vote_count,
    new: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  }[sort] || (() => 0);
  return [...rows].sort(by);
}

export async function myIdeaVotes() {
  if (isMockMode) return new Set(demo().votes);
  const me = await uid();
  if (!me) return new Set();
  const rows = await read(supabase.from('idea_votes').select('idea_id').eq('user_id', me), []);
  return new Set(rows.map((r) => r.idea_id));
}

export async function voteIdea(ideaId, on) {
  if (isMockMode) {
    const s = demo();
    const idea = s.ideas.find((i) => i.id === ideaId);
    if (on && !s.votes.includes(ideaId)) { s.votes.push(ideaId); idea.vote_count++; }
    if (!on && s.votes.includes(ideaId)) { s.votes = s.votes.filter((v) => v !== ideaId); idea.vote_count--; }
    saveDemo(s);
    return;
  }
  const me = await uid();
  if (on) await write(supabase.from('idea_votes').insert({ idea_id: ideaId, user_id: me }));
  else await write(supabase.from('idea_votes').delete().eq('idea_id', ideaId).eq('user_id', me));
}

export async function createIdea({ title, body, category }) {
  if (isMockMode) {
    const s = demo();
    const idea = { id: `idea-${rid()}`, author_id: demoUserId(), author_username: 'toi', title, body, category, status: 'proposed', vote_count: 1, comment_count: 0, created_at: new Date().toISOString() };
    s.ideas.unshift(idea); s.votes.push(idea.id); saveDemo(s);
    return idea;
  }
  const me = await uid();
  const idea = await write(supabase.from('ideas').insert({ author_id: me, title, body, category }).select().single());
  await supabase.from('idea_votes').insert({ idea_id: idea.id, user_id: me }); // you vote for your own idea
  return idea;
}

export async function findSimilarIdeas(text) {
  const words = String(text).toLowerCase().split(/\W+/).filter((w) => w.length > 3);
  if (words.length === 0) return [];
  const all = await listIdeas({ status: 'all', sort: 'top' });
  return all.map((i) => ({ i, score: words.filter((w) => `${i.title} ${i.body}`.toLowerCase().includes(w)).length }))
    .filter((x) => x.score >= Math.min(2, words.length)).sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.i);
}

export async function listIdeaComments(ideaId) {
  if (isMockMode) return demo().comments.filter((c) => c.idea_id === ideaId);
  const rows = await read(supabase.from('idea_comments').select('id, body, is_official, created_at, user_id, profiles(username, avatar_url)').eq('idea_id', ideaId).order('created_at'), []);
  return rows.map((r) => ({ ...r, username: r.profiles?.username, avatar_url: r.profiles?.avatar_url }));
}

export async function addIdeaComment(ideaId, body) {
  if (isMockMode) {
    const s = demo();
    const c = { id: rid(), idea_id: ideaId, username: 'toi', body, created_at: new Date().toISOString() };
    s.comments.push(c); s.ideas.find((i) => i.id === ideaId).comment_count++; saveDemo(s);
    return c;
  }
  const me = await uid();
  return write(supabase.from('idea_comments').insert({ idea_id: ideaId, user_id: me, body }).select().single());
}

export async function setIdeaStatus(ideaId, status, note) {
  if (isMockMode) {
    const s = demo(); Object.assign(s.ideas.find((i) => i.id === ideaId), { status, official_note: note ?? null }); saveDemo(s); return;
  }
  await write(supabase.from('ideas').update({ status, official_note: note ?? null }).eq('id', ideaId));
}

// ─────────────────────────────────────────────────────────────────────────
// Notifications + preferences
// ─────────────────────────────────────────────────────────────────────────
export const NOTIF_DEFAULTS = {
  sales: true, messages: true, follows: true, price_drops: true, updates: true, ideas: true, orders: true, shop: true,
  sounds: true, live_sound: true, email_receipts: true, email_weekly: true,
};

export async function listNotifications(limit = 50) {
  if (isMockMode) return demo().notifications;
  const me = await uid();
  if (!me) return [];
  return read(supabase.from('notifications').select('*').eq('user_id', me).order('created_at', { ascending: false }).limit(limit), []);
}
export async function markNotificationsRead(ids) {
  const now = new Date().toISOString();
  if (isMockMode) {
    const s = demo(); s.notifications.forEach((n) => { if (!ids || ids.includes(n.id)) n.read_at = n.read_at || now; }); saveDemo(s); return;
  }
  const me = await uid();
  let q = supabase.from('notifications').update({ read_at: now }).eq('user_id', me).is('read_at', null);
  if (ids) q = q.in('id', ids);
  await q;
}
/** Live: calls onNew(row) for each new notification. Returns an unsubscribe function. */
export function subscribeNotifications(userId, onNew) {
  if (isMockMode || !userId || !supabase) return () => {};
  const ch = supabase.channel(`notif-${userId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (p) => onNew(p.new))
    .subscribe();
  return () => { supabase.removeChannel(ch); };
}
export async function saveNotifPrefs(prefs) {
  if (isMockMode) return prefs;
  const { data, error } = await supabase.rpc('save_notif_prefs', { p_prefs: prefs });
  if (error) throw error;
  return data;
}

// ─────────────────────────────────────────────────────────────────────────
// Opening a shop (identity + parental consent for 13–17)
// ─────────────────────────────────────────────────────────────────────────
export async function getSellerStatus() {
  if (isMockMode) return demo().seller?.status ?? 'none';
  const { data, error } = await supabase.rpc('seller_status');
  if (error) return isMissing(error) ? 'ready' : 'none'; // before migration 028: old rules
  return data;
}
export async function getSellerIdentity() {
  if (isMockMode) return demo().seller;
  const me = await uid();
  return read(supabase.from('seller_profiles').select('legal_name, country, birthdate, guardian_name, guardian_email, guardian_confirmed_at').eq('user_id', me).maybeSingle(), null);
}
export function ageFrom(birthdate) {
  const b = new Date(birthdate); const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}
export async function openShop({ legalName, country, birthdate, guardianName, guardianEmail }) {
  if (isMockMode) {
    const minor = ageFrom(birthdate) < 18;
    const s = demo();
    s.seller = { legal_name: legalName, country, birthdate, guardian_name: guardianName, guardian_email: guardianEmail, status: minor ? 'waiting_guardian' : 'ready' };
    saveDemo(s);
    return { minor, guardian_confirmed: false };
  }
  const { data, error } = await supabase.rpc('open_shop', {
    p_legal_name: legalName, p_country: country, p_birthdate: birthdate,
    p_guardian_name: guardianName || null, p_guardian_email: guardianEmail || null,
  });
  if (error) throw new Error(/too_young/.test(error.message) ? 'too_young' : /guardian_required/.test(error.message) ? 'guardian_required' : error.message);
  return data;
}
export async function confirmGuardian(token) {
  if (isMockMode) { const s = demo(); if (s.seller) s.seller.status = 'ready'; saveDemo(s); return 'toi'; }
  const { data, error } = await supabase.rpc('confirm_guardian_consent', { p_token: token });
  if (error) throw error;
  return data;
}

// ─────────────────────────────────────────────────────────────────────────
// Withdrawal right & refunds
// ─────────────────────────────────────────────────────────────────────────
const EU = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB'.split(' ');
export const withdrawalDays = (country) => (EU.includes(String(country || '').toUpperCase()) ? 14 : 7);
export function guessCountry(profile) {
  if (profile?.country && /^[A-Za-z]{2}$/.test(profile.country)) return profile.country.toUpperCase();
  try {
    const loc = new Intl.Locale(navigator.language || 'en-US');
    const region = loc.maximize().region;
    if (region) return region;
  } catch { /* ignore */ }
  return null;
}
export async function waiveWithdrawal(purchaseId) {
  if (isMockMode) return new Date().toISOString();
  const { data, error } = await supabase.rpc('waive_withdrawal', { p_purchase_id: purchaseId });
  if (error) throw error;
  return data;
}
export async function requestRefund(purchaseId, reason, details) {
  if (isMockMode) return reason === 'withdrawal' ? { refunded: true } : { requested: true };
  return invokeFunction('request-refund', { purchaseId, reason, details });
}
export async function myRefundRequests() {
  if (isMockMode) return [];
  const me = await uid();
  return read(supabase.from('refund_requests').select('id, purchase_id, reason, status, created_at, admin_note').eq('buyer_id', me), []);
}

// ─────────────────────────────────────────────────────────────────────────
// Services (Fiverr-style)
// ─────────────────────────────────────────────────────────────────────────
export const SERVICE_CATEGORIES = ['editing', 'motion', 'color', 'sound', 'thumbnail', 'captions', 'vfx', 'other'];

export async function listServices({ category = 'all', q = '', sellerId = null } = {}) {
  let rows;
  if (isMockMode) rows = demo().services;
  else {
    let query = supabase.from('public_services').select('*').order('orders_count', { ascending: false }).limit(60);
    if (sellerId) query = query.eq('seller_id', sellerId);
    rows = await read(query, []);
  }
  if (sellerId && isMockMode) rows = rows.filter((s) => s.seller_id === sellerId || s.seller_username === sellerId);
  if (category !== 'all') rows = rows.filter((s) => s.category === category);
  if (q) { const k = q.toLowerCase(); rows = rows.filter((s) => `${s.title} ${s.description}`.toLowerCase().includes(k)); }
  return rows;
}
export async function getService(id) {
  if (isMockMode) return demo().services.find((s) => s.id === id) ?? null;
  const svc = await read(supabase.from('public_services').select('*').eq('id', id).maybeSingle(), null)
    ?? await read(supabase.from('services').select('*').eq('id', id).maybeSingle(), null);
  if (!svc) return null;
  const packages = await read(supabase.from('service_packages').select('*').eq('service_id', id).order('tier'), []);
  return { ...svc, packages };
}
export async function myServices() {
  if (isMockMode) return demo().services.filter((s) => s.seller_id === demoUserId());
  const me = await uid();
  const rows = await read(supabase.from('services').select('*, service_packages(*)').eq('seller_id', me).order('created_at', { ascending: false }), []);
  return rows.map((r) => ({ ...r, packages: (r.service_packages || []).sort((a, b) => a.tier - b.tier) }));
}
export async function saveService(service, packages) {
  if (isMockMode) {
    const s = demo();
    const row = { ...service, id: service.id || `svc-${rid()}`, seller_id: demoUserId(), seller_username: 'toi', packages,
      from_price: Math.min(...packages.map((p) => Number(p.price))), fastest_days: Math.min(...packages.map((p) => Number(p.delivery_days))),
      rating: 0, reviews_count: 0, orders_count: 0 };
    s.services = [row, ...s.services.filter((x) => x.id !== row.id)]; saveDemo(s);
    return row;
  }
  const me = await uid();
  const payload = { seller_id: me, title: service.title, description: service.description, category: service.category,
    software: service.software || [], media: service.media || [], status: service.status || 'draft' };
  const row = service.id
    ? await write(supabase.from('services').update(payload).eq('id', service.id).select().single())
    : await write(supabase.from('services').insert(payload).select().single());
  await write(supabase.from('service_packages').delete().eq('service_id', row.id));
  if (packages.length) {
    await write(supabase.from('service_packages').insert(packages.map((p, i) => ({
      service_id: row.id, tier: i + 1, name: p.name, description: p.description || '',
      price: Number(p.price), delivery_days: Number(p.delivery_days), revisions: Number(p.revisions ?? 1),
    }))));
  }
  return row;
}
export async function deleteService(id) {
  if (isMockMode) { const s = demo(); s.services = s.services.filter((x) => x.id !== id); saveDemo(s); return; }
  await write(supabase.from('services').delete().eq('id', id));
}
export async function orderService(packageId, brief) {
  if (isMockMode) {
    const s = demo();
    const svc = s.services.find((x) => x.packages?.some((p) => p.id === packageId));
    const pkg = svc.packages.find((p) => p.id === packageId);
    const id = `ord-${rid()}`;
    s.orders.unshift({ id, service_id: svc.id, buyer_id: demoUserId(), seller_id: svc.seller_id, seller_username: svc.seller_username,
      title: svc.title, package_name: pkg.name, price_cents: Math.round(pkg.price * 100), status: 'paid', brief,
      revisions_allowed: pkg.revisions, revisions_used: 0, delivery_days: pkg.delivery_days,
      due_at: new Date(Date.now() + pkg.delivery_days * 86400000).toISOString(), created_at: new Date().toISOString() });
    s.events.push({ id: rid(), order_id: id, actor_id: demoUserId(), kind: 'created', body: brief, created_at: new Date().toISOString() },
      { id: rid(), order_id: id, actor_id: demoUserId(), kind: 'paid', created_at: new Date().toISOString() });
    saveDemo(s);
    return { url: null, orderId: id };
  }
  return invokeFunction('create-service-checkout', { packageId, brief });
}
export async function listOrders(role = 'all') {
  const me = await uid();
  let rows;
  if (isMockMode) rows = demo().orders;
  else {
    rows = await read(supabase.from('service_orders').select('*').neq('status', 'awaiting_payment').order('created_at', { ascending: false }), []);
    const ids = [...new Set(rows.flatMap((r) => [r.buyer_id, r.seller_id]).filter(Boolean))];
    if (ids.length) {
      const people = await read(supabase.from('profiles').select('id, username, avatar_url').in('id', ids), []);
      const by = Object.fromEntries(people.map((p) => [p.id, p]));
      rows = rows.map((r) => ({ ...r, buyer_username: by[r.buyer_id]?.username, seller_username: by[r.seller_id]?.username }));
    }
  }
  if (role === 'buying') rows = rows.filter((r) => r.buyer_id === me);
  if (role === 'selling') rows = rows.filter((r) => r.seller_id === me);
  return rows;
}
export async function getOrder(id) {
  if (isMockMode) {
    const s = demo();
    return { order: s.orders.find((o) => o.id === id) ?? null, events: s.events.filter((e) => e.order_id === id) };
  }
  const order = await read(supabase.from('service_orders').select('*').eq('id', id).maybeSingle(), null);
  const events = await read(supabase.from('service_order_events').select('*').eq('order_id', id).order('created_at'), []);
  if (order) {
    const people = await read(supabase.from('profiles').select('id, username, avatar_url').in('id', [order.buyer_id, order.seller_id].filter(Boolean)), []);
    const by = Object.fromEntries(people.map((p) => [p.id, p]));
    order.buyer_username = by[order.buyer_id]?.username; order.seller_username = by[order.seller_id]?.username;
  }
  return { order, events };
}
export async function orderAction(id, action, body = null, url = null, name = null) {
  if (isMockMode) {
    const s = demo();
    const o = s.orders.find((x) => x.id === id);
    const me = demoUserId();
    const kind = { message: 'message', start: 'started', deliver: 'delivery', revision: 'revision', accept: 'accepted', dispute: 'dispute' }[action];
    if (action === 'start') o.status = 'in_progress';
    if (action === 'deliver') { o.status = 'delivered'; o.delivered_at = new Date().toISOString(); o.auto_complete_at = new Date(Date.now() + 3 * 86400000).toISOString(); }
    if (action === 'revision') { if (o.revisions_used >= o.revisions_allowed) throw new Error('no_revisions_left'); o.status = 'revision_requested'; o.revisions_used++; }
    if (action === 'accept') { o.status = 'completed'; o.completed_at = new Date().toISOString(); }
    if (action === 'dispute') o.status = 'disputed';
    s.events.push({ id: rid(), order_id: id, actor_id: me, kind, body, attachment_url: url, attachment_name: name, created_at: new Date().toISOString() });
    saveDemo(s);
    return o.status;
  }
  const { data, error } = await supabase.rpc('service_order_action', { p_order: id, p_action: action, p_body: body, p_url: url, p_name: name });
  if (error) throw new Error(error.message.replace(/^.*?:\s*/, ''));
  return data;
}
export function subscribeOrder(orderId, onEvent) {
  if (isMockMode || !supabase) return () => {};
  const ch = supabase.channel(`order-${orderId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'service_order_events', filter: `order_id=eq.${orderId}` }, (p) => onEvent(p.new))
    .subscribe();
  return () => { supabase.removeChannel(ch); };
}

// ─────────────────────────────────────────────────────────────────────────
// Seller tools: promo codes, funnel, "since you were away", first sale, referral
// ─────────────────────────────────────────────────────────────────────────
export async function listCoupons() {
  if (isMockMode) return demo().coupons;
  const me = await uid();
  return read(supabase.from('coupons').select('*').eq('seller_id', me).order('created_at', { ascending: false }), []);
}
export async function saveCoupon(c) {
  if (isMockMode) {
    const s = demo(); const row = { used_count: 0, active: true, ...c, id: c.id || rid(), code: c.code.toUpperCase() };
    s.coupons = [row, ...s.coupons.filter((x) => x.id !== row.id)]; saveDemo(s); return row;
  }
  const me = await uid();
  const payload = { seller_id: me, code: c.code.toUpperCase(), percent_off: Number(c.percent_off), product_id: c.product_id || null,
    max_uses: c.max_uses ? Number(c.max_uses) : null, expires_at: c.expires_at || null, active: c.active !== false };
  return c.id ? write(supabase.from('coupons').update(payload).eq('id', c.id).select().single())
    : write(supabase.from('coupons').insert(payload).select().single());
}
export async function deleteCoupon(id) {
  if (isMockMode) { const s = demo(); s.coupons = s.coupons.filter((x) => x.id !== id); saveDemo(s); return; }
  await write(supabase.from('coupons').delete().eq('id', id));
}
export async function checkCoupon(code, productIds) {
  if (isMockMode) {
    const c = demo().coupons.find((x) => x.code === String(code).toUpperCase() && x.active);
    return c ? productIds.map((id) => ({ product_id: id, percent_off: c.percent_off })) : [];
  }
  const { data, error } = await supabase.rpc('check_coupon', { p_code: code, p_product_ids: productIds });
  return error ? [] : (data || []);
}

export async function sellerSinceLastVisit() {
  if (isMockMode) {
    return { since: ago(9), sales: 3, free_claims: 1, earned_cents: 2565, countries: ['US', 'IN', 'FR'], top_product: 'Glitch Transitions Vol. 2' };
  }
  const { data, error } = await supabase.rpc('seller_since_last_visit');
  return error ? null : data;
}
export async function markDashboardSeen() {
  if (isMockMode) return;
  await supabase.rpc('mark_dashboard_seen');
}
export async function markFirstSaleSeen() {
  if (isMockMode) return;
  await supabase.rpc('mark_first_sale_seen');
}
export async function sellerFunnel(days = 30) {
  if (isMockMode) {
    return [
      { product_id: 'p1', title: 'Cinematic Color Grading Pack', views: 1240, cart_adds: 96, sales: 41 },
      { product_id: 'p2', title: 'Smooth Transitions Pack V2', views: 860, cart_adds: 51, sales: 12 },
      { product_id: 'p3', title: 'Glitch SFX', views: 310, cart_adds: 40, sales: 3 },
    ];
  }
  const { data, error } = await supabase.rpc('seller_funnel', { p_days: days });
  return error ? [] : (data || []);
}
export async function logCartAdd(productId) {
  if (isMockMode || !supabase) return;
  const device = window.matchMedia?.('(max-width: 768px)').matches ? 'mobile' : 'desktop';
  supabase.rpc('log_cart_add', { p_product_id: productId, p_device: device }).then(() => {}, () => {});
}

const REF_KEY = 'nothi-ref';
export function rememberReferrer() {
  try {
    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref && /^[a-z0-9._-]{2,30}$/i.test(ref) && !localStorage.getItem(REF_KEY)) localStorage.setItem(REF_KEY, ref);
  } catch { /* ignore */ }
}
export async function applyReferrer() {
  let ref = null;
  try { ref = localStorage.getItem(REF_KEY); } catch { /* ignore */ }
  if (!ref || isMockMode || !supabase) return;
  const { error } = await supabase.rpc('set_referrer', { p_username: ref });
  if (!error) { try { localStorage.removeItem(REF_KEY); } catch { /* ignore */ } }
}
export async function referralEarnings() {
  if (isMockMode) return [{ id: 'r1', amount_cents: 25, status: 'paid', created_at: ago(40) }, { id: 'r2', amount_cents: 48, status: 'pending', created_at: ago(5) }];
  const me = await uid();
  return read(supabase.from('referral_earnings').select('id, amount_cents, status, created_at').eq('referrer_id', me).order('created_at', { ascending: false }), []);
}

// ─────────────────────────────────────────────────────────────────────────
// Products: versions, videos "made with this pack"
// ─────────────────────────────────────────────────────────────────────────
export async function listVersions(productId) {
  if (isMockMode) return [{ version: '1.1', notes: '8 nouvelles transitions, correctif pour AE 2025', created_at: ago(200) }, { version: '1.0', notes: 'Première version', created_at: ago(900) }];
  return read(supabase.from('product_versions').select('version, notes, created_at').eq('product_id', productId).order('created_at', { ascending: false }), []);
}
export async function addVersion(productId, { version, notes, file_path, file_size }) {
  if (isMockMode) return;
  await write(supabase.from('product_versions').insert({ product_id: productId, version, notes, file_path, file_size }));
}
export function videoPlatform(url) {
  if (/tiktok\.com/i.test(url)) return 'tiktok';
  if (/youtu\.?be/i.test(url)) return 'youtube';
  if (/instagram\.com/i.test(url)) return 'instagram';
  return null;
}
export async function listProductVideos(productId) {
  if (isMockMode) return demo().videos.filter((v) => v.product_id === productId);
  const rows = await read(supabase.from('product_videos').select('id, url, platform, created_at, user_id, profiles(username)').eq('product_id', productId).eq('status', 'visible').order('created_at', { ascending: false }).limit(12), []);
  return rows.map((r) => ({ ...r, username: r.profiles?.username }));
}
export async function addProductVideo(productId, url) {
  const platform = videoPlatform(url);
  if (!platform) throw new Error('bad_url');
  if (isMockMode) { const s = demo(); s.videos.unshift({ id: rid(), product_id: productId, url, platform, username: 'toi', created_at: new Date().toISOString() }); saveDemo(s); return; }
  const me = await uid();
  await write(supabase.from('product_videos').insert({ product_id: productId, user_id: me, url, platform }));
}

// ─────────────────────────────────────────────────────────────────────────
// Contests
// ─────────────────────────────────────────────────────────────────────────
export async function currentContest() {
  if (isMockMode) {
    return { id: 'ct-1', title: 'Concours de décembre : « Premier hiver »', theme: 'Un edit de 15 à 30 s sur le thème de l\'hiver.', prize: 'Le gagnant reçoit 3 packs au choix + mis en avant sur l\'accueil', starts_at: ago(72), ends_at: ago(-24 * 20), entries: [] };
  }
  const now = new Date().toISOString();
  const c = await read(supabase.from('contests').select('*').lte('starts_at', now).gte('ends_at', now).order('ends_at').limit(1).maybeSingle(), null);
  if (!c) return null;
  const entries = await read(supabase.from('contest_entries').select('id, video_url, vote_count, user_id, profiles(username)').eq('contest_id', c.id).order('vote_count', { ascending: false }), []);
  return { ...c, entries: entries.map((e) => ({ ...e, username: e.profiles?.username })) };
}
export async function enterContest(contestId, videoUrl) {
  if (isMockMode) return;
  const me = await uid();
  await write(supabase.from('contest_entries').insert({ contest_id: contestId, user_id: me, video_url: videoUrl }));
}
export async function voteContest(contestId, entryId) {
  if (isMockMode) return;
  const me = await uid();
  await supabase.from('contest_votes').delete().eq('contest_id', contestId).eq('user_id', me);
  await write(supabase.from('contest_votes').insert({ contest_id: contestId, entry_id: entryId, user_id: me }));
}

// ─────────────────────────────────────────────────────────────────────────
// Admin (moderation)
// ─────────────────────────────────────────────────────────────────────────
export async function amIAdmin() {
  if (isMockMode) return true;
  const { data, error } = await supabase.rpc('is_admin');
  return !error && !!data;
}
export async function adminQueue() {
  if (isMockMode) {
    return {
      reports: [{ id: 'rep1', reason: 'duplicate_file', auto: true, details: 'Même fichier qu\'un autre vendeur', status: 'pending', created_at: ago(3), reported_product_id: 'p2' }],
      refunds: [{ id: 'rr1', reason: 'broken', details: 'Le ZIP ne s\'ouvre pas', status: 'pending', created_at: ago(8), purchase_id: 'x' }],
      products: [],
      disputes: [],
    };
  }
  const [reports, refunds, products, disputes] = await Promise.all([
    read(supabase.from('reports').select('*').eq('status', 'pending').order('created_at', { ascending: false }).limit(100), []),
    read(supabase.from('refund_requests').select('*, purchases(price_paid, product_id)').eq('status', 'pending').order('created_at').limit(100), []),
    read(supabase.from('products').select('id, title, seller_id, created_at').eq('needs_review', true).limit(100), []),
    read(supabase.from('service_orders').select('id, title, price_cents, buyer_id, seller_id, updated_at').eq('status', 'disputed').limit(100), []),
  ]);
  return { reports, refunds, products, disputes };
}
export async function resolveReport(id, note) {
  if (isMockMode) return;
  const me = await uid();
  await write(supabase.from('reports').update({ status: 'resolved', resolved_at: new Date().toISOString(), resolved_by: me, resolution_note: note || null }).eq('id', id));
}
export async function reviewProduct(id, approve) {
  if (isMockMode) return;
  await write(supabase.from('products').update(approve ? { needs_review: false } : { needs_review: false, status: 'archived' }).eq('id', id));
}
export async function decideRefund(requestId, approve, note) {
  if (isMockMode) return;
  return invokeFunction('admin-refund', { requestId, approve, note });
}
export async function decideDispute(orderId, action, note) {
  if (isMockMode) return;
  return invokeFunction('admin-refund', { orderId, action, note });
}

// Is migration 028 applied on this database? (cached)
let readyPromise = null;
export function checkV2Ready() {
  if (isMockMode) return Promise.resolve(true);
  if (!readyPromise) {
    readyPromise = supabase.from('product_versions').select('id', { head: true, count: 'exact' }).limit(1)
      .then(({ error }) => !isMissing(error));
  }
  return readyPromise;
}
export async function myProductsLite() {
  const me = await uid();
  if (isMockMode) return [];
  return read(supabase.from('products').select('id, title, price, status').eq('seller_id', me).order('created_at', { ascending: false }), []);
}
