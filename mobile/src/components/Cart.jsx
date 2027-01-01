import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Loader2, ShoppingBag, X } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { fetchPurchases, money, priceOf, useQuery } from '../lib/data';
import { checkout, phoneCountry, withdrawalDays } from '../lib/v2';
import { openUrl, tap } from '../lib/native';
import { NiCart } from '../../../src/components/icons/NothiIcons';
import { Empty, Price, Row, Sheet } from './ui';

/** The withdrawal choice, the same words everywhere money is paid. */
export function Waive({ value, onChange }) {
  const { t } = useT();
  return (
    <label className={`waive ${value ? 'on' : ''}`}>
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      <span><b>{t('w.box')}</b><small>{value ? t('w.on') : t('w.off', { d: withdrawalDays(phoneCountry()) })}</small></span>
    </label>
  );
}

export function CartButton() {
  const { cart, setCartOpen } = useApp();
  const { t } = useT();
  return (
    <button type="button" className="icon-btn cart-btn" aria-label={`${t('cart.title')} (${cart.length})`} onClick={() => { tap(); setCartOpen(true); }}>
      <NiCart size={21} />{cart.length > 0 && <i className="badge" key={cart.length}>{cart.length}</i>}
    </button>
  );
}

export function CartSheet() {
  const nav = useNavigate();
  const { t, lang } = useT();
  const { user, cart, saveCart, toggleCart, cartOpen, setCartOpen, say } = useApp();
  const [waive, setWaive] = useState(true);
  const [busy, setBusy] = useState(false);
  const me = user?.id;
  const buys = useQuery(`purchases:${me}`, () => fetchPurchases(me), { enabled: !!me });
  // what is already bought leaves the cart, so nothing can be paid twice
  useEffect(() => { if (cartOpen && me) buys.reload(); }, [cartOpen, me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const left = cart.filter((p) => !(buys.data || []).some((b) => b.product_id === p.id));
    if (left.length < cart.length) saveCart(left);
  }, [buys.data, cart, saveCart]);
  const close = () => setCartOpen(false);
  const go = (path) => { close(); nav(path); };
  const pay = async () => {
    if (!user) { say(t('common.loginFirst')); go('/auth'); return; }
    tap('Medium'); setBusy(true);
    try { say(t('p.paying')); const { url } = await checkout(cart.map((p) => p.id), waive); close(); await openUrl(url); setTimeout(() => say(t('p.payBack')), 1500); }
    catch (e) { say(e.message === 'demo' ? t('common.demo') : t('p.err')); } finally { setBusy(false); }
  };
  return (
    <Sheet open={cartOpen} onClose={close} title={cart.length ? `${t('cart.title')} (${cart.length})` : t('cart.title')}
      footer={cart.length > 0 && (
        <button type="button" className="btn primary block" disabled={busy} onClick={pay}>
          {busy && <Loader2 size={18} className="spin" />}{t('cart.pay')} {money(cart.reduce((n, p) => n + priceOf(p), 0), lang)}
        </button>
      )}>
      {cart.length ? (
        <>
          <div className="cart-rows">
            {cart.map((p) => (
              <Row key={p.id} p={p} onClick={() => go(`/p/${p.id}`)}
                right={<><Price p={p} /><button type="button" className="icon-btn xs" aria-label={t('cart.remove')} onClick={(e) => { e.stopPropagation(); tap(); toggleCart(p); }}><X size={16} /></button></>} />
            ))}
          </div>
          <Waive value={waive} onChange={setWaive} />
        </>
      ) : <Empty icon={<ShoppingBag size={32} />} title={t('cart.empty')} sub={t('cart.emptySub')} action={t('tab.feed')} onAction={() => go('/feed')} />}
    </Sheet>
  );
}
