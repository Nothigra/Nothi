// Nothi v2 in the app: same account as the website, same data.
import { supabase, DEMO, callFn } from './supa';
import { isNative } from './native';

const ago = (h) => new Date(Date.now() - h * 3600000).toISOString();

export const NOTIF_KEYS = ['sales', 'messages', 'orders', 'follows', 'price_drops', 'updates', 'ideas', 'sounds', 'live_sound', 'email_receipts', 'email_weekly'];
export const NOTIF_DEFAULTS = Object.fromEntries(NOTIF_KEYS.map((k) => [k, true]));

export async function loadNotifPrefs(me) {
  if (DEMO || !me) return { prefs: NOTIF_DEFAULTS, setAt: null };
  const { data } = await supabase.from('profiles').select('notif_prefs, notif_prefs_set_at').eq('id', me).maybeSingle();
  return { prefs: { ...NOTIF_DEFAULTS, ...(data?.notif_prefs || {}) }, setAt: data?.notif_prefs_set_at ?? null };
}
export async function saveNotifPrefs(prefs, lang) {
  if (DEMO) return;
  await supabase.rpc('save_notif_prefs', { p_prefs: prefs });
  const { data } = await supabase.auth.getSession();
  if (data?.session && lang) await supabase.from('profiles').update({ locale: lang }).eq('id', data.session.user.id);
}

/* Phone notifications. Only switched on in builds where Firebase is set up
   (VITE_PUSH=1 and google-services.json in android/app). */
export async function enablePush() {
  if (!isNative || import.meta.env.VITE_PUSH !== '1') return false;
  const { PushNotifications } = await import('@capacitor/push-notifications');
  const perm = await PushNotifications.requestPermissions();
  if (perm.receive !== 'granted') return false;
  await PushNotifications.createChannel?.({ id: 'default', name: 'Nothi', importance: 4, sound: 'default' }).catch(() => {});
  await PushNotifications.createChannel?.({ id: 'silent', name: 'Nothi (silent)', importance: 3, sound: null }).catch(() => {});
  PushNotifications.addListener('registration', ({ value }) => {
    supabase.rpc('register_device_token', { p_token: value, p_platform: /iphone|ipad/i.test(navigator.userAgent) ? 'ios' : 'android' });
  });
  PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
    const path = notification?.data?.path;
    if (path) window.dispatchEvent(new CustomEvent('nothi:open', { detail: path }));
  });
  await PushNotifications.register();
  return true;
}

/* Seller: since last visit, today, recent sales */
export async function sellerPulse(me) {
  if (DEMO) {
    return {
      away: { since: ago(9), sales: 3, earned_cents: 2565, countries: ['US', 'IN', 'FR'], top_product: 'Smooth Transitions V2' },
      today: { count: 4, cents: 3420 },
      recent: [
        { id: 's1', title: 'Smooth Transitions V2', cents: 855, country: 'US', at: ago(0.4) },
        { id: 's2', title: 'Cinematic LUTs', cents: 1710, country: 'IN', at: ago(3) },
        { id: 's3', title: 'Glitch SFX', cents: 427, country: 'FR', at: ago(7) },
      ],
    };
  }
  const [{ data: away }, todayRes, recentRes] = await Promise.all([
    supabase.rpc('seller_since_last_visit'),
    supabase.from('purchases').select('seller_amount_cents').eq('seller_id', me).eq('status', 'completed').eq('is_free', false)
      .gte('purchased_at', new Date(new Date().setHours(0, 0, 0, 0)).toISOString()),
    supabase.from('purchases').select('id, seller_amount_cents, buyer_country, purchased_at, product:products(title)').eq('seller_id', me)
      .eq('status', 'completed').eq('is_free', false).order('purchased_at', { ascending: false }).limit(15),
  ]);
  setTimeout(() => supabase.rpc('mark_dashboard_seen'), 4000);
  return {
    away: away && away.sales > 0 ? away : null,
    today: { count: todayRes.data?.length || 0, cents: (todayRes.data || []).reduce((a, r) => a + (r.seller_amount_cents || 0), 0) },
    recent: (recentRes.data || []).map((r) => ({ id: r.id, title: r.product?.title, cents: r.seller_amount_cents, country: r.buyer_country, at: r.purchased_at })),
  };
}
export function onNewSale(me, cb) {
  if (DEMO || !me) return () => {};
  const ch = supabase.channel(`app-sales-${me}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${me}` }, (p) => {
      if (p.new.kind === 'sale') cb(p.new.data || {});
    }).subscribe();
  return () => supabase.removeChannel(ch);
}

/* Ideas */
const DEMO_IDEAS = [
  { id: 'i1', title: 'Panneau Nothi dans After Effects et Premiere', status: 'in_progress', category: 'buyer', vote_count: 41, comment_count: 9, created_at: ago(120) },
  { id: 'i2', title: 'Écouter les packs de sons avant d\'acheter', status: 'planned', category: 'buyer', vote_count: 48, comment_count: 6, created_at: ago(70) },
  { id: 'i3', title: 'Concours de montage chaque mois', status: 'proposed', category: 'other', vote_count: 17, comment_count: 5, created_at: ago(12) },
  { id: 'i4', title: 'Rayon « utilisable sur téléphone »', status: 'done', category: 'app', vote_count: 9, comment_count: 1, created_at: ago(6) },
];
let demoVotes = new Set(['i1']);
export async function listIdeas() {
  if (DEMO) return DEMO_IDEAS.map((i) => ({ ...i }));
  const { data } = await supabase.from('ideas_ranked').select('*').neq('status', 'duplicate').order('trending_score', { ascending: false }).limit(100);
  return data || [];
}
export async function myVotes(me) {
  if (DEMO) return new Set(demoVotes);
  const { data } = await supabase.from('idea_votes').select('idea_id').eq('user_id', me);
  return new Set((data || []).map((r) => r.idea_id));
}
export async function vote(me, id, on) {
  if (DEMO) { if (on) demoVotes.add(id); else demoVotes.delete(id); return; }
  const r = on ? await supabase.from('idea_votes').insert({ idea_id: id, user_id: me }) : await supabase.from('idea_votes').delete().eq('idea_id', id).eq('user_id', me);
  if (r.error) throw r.error;
}
export async function postIdea(me, title, category) {
  if (DEMO) { DEMO_IDEAS.unshift({ id: `i${Date.now()}`, title, category, status: 'proposed', vote_count: 1, comment_count: 0, created_at: new Date().toISOString() }); return; }
  const { data, error } = await supabase.from('ideas').insert({ author_id: me, title, category }).select('id').single();
  if (error) throw error;
  await supabase.from('idea_votes').insert({ idea_id: data.id, user_id: me });
}

/* Services & orders (the conversation of an order opens on the website, same account) */
export async function listServices() {
  if (DEMO) {
    return [
      { id: 'svc-1', title: 'Je monte ta vidéo TikTok avec effets et sous-titres', seller_username: 'lunaedits', from_price: 25, rating: 4.9, reviews_count: 38 },
      { id: 'svc-2', title: 'Étalonnage cinéma de ton clip', seller_username: 'grainhouse', from_price: 40, rating: 5, reviews_count: 14 },
      { id: 'svc-3', title: 'Sound design pour tes edits', seller_username: 'sonoralab', from_price: 15, rating: 4.8, reviews_count: 9 },
    ];
  }
  const { data } = await supabase.from('public_services').select('*').order('orders_count', { ascending: false }).limit(20);
  return data || [];
}
export async function listOrders() {
  if (DEMO) return [{ id: 'ord-1', title: 'Je monte ta vidéo TikTok avec effets et sous-titres', package_name: 'Standard', price_cents: 4500, status: 'delivered', role: 'buying' }];
  const { data: s } = await supabase.auth.getSession();
  const me = s?.session?.user?.id;
  const { data } = await supabase.from('service_orders').select('id, title, package_name, price_cents, status, buyer_id, seller_id').neq('status', 'awaiting_payment').order('created_at', { ascending: false });
  return (data || []).map((o) => ({ ...o, role: o.buyer_id === me ? 'buying' : 'selling' }));
}

/* Withdrawal right */
const EU = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB'.split(' ');
export function phoneCountry() {
  try { return new Intl.Locale(navigator.language || 'fr-FR').maximize().region || null; } catch { return null; }
}
export const withdrawalDays = (cc) => (EU.includes(String(cc || '').toUpperCase()) ? 14 : 7);
export async function checkout(productIds, waiveWithdrawal) {
  return callFn('create-checkout-session', { productIds, waiveWithdrawal, country: phoneCountry() });
}
export async function waiveAndDownload(purchaseId, productId) {
  if (!DEMO) await supabase.rpc('waive_withdrawal', { p_purchase_id: purchaseId });
  return callFn('generate-download-url', { productId });
}
