// One line of text + a link for each kind of in-app notification.
import { sText } from '../../lib/useS';

const titleOf = (t) => (typeof t === 'string' ? t : (t?.en || t?.fr || Object.values(t || {})[0] || ''));
const money = (cents, lang) => new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR' }).format((cents || 0) / 100);

export function notifText(n, lang) {
  const d = n.data || {};
  const v = { title: titleOf(d.title), creator: d.creator, version: d.version, price: d.price, sale: d.sale_price,
    amount: money(d.amount_cents, lang), status: d.status ? sText(lang, `ideas.st.${d.status}`) : '' };
  const key = n.kind.startsWith('order_') ? `notif.k.${n.kind}` : `notif.k.${n.kind}`;
  let text = sText(lang, key, v);
  if (text === key) text = sText(lang, 'notif.k.generic', v);
  const link = {
    sale: '/dashboard', free_claim: '/dashboard', new_product: `/product/${d.product_id}`, price_drop: `/product/${d.product_id}`,
    new_version: '/dashboard/purchases', idea_status: `/ideas/${d.idea_id}`, idea_10_votes: `/ideas/${d.idea_id}`, shop_ready: '/dashboard/upload',
  }[n.kind] || (d.order_id ? `/dashboard/orders/${d.order_id}` : '/notifications');
  return { text, link };
}
