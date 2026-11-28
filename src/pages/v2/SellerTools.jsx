/* Seller tools: promo codes, referral link, funnel (views → cart → sales). */
import { useEffect, useState } from 'react';
import { Tag, Plus, Trash2, Copy, Check, Gift, Filter } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useS from '../../lib/useS';
import LivingCapy from '../../components/capy/LivingCapy';
import Modal from '../../components/v2/Modal';
import { listCoupons, saveCoupon, deleteCoupon, referralEarnings, sellerFunnel, myProductsLite } from '../../api/v2Api';
import { makeShareCard } from '../../components/v2/shareCard';
import './v2pages.css';

const eur = (c, lang) => new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR' }).format(c / 100);

export function DashboardPromo() {
  const s = useS();
  const [rows, setRows] = useState(null);
  const [edit, setEdit] = useState(null);
  const [products, setProducts] = useState([]);
  const load = () => listCoupons().then(setRows);
  useEffect(() => { load(); myProductsLite().then(setProducts); }, []);
  return (
    <div className="dashboard-page">
      <div className="dashboard-page-header">
        <div><h1 className="dashboard-title">{s('promo.title')}</h1><p className="dashboard-subtitle">{s('promo.subtitle')}</p></div>
        <button className="btn btn-primary" onClick={() => setEdit({ code: '', percent_off: 20, product_id: '', max_uses: '', expires_at: '' })}><Plus size={18} /> {s('promo.new')}</button>
      </div>
      {rows === null ? <div className="skeleton" style={{ height: 120, borderRadius: 18 }} />
        : rows.length === 0 ? <div className="v2-card v2-empty"><LivingCapy mood="idle" size={80} /><h3>{s('promo.emptyTitle')}</h3><p>{s('promo.emptyText')}</p></div>
          : (
            <div className="orders-list">
              {rows.map((c) => (
                <div key={c.id} className="order-row promo-row">
                  <div className="order-row-main"><b className="promo-code"><Tag size={15} /> {c.code}</b>
                    <span>{s('promo.line', { p: c.percent_off, used: c.used_count, max: c.max_uses || '∞' })}{c.expires_at ? ` · ${s('promo.until', { d: new Date(c.expires_at).toLocaleDateString(s.lang) })}` : ''}</span></div>
                  <span className={`v2-pill ${c.active ? 's-done' : ''}`}>{c.active ? s('promo.on') : s('promo.off')}</span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button className="btn-icon" onClick={async () => { await saveCoupon({ ...c, active: !c.active }); load(); }} aria-label={c.active ? s('promo.pause') : s('promo.resume')}>{c.active ? '⏸' : '▶'}</button>
                    <button className="btn-icon" onClick={async () => { await deleteCoupon(c.id); load(); }} aria-label={s('common.delete')}><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
      {edit && (
        <Modal title={s('promo.new')} onClose={() => setEdit(null)} footer={<>
          <button className="btn btn-outline" onClick={() => setEdit(null)}>{s('common.cancel')}</button>
          <button className="btn btn-primary" disabled={!/^[A-Za-z0-9_-]{3,24}$/.test(edit.code)} onClick={async () => { await saveCoupon(edit); setEdit(null); load(); }}>{s('common.save')}</button></>}>
          <label className="v2-label">{s('promo.code')} <small>{s('promo.codeHint')}</small>
            <input className="v2-input" value={edit.code} maxLength={24} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })} placeholder="TIKTOK20" style={{ textTransform: 'uppercase', letterSpacing: '.05em' }} /></label>
          <div className="v2-row">
            <label className="v2-label">{s('promo.percent')}<input className="v2-input" type="number" min={5} max={90} value={edit.percent_off} onChange={(e) => setEdit({ ...edit, percent_off: e.target.value })} /></label>
            <label className="v2-label">{s('promo.max')}<input className="v2-input" type="number" min={1} value={edit.max_uses} onChange={(e) => setEdit({ ...edit, max_uses: e.target.value })} placeholder="∞" /></label>
            <label className="v2-label">{s('promo.expires')}<input className="v2-input" type="date" value={edit.expires_at} onChange={(e) => setEdit({ ...edit, expires_at: e.target.value })} /></label>
          </div>
          <label className="v2-label">{s('promo.which')}
            <select className="v2-select" value={edit.product_id} onChange={(e) => setEdit({ ...edit, product_id: e.target.value })}>
              <option value="">{s('promo.all')}</option>
              {products.map((p) => <option key={p.id} value={p.id}>{typeof p.title === 'string' ? p.title : Object.values(p.title || {})[0]}</option>)}
            </select></label>
        </Modal>
      )}
    </div>
  );
}

export function DashboardReferral() {
  const s = useS();
  const { profile } = useAuth();
  const [rows, setRows] = useState([]);
  const [copied, setCopied] = useState(false);
  const [card, setCard] = useState(null);
  useEffect(() => { referralEarnings().then(setRows); }, []);
  const link = `${window.location.origin}/?ref=${profile?.username || ''}`;
  const total = rows.filter((r) => r.status !== 'cancelled').reduce((a, r) => a + r.amount_cents, 0);
  return (
    <div className="dashboard-page">
      <div className="dashboard-page-header"><div><h1 className="dashboard-title"><Gift size={22} style={{ verticalAlign: -3 }} /> {s('ref.title')}</h1><p className="dashboard-subtitle">{s('ref.subtitle')}</p></div></div>
      <div className="v2-card ref-box">
        <code>{link}</code>
        <button className="btn btn-primary btn-sm" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? s('ref.copied') : s('ref.copy')}</button>
        <button className="btn btn-outline btn-sm" onClick={async () => setCard(await makeShareCard({ title: s('ref.cardTitle'), line: link.replace(/^https?:\/\//, ''), user: profile?.username }))}>{s('ref.card')}</button>
      </div>
      <div className="contest-strip" style={{ marginTop: 14 }}>
        <div><span>{s('ref.earned')}</span><b>{eur(total, s.lang)}</b></div>
        <div><span>{s('ref.sales')}</span><b>{rows.length}</b></div>
        <div><span>{s('ref.rule')}</span><b>{s('ref.ruleValue')}</b></div>
      </div>
      <p className="v2-muted" style={{ fontSize: 13 }}>{s('ref.explain')}</p>
      {card && <Modal title={s('ref.card')} onClose={() => setCard(null)}><div className="v2-center"><img src={card} alt="" style={{ width: 200, borderRadius: 14 }} /><a className="btn btn-primary" href={card} download="nothi-parrainage.png">{s('pulse.download')}</a></div></Modal>}
    </div>
  );
}

export function FunnelCard() {
  const s = useS();
  const [rows, setRows] = useState(null);
  useEffect(() => { sellerFunnel(30).then(setRows); }, []);
  if (!rows?.length) return null;
  const tot = rows.reduce((a, r) => ({ v: a.v + Number(r.views), c: a.c + Number(r.cart_adds), p: a.p + Number(r.sales) }), { v: 0, c: 0, p: 0 });
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : '—');
  const title = (t) => (typeof t === 'string' ? t : Object.values(t || {})[0] || '');
  return (
    <div className="v2-card funnel">
      <h3><Filter size={17} /> {s('funnel.title')}</h3>
      <div className="funnel-steps">
        <div><b>{tot.v}</b><span>{s('funnel.views')}</span></div><i>{pct(tot.c, tot.v)}</i>
        <div><b>{tot.c}</b><span>{s('funnel.carts')}</span></div><i>{pct(tot.p, tot.c)}</i>
        <div><b>{tot.p}</b><span>{s('funnel.sales')}</span></div>
      </div>
      <table className="funnel-table"><thead><tr><th>{s('funnel.pack')}</th><th>{s('funnel.views')}</th><th>{s('funnel.carts')}</th><th>{s('funnel.sales')}</th><th>{s('funnel.tip')}</th></tr></thead>
        <tbody>{rows.slice(0, 8).map((r) => {
          const v = Number(r.views), c = Number(r.cart_adds), p = Number(r.sales);
          const tip = v > 50 && c / v < 0.03 ? s('funnel.tipCover') : c > 10 && p / c < 0.2 ? s('funnel.tipPrice') : '—';
          return <tr key={r.product_id}><td>{title(r.title)}</td><td>{v}</td><td>{c}</td><td>{p}</td><td className="funnel-tip">{tip}</td></tr>;
        })}</tbody></table>
    </div>
  );
}
