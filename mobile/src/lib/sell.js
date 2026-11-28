// Seller space in the app: same account and same data as the website.
// Only payments (checkout, Stripe onboarding) open in the browser.
import { supabase, DEMO, callFn } from './supa';
import { products as demoProducts, ME as DEMO_ME } from '../demo/data';

const ago = (h) => new Date(Date.now() - h * 3600000).toISOString();
const rid = () => Math.random().toString(36).slice(2, 10);
async function me() {
  if (DEMO) return DEMO_ME;
  const { data } = await supabase.auth.getSession();
  return data?.session?.user?.id || null;
}
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

/* ── demo store (web preview without a database) ── */
const demo = {
  status: 'ready',
  products: demoProducts.slice(0, 3).map((p, i) => ({ ...p, seller_id: DEMO_ME, status: i === 2 ? 'draft' : 'published', sales_count: [41, 12, 0][i], revenue: [492, 216, 0][i] })),
  services: [{ id: 'svc-me', title: 'Je monte ta vidéo TikTok avec effets', description: 'Envoie tes rushs, je te rends un edit propre en 48h.', category: 'editing', status: 'published', packages: [
    { name: 'Basique', price: 20, delivery_days: 3, revisions: 1 }, { name: 'Standard', price: 45, delivery_days: 2, revisions: 2 }] }],
  coupons: [{ id: 'cp1', code: 'NOEL20', percent_off: 20, used_count: 3, max_uses: 50, expires_at: null, product_id: null, active: true }],
  orders: [
    { id: 'ord-1', title: 'Je monte ta vidéo TikTok avec effets et sous-titres', package_name: 'Standard', price_cents: 4500, status: 'delivered', buyer_id: DEMO_ME, seller_id: 'c1', seller_username: 'lunaedits', buyer_username: 'noah', brief: 'Edit de 30 s pour mon clip, style dynamique.', revisions_allowed: 2, revisions_used: 0, due_at: ago(-30), created_at: ago(60) },
    { id: 'ord-2', title: 'Je monte ta vidéo TikTok avec effets', package_name: 'Basique', price_cents: 2000, status: 'paid', buyer_id: 'c3', seller_id: DEMO_ME, seller_username: 'noah', buyer_username: 'sonoralab', brief: 'Une vidéo de 20 s pour présenter mes sons.', revisions_allowed: 1, revisions_used: 0, due_at: ago(-60), created_at: ago(5) },
  ],
  events: [
    { id: 'e1', order_id: 'ord-1', actor_id: DEMO_ME, kind: 'created', body: 'Edit de 30 s pour mon clip, style dynamique.', created_at: ago(60) },
    { id: 'e2', order_id: 'ord-1', actor_id: 'c1', kind: 'message', body: 'Reçu ! Je commence ce soir.', created_at: ago(58) },
    { id: 'e3', order_id: 'ord-1', actor_id: 'c1', kind: 'delivery', body: 'Voilà ton edit, dis-moi si tu veux changer quelque chose.', attachment_url: 'https://example.com/edit.mp4', attachment_name: 'edit.mp4', created_at: ago(3) },
    { id: 'e4', order_id: 'ord-2', actor_id: 'c3', kind: 'created', body: 'Une vidéo de 20 s pour présenter mes sons.', created_at: ago(5) },
  ],
  shop: { name: 'Noah Edits', bio: 'Presets et transitions pour CapCut et After Effects.', links: [{ platform: 'tiktok', url: 'https://tiktok.com/@noah' }] },
  payout: { method: 'stripe', paypal_email: '', stripe_ready: false },
};

/* ── shop status (name, country, birth date) ── */
export async function sellerStatus() {
  if (DEMO) return demo.status;
  const { data, error } = await supabase.rpc('seller_status');
  if (error) return /does not exist|schema cache/i.test(error.message) ? 'ready' : 'none';
  return data;
}
export async function openShop({ legalName, country, birthdate, guardianName, guardianEmail }) {
  if (DEMO) { demo.status = 'ready'; return { minor: false }; }
  const { data, error } = await supabase.rpc('open_shop', {
    p_legal_name: legalName, p_country: country, p_birthdate: birthdate,
    p_guardian_name: guardianName || null, p_guardian_email: guardianEmail || null,
  });
  if (error) throw new Error(/too_young/.test(error.message) ? 'too_young' : /guardian_required/.test(error.message) ? 'guardian_required' : error.message);
  return data;
}

/* ── money ── */
export async function earnings() {
  if (DEMO) return { netCents: 70800, pendingCents: 18400, transferredCents: 52400, paidSales: 53 };
  const id = await me();
  const rows = ok(await supabase.from('purchases').select('price_paid, seller_amount_cents, stripe_transfer_id').eq('seller_id', id).eq('status', 'completed').gt('price_paid', 0)) || [];
  return rows.reduce((a, r) => {
    const net = Math.max(0, Number(r.seller_amount_cents || 0));
    const tid = String(r.stripe_transfer_id || '');
    a.netCents += net; a.paidSales += 1;
    if (tid.startsWith('tr_') || tid.startsWith('pp_')) a.transferredCents += net; else a.pendingCents += net;
    return a;
  }, { netCents: 0, pendingCents: 0, transferredCents: 0, paidSales: 0 });
}
export async function funnel(days = 30) {
  if (DEMO) {
    return [
      { product_id: 'p1', title: 'Glitch Shake Transitions', views: 1240, cart_adds: 96, sales: 41 },
      { product_id: 'p5', title: 'Velvet Film LUTs', views: 860, cart_adds: 51, sales: 12 },
    ];
  }
  const { data, error } = await supabase.rpc('seller_funnel', { p_days: days });
  return error ? [] : (data || []);
}
export async function payoutSettings() {
  if (DEMO) return { ...demo.payout };
  const id = await me();
  const p = ok(await supabase.from('profiles').select('payout_method, paypal_email, stripe_account_id').eq('id', id).maybeSingle()) || {};
  let ready = false;
  if (p.stripe_account_id) { try { const s = await callFn('get-stripe-account-status'); ready = !!(s?.charges_enabled || s?.payouts_enabled || s?.details_submitted); } catch { /* unknown */ } }
  return { method: p.payout_method || 'stripe', paypal_email: p.paypal_email || '', stripe_ready: ready, stripe_account: !!p.stripe_account_id };
}
export async function savePayout({ method, email }) {
  if (DEMO) { if (method) demo.payout.method = method; if (email !== undefined) demo.payout.paypal_email = email; return; }
  const patch = {};
  if (method) patch.payout_method = method;
  if (email !== undefined) {
    const clean = String(email || '').trim().toLowerCase();
    if (clean && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) throw new Error('bad_email');
    patch.paypal_email = clean || null;
  }
  ok(await supabase.from('profiles').update(patch).eq('id', await me()));
}
export async function requestPayout(method) {
  if (DEMO) return { demo: true };
  return callFn(method === 'paypal' ? 'paypal-payout' : 'settle-pending-payouts');
}
/** Stripe's own pages (bank details, identity) open in the browser, like a payment. */
export async function stripeLink(connected) {
  return callFn(connected ? 'create-stripe-login-link' : 'create-stripe-connect-account');
}

/* ── my assets ── */
export async function myProducts() {
  if (DEMO) return demo.products.map((p) => ({ ...p }));
  const id = await me();
  return ok(await supabase.from('products').select('*').eq('seller_id', id).neq('status', 'archived').order('created_at', { ascending: false })) || [];
}
export async function getMyProduct(pid) {
  if (DEMO) return demo.products.find((p) => p.id === pid) || null;
  return ok(await supabase.from('products').select('*').eq('id', pid).maybeSingle());
}
async function putFile(uploadUrl, file, type, onProgress) {
  await new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('PUT', uploadUrl, true);
    x.setRequestHeader('Content-Type', type);
    x.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100)); };
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error(`HTTP ${x.status}`)));
    x.onerror = () => reject(new Error('network'));
    x.send(file);
  });
}
/** A cover picture or preview video → public URL */
export async function uploadMedia(file, onProgress) {
  if (DEMO) { onProgress?.(100); return URL.createObjectURL(file); }
  const video = (file.type || '').startsWith('video/');
  const type = video ? (['video/mp4', 'video/webm'].includes(file.type) ? file.type : 'video/mp4') : (['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ? file.type : 'image/jpeg');
  const { uploadUrl, publicUrl } = await callFn('generate-upload-url', { folder: video ? 'product-videos' : 'product-images', filename: file.name || 'upload', contentType: type, fileSize: file.size });
  await putFile(uploadUrl, file, type, onProgress);
  return publicUrl;
}
const facts = (f) => ({ file_size: f.size >= 1e9 ? `${(f.size / 1e9).toFixed(1)} GB` : f.size >= 1e6 ? `${Math.round(f.size / 1e6)} MB` : `${Math.max(1, Math.round(f.size / 1e3))} KB`, format: (f.name.split('.').pop() || '').toUpperCase() });
async function uploadProductFile(productId, file, onProgress) {
  const type = file.type || 'application/octet-stream';
  const { uploadUrl, filePath } = await callFn('generate-product-file-upload-url', { productId, filename: file.name, contentType: type, fileSize: file.size });
  await putFile(uploadUrl, file, type, onProgress);
  return { file_path: filePath, ...facts(file) };
}
/** Create or update an asset. New ones become live once their file is uploaded. */
export async function saveProduct({ id, fields, file, onProgress }) {
  if (DEMO) {
    if (id) { demo.products = demo.products.map((p) => (p.id === id ? { ...p, ...fields } : p)); return id; }
    const nid = `p-${rid()}`;
    demo.products.unshift({ ...fields, id: nid, seller_id: DEMO_ME, status: 'published', sales_count: 0, revenue: 0, created_at: new Date().toISOString() });
    return nid;
  }
  if (id) {
    const patch = { ...fields };
    if (file) Object.assign(patch, await uploadProductFile(id, file, onProgress));
    ok(await supabase.from('products').update(patch).eq('id', id).select('id').single());
    if (file) callFn('generate-product-file-upload-url', { action: 'finalize', productId: id }).catch(() => {});
    return id;
  }
  const uid = await me();
  const { data, error } = await supabase.from('products').insert([{ ...fields, seller_id: uid, status: 'draft' }]).select('id').single();
  if (error) throw new Error(/PRODUCT_LIMIT_REACHED/.test(error.message) ? 'limit' : error.message);
  const up = await uploadProductFile(data.id, file, onProgress);
  ok(await supabase.from('products').update({ ...up, status: 'published' }).eq('id', data.id).select('id').single());
  return data.id;
}
export async function setProductStatus(id, status) {
  if (DEMO) { demo.products = demo.products.map((p) => (p.id === id ? { ...p, status } : p)); return; }
  ok(await supabase.from('products').update({ status }).eq('id', id).select('id').single());
}

/* ── services ── */
export const SERVICE_CATEGORIES = ['editing', 'motion', 'color', 'sound', 'thumbnail', 'captions', 'vfx', 'other'];
export async function myServices() {
  if (DEMO) return demo.services.map((s) => ({ ...s }));
  const id = await me();
  const rows = ok(await supabase.from('services').select('*, service_packages(*)').eq('seller_id', id).order('created_at', { ascending: false })) || [];
  return rows.map((r) => ({ ...r, packages: (r.service_packages || []).sort((a, b) => a.tier - b.tier) }));
}
export async function saveService(s, packages) {
  if (DEMO) {
    const row = { ...s, id: s.id || `svc-${rid()}`, packages };
    demo.services = [row, ...demo.services.filter((x) => x.id !== row.id)];
    return row;
  }
  const payload = { seller_id: await me(), title: s.title, description: s.description, category: s.category, software: s.software || [], media: s.media || [], status: s.status || 'draft' };
  const row = s.id ? ok(await supabase.from('services').update(payload).eq('id', s.id).select().single()) : ok(await supabase.from('services').insert(payload).select().single());
  ok(await supabase.from('service_packages').delete().eq('service_id', row.id));
  if (packages.length) {
    ok(await supabase.from('service_packages').insert(packages.map((p, i) => ({
      service_id: row.id, tier: i + 1, name: p.name, description: p.description || '', price: Number(p.price), delivery_days: Number(p.delivery_days), revisions: Number(p.revisions ?? 1),
    }))));
  }
  return row;
}
export async function deleteService(id) {
  if (DEMO) { demo.services = demo.services.filter((x) => x.id !== id); return; }
  ok(await supabase.from('services').delete().eq('id', id));
}
export async function getService(id) {
  if (DEMO) {
    const own = demo.services.find((s) => s.id === id);
    if (own) return { ...own, seller_username: 'noah', packages: own.packages.map((p, i) => ({ ...p, id: `${id}-${i}` })) };
    return {
      id, title: 'Je monte ta vidéo TikTok avec effets et sous-titres', seller_id: 'c1', seller_username: 'lunaedits', rating: 4.9, reviews_count: 38, category: 'editing',
      description: 'Envoie-moi tes rushs et ce que tu veux. Je te rends un edit rythmé, avec sous-titres et effets, prêt à poster.',
      packages: [{ id: 'pk1', name: 'Basique', price: 25, delivery_days: 3, revisions: 1, description: '15 s, 1 musique' }, { id: 'pk2', name: 'Standard', price: 45, delivery_days: 2, revisions: 2, description: '30 s, effets + sous-titres' }, { id: 'pk3', name: 'Pro', price: 80, delivery_days: 2, revisions: 3, description: '60 s, tout compris' }],
    };
  }
  const svc = ok(await supabase.from('public_services').select('*').eq('id', id).maybeSingle()) || ok(await supabase.from('services').select('*').eq('id', id).maybeSingle());
  if (!svc) return null;
  const packages = ok(await supabase.from('service_packages').select('*').eq('service_id', id).order('tier')) || [];
  return { ...svc, packages };
}
/** Paying for a service opens Stripe in the browser; the order shows up in the app after. */
export async function orderService(packageId, brief) {
  if (DEMO) return { url: null, demo: true };
  return callFn('create-service-checkout', { packageId, brief });
}

/* ── orders (a conversation) ── */
export async function listOrders() {
  const uid = await me();
  let rows;
  if (DEMO) rows = demo.orders.map((o) => ({ ...o }));
  else {
    rows = ok(await supabase.from('service_orders').select('*').neq('status', 'awaiting_payment').order('created_at', { ascending: false })) || [];
    const ids = [...new Set(rows.flatMap((r) => [r.buyer_id, r.seller_id]).filter(Boolean))];
    if (ids.length) {
      const people = ok(await supabase.from('profiles').select('id, username').in('id', ids)) || [];
      const by = Object.fromEntries(people.map((p) => [p.id, p.username]));
      rows = rows.map((r) => ({ ...r, buyer_username: by[r.buyer_id], seller_username: by[r.seller_id] }));
    }
  }
  return rows.map((o) => ({ ...o, role: o.buyer_id === uid ? 'buying' : 'selling' }));
}
export async function getOrder(id) {
  const uid = await me();
  if (DEMO) {
    const order = demo.orders.find((o) => o.id === id);
    return { me: uid, order: order && { ...order }, events: demo.events.filter((e) => e.order_id === id) };
  }
  const order = ok(await supabase.from('service_orders').select('*').eq('id', id).maybeSingle());
  const events = ok(await supabase.from('service_order_events').select('*').eq('order_id', id).order('created_at')) || [];
  if (order) {
    const people = ok(await supabase.from('profiles').select('id, username').in('id', [order.buyer_id, order.seller_id].filter(Boolean))) || [];
    const by = Object.fromEntries(people.map((p) => [p.id, p.username]));
    order.buyer_username = by[order.buyer_id]; order.seller_username = by[order.seller_id];
  }
  return { me: uid, order, events };
}
export async function orderAction(id, action, body = null, url = null, name = null) {
  if (DEMO) {
    const o = demo.orders.find((x) => x.id === id);
    const kind = { message: 'message', start: 'started', deliver: 'delivery', revision: 'revision', accept: 'accepted', dispute: 'dispute' }[action];
    if (action === 'start') o.status = 'in_progress';
    if (action === 'deliver') o.status = 'delivered';
    if (action === 'revision') { if (o.revisions_used >= o.revisions_allowed) throw new Error('no_revisions_left'); o.status = 'revision_requested'; o.revisions_used += 1; }
    if (action === 'accept') o.status = 'completed';
    if (action === 'dispute') o.status = 'disputed';
    demo.events.push({ id: rid(), order_id: id, actor_id: DEMO_ME, kind, body, attachment_url: url, attachment_name: name, created_at: new Date().toISOString() });
    return o.status;
  }
  const { data, error } = await supabase.rpc('service_order_action', { p_order: id, p_action: action, p_body: body, p_url: url, p_name: name });
  if (error) throw new Error(error.message.replace(/^.*?:\s*/, ''));
  return data;
}
export function subscribeOrder(orderId, onEvent) {
  if (DEMO) return () => {};
  const ch = supabase.channel(`app-order-${orderId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'service_order_events', filter: `order_id=eq.${orderId}` }, (p) => onEvent(p.new))
    .subscribe();
  return () => { supabase.removeChannel(ch); };
}

/* ── promo codes ── */
export async function listCoupons() {
  if (DEMO) return demo.coupons.map((c) => ({ ...c }));
  return ok(await supabase.from('coupons').select('*').eq('seller_id', await me()).order('created_at', { ascending: false })) || [];
}
export async function saveCoupon(c) {
  if (DEMO) { const row = { used_count: 0, active: true, ...c, id: c.id || rid(), code: c.code.toUpperCase() }; demo.coupons = [row, ...demo.coupons.filter((x) => x.id !== row.id)]; return row; }
  const payload = { seller_id: await me(), code: c.code.toUpperCase(), percent_off: Number(c.percent_off), product_id: c.product_id || null, max_uses: c.max_uses ? Number(c.max_uses) : null, expires_at: c.expires_at || null, active: c.active !== false };
  return c.id ? ok(await supabase.from('coupons').update(payload).eq('id', c.id).select().single()) : ok(await supabase.from('coupons').insert(payload).select().single());
}
export async function deleteCoupon(id) {
  if (DEMO) { demo.coupons = demo.coupons.filter((x) => x.id !== id); return; }
  ok(await supabase.from('coupons').delete().eq('id', id));
}

/* ── my shop page ── */
export async function getShop() {
  if (DEMO) return { ...demo.shop };
  const p = ok(await supabase.from('profiles').select('username, bio, avatar_url, shop_settings').eq('id', await me()).maybeSingle()) || {};
  const s = p.shop_settings || {};
  return { name: s.name || p.username || '', bio: s.bio ?? p.bio ?? '', links: Array.isArray(s.links) ? s.links : [], avatar_url: s.profile_image_url || p.avatar_url || null, raw: s };
}
export async function saveShop({ name, bio, links, avatar_url, raw }) {
  if (DEMO) { demo.shop = { ...demo.shop, name, bio, links, avatar_url }; return; }
  const shop_settings = { ...(raw || {}), name, bio, links, ...(avatar_url ? { profile_image_url: avatar_url } : {}) };
  ok(await supabase.from('profiles').update({ shop_settings, bio, ...(avatar_url ? { avatar_url } : {}) }).eq('id', await me()));
}
