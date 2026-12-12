/* Services, Fiverr style: editors sell their work (a montage, a color grade…).
   The buyer pays upfront, Nothi keeps the money, the seller is paid when the
   buyer validates the delivery (or 3 days after delivery). 5 % commission. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Star, Clock, RefreshCw, ShieldCheck, Check, Send, Paperclip, Package, Plus, Trash2, ArrowLeft, AlertTriangle, Briefcase, Pencil } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Pick from '../../components/v2/Pick';
import { SOFTWARE_LIST } from '../../lib/seed';
import useS from '../../lib/useS';
import LivingCapy from '../../components/capy/LivingCapy';
import Modal from '../../components/v2/Modal';
import { capySay } from '../../components/capy/CapyToastHost';
import {
  listServices, getService, orderService, listOrders, getOrder, orderAction, subscribeOrder,
  myServices, saveService, deleteService, getSellerStatus, SERVICE_CATEGORIES, v2Ready,
} from '../../api/v2Api';
import './v2pages.css';
import BackBar from '../../components/nav/BackBar';
import tx from '../../lib/tx';

const eur = (v, lang) => new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR', maximumFractionDigits: Number(v) % 1 ? 2 : 0 }).format(Number(v));
const cover = (svc) => svc.media?.[0]?.url || svc.media?.[0] || null;
function Cover({ src, size = 56, who }) {
  const [bad, setBad] = useState(false);
  if ((!src || bad) && who) return <span className="svc-who">{who.charAt(0).toUpperCase()}</span>;
  if (!src || bad) return <LivingCapy mood="idle" size={size} />;
  return <img src={src} alt="" loading="lazy" onError={() => setBad(true)} />;
}

/* ── A service card (marketplace, creator profile) ─────────────────── */
export function ServiceCard({ svc }) {
  const s = useS();
  return (
    <Link to={`/services/${svc.id}`} className="svc-card">
      <div className="svc-cover"><Cover src={cover(svc)} who={svc.seller_username} /></div>
      <div className="svc-body">
        <div className="svc-seller">@{svc.seller_username}{svc.seller_level ? <span>Lv {svc.seller_level}</span> : null}</div>
        <h3>{svc.title}</h3>
        <div className="svc-foot">
          <span className="svc-rating">{svc.reviews_count > 0 ? <><Star size={13} fill="currentColor" /> {Number(svc.rating).toFixed(1)} <small>({svc.reviews_count})</small></> : <small>{s('svc.new')}</small>}</span>
          <span className="svc-price"><small>{s('svc.from')}</small> {eur(svc.from_price ?? 0, s.lang)}</span>
        </div>
      </div>
    </Link>
  );
}

/* ── Browse (inside the marketplace "Services" tab, and /services) ──── */
export function ServicesBrowse({ query = '' }) {
  const s = useS();
  const [category, setCategory] = useState('all');
  const [rows, setRows] = useState(null);
  useEffect(() => { listServices({ category, q: query }).then(setRows); }, [category, query]);
  return (
    <div className="svc-browse">
      <div className="svc-explain">
        <ShieldCheck size={18} />
        <span>{s('svc.protected')}</span>
        <Link to="/dashboard/services" className="svc-explain-cta">{s('svc.offerYours')}</Link>
      </div>
      <div className="v2-chips" style={{ margin: '14px 0 18px' }}>
        <button className={`v2-chip ${category === 'all' ? 'on' : ''}`} onClick={() => setCategory('all')}>{s('svc.cat.all')}</button>
        {SERVICE_CATEGORIES.map((c) => <button key={c} className={`v2-chip ${category === c ? 'on' : ''}`} onClick={() => setCategory(c)}>{s(`svc.cat.${c}`)}</button>)}
      </div>
      {rows === null ? <div className="svc-grid">{[1, 2, 3, 4].map((i) => <div key={i} className="svc-card skeleton" style={{ height: 280 }} />)}</div>
        : rows.length === 0 ? (
          <div className="v2-empty v2-fade"><LivingCapy mood="sleep" size={80} />
            <h3>{v2Ready.value ? s('svc.emptyTitle') : s('svc.soonTitle')}</h3>
            <p>{v2Ready.value ? s('svc.emptyText') : s('svc.soonText')}</p>
            <Link to="/dashboard/services" className="btn btn-outline btn-sm">{s('svc.offerYours')}</Link></div>
        )
          : <div className="svc-grid">{rows.map((svc) => <ServiceCard key={svc.id} svc={svc} />)}</div>}
    </div>
  );
}

export function ServicesIndexPage() {
  const s = useS();
  return (
    <div className="v2page container">
      <header className="v2page-head"><div>
        <span className="v2page-kicker"><Briefcase size={14} /> {s('svc.kicker')}</span>
        <h1>{s('svc.title')}</h1><p>{s('svc.subtitle')}</p>
      </div></header>
      <ServicesBrowse />
    </div>
  );
}

/* ── One service ───────────────────────────────────────────────────── */
export function ServicePage() {
  const s = useS();
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, profile } = useAuth();
  const [svc, setSvc] = useState(undefined);
  const [tier, setTier] = useState(0);
  const [briefOpen, setBriefOpen] = useState(false);
  useEffect(() => { getService(id).then((x) => { setSvc(x); setTier(Math.min(1, (x?.packages?.length || 1) - 1)); }); }, [id]);
  if (svc === undefined) return <div className="v2page container"><div className="skeleton" style={{ height: 380, borderRadius: 24 }} /></div>;
  if (!svc) return <div className="v2page container v2-empty"><LivingCapy mood="sleep" size={80} /><h3>{s('svc.notFound')}</h3></div>;
  const pkg = svc.packages?.[tier];
  const mine = profile?.id && svc.seller_id === profile.id;
  return (
    <div className="v2page container">
      <BackBar fallback="/marketplace?tab=services" crumbs={[{ label: tx('Services'), to: '/marketplace?tab=services' }, { label: svc.title }]} />
      <div className="svc-page">
        <div>
          <h1 className="svc-title">{svc.title}</h1>
          <Link to={`/creator/${svc.seller_username}`} className="svc-seller-line">
            <span className="svc-avatar">{(svc.seller_username || '?')[0].toUpperCase()}</span>
            <b>@{svc.seller_username}</b>
            {svc.reviews_count > 0 && <span><Star size={13} fill="currentColor" /> {Number(svc.rating).toFixed(1)} ({svc.reviews_count})</span>}
            <span>· {s('svc.ordersDone', { n: svc.orders_count || 0 })}</span>
          </Link>
          <div className="svc-hero"><Cover src={cover(svc)} size={90} /></div>
          <h2 className="svc-h2">{s('svc.about')}</h2>
          <p className="svc-desc">{svc.description}</p>
          {svc.software?.length > 0 && <div className="v2-chips">{svc.software.map((x) => <span key={x} className="v2-pill">{x}</span>)}</div>}
          <h2 className="svc-h2">{s('svc.howItWorks')}</h2>
          <ol className="svc-steps">
            {['1', '2', '3', '4'].map((k) => <li key={k}><b>{s(`svc.how.${k}t`)}</b><span>{s(`svc.how.${k}`)}</span></li>)}
          </ol>
        </div>
        <aside className="svc-buy">
          {svc.packages?.length > 1 && (
            <div className="svc-tiers" role="tablist">
              {svc.packages.map((p, i) => <button key={p.id} role="tab" aria-selected={tier === i} className={tier === i ? 'on' : ''} onClick={() => setTier(i)}>{p.name}</button>)}
            </div>
          )}
          {pkg && (
            <div className="svc-pkg">
              <div className="svc-pkg-price">{eur(pkg.price, s.lang)}</div>
              <p>{pkg.description}</p>
              <ul>
                <li><Clock size={15} /> {s('svc.days', { n: pkg.delivery_days })}</li>
                <li><RefreshCw size={15} /> {s('svc.revisions', { n: pkg.revisions })}</li>
                <li><ShieldCheck size={15} /> {s('svc.heldShort')}</li>
              </ul>
              <button className="btn btn-primary btn-block" disabled={mine}
                onClick={() => (isAuthenticated ? setBriefOpen(true) : navigate('/login'))}>
                {mine ? s('svc.yours') : s('svc.order', { price: eur(pkg.price, s.lang) })}
              </button>
              <Link to="/dashboard/messages" state={{ startNewChat: true, sellerId: svc.seller_id }} className="btn btn-outline btn-block" style={{ marginTop: 8 }}>{s('svc.ask')}</Link>
            </div>
          )}
        </aside>
      </div>
      {briefOpen && pkg && <BriefModal svc={svc} pkg={pkg} onClose={() => setBriefOpen(false)} />}
    </div>
  );
}

function BriefModal({ svc, pkg, onClose }) {
  const s = useS();
  const navigate = useNavigate();
  const [brief, setBrief] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    setBusy(true); setError('');
    try {
      const res = await orderService(pkg.id, brief.trim());
      if (res?.error) throw new Error(res.error);
      if (res.url) { window.location.href = res.url; return; }
      capySay('happy', s('svc.ordered')); navigate(`/dashboard/orders/${res.orderId}`);
    } catch (e) { setError(s(`svc.err.${e.message}`).startsWith('svc.err') ? s('refund.err.generic') : s(`svc.err.${e.message}`)); setBusy(false); }
  };
  return (
    <Modal title={s('svc.briefTitle')} onClose={onClose} width={520} footer={<>
      <button className="btn btn-outline" onClick={onClose}>{s('common.cancel')}</button>
      <button className="btn btn-primary" disabled={busy || brief.trim().length < 10} onClick={go}>{s('svc.payHeld', { price: eur(pkg.price, s.lang) })}</button></>}>
      <p className="v2-muted">{svc.title} · <b>{pkg.name}</b></p>
      <label className="v2-label">{s('svc.briefLabel')} <small>{s('svc.briefHint')}</small>
        <textarea className="v2-textarea" rows={6} maxLength={4000} value={brief} onChange={(e) => setBrief(e.target.value)} autoFocus />
      </label>
      <div className="svc-held-note"><ShieldCheck size={16} /> {s('svc.heldLong')}</div>
      {error && <p className="v2-error">{error}</p>}
    </Modal>
  );
}

/* ── Orders (dashboard) ───────────────────────────────────────────── */
const STEPS = ['paid', 'in_progress', 'delivered', 'completed'];
function stepIndex(status) {
  if (status === 'revision_requested') return 1;
  const i = STEPS.indexOf(status);
  return i < 0 ? 0 : i;
}

export function DashboardOrders() {
  const s = useS();
  const [params, setParams] = useSearchParams();
  const role = params.get('role') || 'buying';
  const [rows, setRows] = useState(null);
  useEffect(() => { listOrders(role).then(setRows); }, [role]);
  return (
    <div className="dashboard-page">
      <div className="dashboard-page-header"><div>
        <h1 className="dashboard-title">{s('orders.title')}</h1>
        <p className="dashboard-subtitle">{s('orders.subtitle')}</p>
      </div></div>
      <div className="v2-chips v2-orders-roles" style={{ marginBottom: 16 }}>
        {['buying', 'selling'].map((r) => <button key={r} className={`v2-chip ${role === r ? 'on' : ''}`} onClick={() => setParams({ role: r })}>{s(`orders.${r}`)}</button>)}
      </div>
      {rows === null ? <div className="skeleton" style={{ height: 120, borderRadius: 18 }} />
        : rows.length === 0 ? (
          <div className="v2-card v2-empty"><LivingCapy mood="sleep" size={80} /><h3>{s(`orders.empty.${role}`)}</h3>
            <Link className="btn btn-primary" to={role === 'buying' ? '/marketplace?tab=services' : '/dashboard/services'}>{s(`orders.emptyCta.${role}`)}</Link></div>
        ) : (
          <div className="orders-list">
            {rows.map((o) => (
              <Link key={o.id} to={`/dashboard/orders/${o.id}`} className="order-row">
                <div className="order-row-main">
                  <b>{o.title}</b>
                  <span>{o.package_name} · {role === 'buying' ? `@${o.seller_username || '…'}` : `@${o.buyer_username || '…'}`}</span>
                </div>
                <span className={`v2-pill s-${o.status}`}>{s(`orders.st.${o.status}`)}</span>
                <b className="order-row-price">{eur(o.price_cents / 100, s.lang)}</b>
              </Link>
            ))}
          </div>
        )}
    </div>
  );
}

export function OrderPage() {
  const s = useS();
  const { id } = useParams();
  const { profile } = useAuth();
  const [state, setState] = useState(null);
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dispute, setDispute] = useState(false);
  const endRef = useRef(null);
  const load = () => getOrder(id).then(setState);
  useEffect(() => { load(); return subscribeOrder(id, () => load()); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [state?.events?.length]);
  if (!state) return <div className="dashboard-page"><div className="skeleton" style={{ height: 300, borderRadius: 18 }} /></div>;
  const { order: o, events } = state;
  if (!o) return <div className="dashboard-page v2-empty"><LivingCapy mood="sleep" size={80} /><h3>{s('orders.notFound')}</h3></div>;
  const me = profile?.id;
  const isSeller = me && o.seller_id === me;
  const isBuyer = !isSeller;
  const act = async (action, body = text, url = link || null) => {
    setBusy(true); setError('');
    try {
      await orderAction(o.id, action, body || null, url, url ? url.split('/').pop().slice(0, 80) : null);
      setText(''); setLink('');
      if (action === 'accept') capySay('happy', s('orders.thanks'));
      if (action === 'deliver') capySay('carry', s('orders.delivered'));
      await load();
    } catch (e) { setError(s(`orders.err.${e.message}`).startsWith('orders.err') ? e.message : s(`orders.err.${e.message}`)); }
    finally { setBusy(false); }
  };
  const step = stepIndex(o.status);
  const closed = ['completed', 'cancelled', 'refunded'].includes(o.status);
  const autoIn = o.auto_complete_at ? Math.max(0, Math.ceil((new Date(o.auto_complete_at) - Date.now()) / 86400000)) : null;
  return (
    <div className="dashboard-page order-page">
      <Link to={`/dashboard/orders?role=${isSeller ? 'selling' : 'buying'}`} className="v2-back"><ArrowLeft size={16} /> {s('orders.title')}</Link>
      <div className="order-head">
        <div>
          <h1 className="dashboard-title" style={{ fontSize: 22 }}>{o.title}</h1>
          <p className="dashboard-subtitle">{o.package_name} · {eur(o.price_cents / 100, s.lang)} · {isSeller ? `@${o.buyer_username || '…'}` : `@${o.seller_username || '…'}`}</p>
        </div>
        <span className={`v2-pill s-${o.status}`}>{s(`orders.st.${o.status}`)}</span>
      </div>

      {!['disputed', 'refunded', 'cancelled'].includes(o.status) && (
        <ol className="order-steps">
          {STEPS.map((st, i) => (
            <li key={st} className={i < step ? 'done' : i === step ? 'now' : ''}>
              <span>{i < step || (i === step && st === 'completed') ? <Check size={14} /> : i + 1}</span>
              {s(`orders.step.${st}`)}
            </li>
          ))}
        </ol>
      )}

      <div className="order-grid">
        <div className="order-thread v2-card">
          {events.map((e) => {
            const mineMsg = e.actor_id && e.actor_id === me;
            const system = !['message', 'delivery', 'created', 'revision', 'dispute'].includes(e.kind) || !e.actor_id;
            if (system) return <div key={e.id} className="order-sys">{s(`orders.ev.${e.kind}`)}{e.body && e.kind !== 'started' ? '' : ''}{e.kind === 'started' && e.body ? ` — « ${e.body} »` : ''}</div>;
            return (
              <div key={e.id} className={`order-msg ${mineMsg ? 'me' : ''} k-${e.kind}`}>
                {e.kind !== 'message' && <small className="order-msg-kind">{s(`orders.ev.${e.kind}`)}</small>}
                {e.body && <p>{e.body}</p>}
                {e.attachment_url && <a href={e.attachment_url} target="_blank" rel="noreferrer" className="order-file"><Package size={15} /> {e.attachment_name || s('orders.file')}</a>}
              </div>
            );
          })}
          <div ref={endRef} />
          {!closed && o.status !== 'disputed' && (
            <div className="order-compose">
              <textarea className="v2-textarea" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={s('orders.writePh')} maxLength={4000} />
              {isSeller && (
                <div className="order-link"><Paperclip size={15} /><input className="v2-input" value={link} onChange={(e) => setLink(e.target.value)} placeholder={s('orders.linkPh')} /></div>
              )}
              <div className="order-actions">
                <button className="btn btn-outline btn-sm" disabled={busy || !text.trim()} onClick={() => act('message', text, null)}><Send size={15} /> {s('orders.send')}</button>
                {isSeller && o.status === 'paid' && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => act('start', text || null, null)}>{s('orders.start')}</button>}
                {isSeller && ['paid', 'in_progress', 'revision_requested'].includes(o.status) && (
                  <button className="btn btn-primary btn-sm" disabled={busy || (!link && !text.trim())} onClick={() => act('deliver')}>{s('orders.deliver')}</button>
                )}
              </div>
            </div>
          )}
        </div>
        <aside className="order-side">
          {isBuyer && o.status === 'delivered' && (
            <div className="v2-card order-decide">
              <b>{s('orders.decideTitle')}</b>
              <p className="v2-muted">{s('orders.decideText', { n: autoIn ?? 3 })}</p>
              <button className="btn btn-primary btn-block" disabled={busy} onClick={() => act('accept', null, null)}><Check size={16} /> {s('orders.accept')}</button>
              <button className="btn btn-outline btn-block" disabled={busy || o.revisions_used >= o.revisions_allowed} onClick={() => act('revision', text || s('orders.revisionDefault'), null)}>
                <RefreshCw size={15} /> {s('orders.revision', { n: o.revisions_allowed - o.revisions_used })}
              </button>
            </div>
          )}
          <div className="v2-card order-facts">
            <div><span>{s('orders.brief')}</span><p>{o.brief}</p></div>
            {o.due_at && <div><span>{s('orders.due')}</span><b>{new Date(o.due_at).toLocaleDateString(s.lang, { day: 'numeric', month: 'long' })}</b></div>}
            <div><span>{s('orders.revisionsLeft')}</span><b>{o.revisions_allowed - o.revisions_used}</b></div>
            <div className="svc-held-note"><ShieldCheck size={15} /> {isSeller ? s('orders.heldSeller') : s('orders.heldBuyer')}</div>
          </div>
          {!closed && o.status !== 'disputed' && <button className="order-dispute" onClick={() => setDispute(true)}><AlertTriangle size={14} /> {s('orders.problem')}</button>}
          {error && <p className="v2-error">{error}</p>}
        </aside>
      </div>
      {dispute && <DisputeModal onClose={() => setDispute(false)} onSend={async (why) => { await act('dispute', why, null); setDispute(false); }} />}
    </div>
  );
}

function DisputeModal({ onClose, onSend }) {
  const s = useS();
  const [why, setWhy] = useState('');
  return (
    <Modal title={s('orders.problem')} onClose={onClose} footer={<>
      <button className="btn btn-outline" onClick={onClose}>{s('common.cancel')}</button>
      <button className="btn btn-primary" disabled={why.trim().length < 10} onClick={() => onSend(why.trim())}>{s('orders.disputeSend')}</button></>}>
      <p className="v2-muted">{s('orders.disputeText')}</p>
      <textarea className="v2-textarea" rows={4} value={why} onChange={(e) => setWhy(e.target.value)} />
    </Modal>
  );
}

/* ── My offers (dashboard) ─────────────────────────────────────────── */
const emptyPkg = (i) => ({ name: ['Essentiel', 'Standard', 'Premium'][i], description: '', price: [20, 40, 80][i], delivery_days: [3, 4, 6][i], revisions: [1, 2, 3][i] });

export function DashboardServices() {
  const s = useS();
  const [rows, setRows] = useState(null);
  const [editing, setEditing] = useState(null);
  const [shop, setShop] = useState('ready');
  const load = () => myServices().then(setRows);
  useEffect(() => { load(); getSellerStatus().then(setShop); }, []);
  return (
    <div className="dashboard-page">
      <div className="dashboard-page-header">
        <div><h1 className="dashboard-title">{s('mysvc.title')}</h1><p className="dashboard-subtitle">{s('mysvc.subtitle')}</p></div>
        <button className="btn btn-primary" onClick={() => setEditing({ title: '', description: '', category: 'editing', software: [], media: [], status: 'published', packages: [emptyPkg(0)] })}><Plus size={18} /> {s('mysvc.new')}</button>
      </div>
      {shop !== 'ready' && <ShopNeeded status={shop} />}
      {rows === null ? <div className="skeleton" style={{ height: 120, borderRadius: 18 }} />
        : rows.length === 0 ? <div className="v2-card v2-empty"><LivingCapy mood="idle" size={80} /><h3>{s('mysvc.emptyTitle')}</h3><p>{s('mysvc.emptyText')}</p></div>
          : (
            <div className="svc-grid">
              {rows.map((svc) => (
                <div key={svc.id} className="svc-mine">
                  <ServiceCard svc={{ ...svc, from_price: svc.from_price ?? Math.min(...(svc.packages || []).map((p) => p.price)), seller_username: svc.seller_username || s('mysvc.you') }} />
                  <div className="svc-mine-bar">
                    <span className={`v2-pill ${svc.status === 'published' ? 's-done' : ''}`}>{s(`mysvc.st.${svc.status}`)}</span>
                    <button className="btn-icon" onClick={() => setEditing(svc)} aria-label={s('common.edit')}><Pencil size={16} /></button>
                    <button className="btn-icon" onClick={async () => { await deleteService(svc.id); load(); }} aria-label={s('common.delete')}><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
      {editing && <ServiceEditor initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); capySay('happy', s('mysvc.saved')); }} />}
    </div>
  );
}

export function ShopNeeded({ status }) {
  const s = useS();
  return (
    <div className="v2-card shop-needed">
      <LivingCapy mood={status === 'waiting_guardian' ? 'sleep' : 'idle'} size={48} />
      <div><b>{s(`shop.needed.${status}`)}</b><p className="v2-muted">{s(`shop.neededText.${status}`)}</p></div>
      {status === 'none' && <Link to="/dashboard/shop" className="btn btn-primary btn-sm">{s('shop.open')}</Link>}
    </div>
  );
}

function ServiceEditor({ initial, onClose, onSaved }) {
  const s = useS();
  const [svc, setSvc] = useState({ ...initial });
  const [pkgs, setPkgs] = useState(initial.packages?.length ? initial.packages.map((p) => ({ ...p })) : [emptyPkg(0)]);
  const [cover, setCover] = useState(initial.media?.[0]?.url || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const net = (p) => Math.max(0, Number(p.price) * 0.95 - (Number(p.price) * 0.015 + 0.25));
  const valid = svc.title.trim().length >= 6 && pkgs.every((p) => p.name.trim() && Number(p.price) >= 5 && Number(p.delivery_days) >= 1);
  const save = async () => {
    setBusy(true); setError('');
    try { await saveService({ ...svc, media: cover ? [{ url: cover }] : [] }, pkgs); onSaved(); }
    catch (e) { setError(/shop_not_ready/.test(e.message) ? s('shop.needed.none') : s('refund.err.generic')); setBusy(false); }
  };
  const setP = (i, k, v) => setPkgs((l) => l.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  return (
    <Modal title={initial.id ? s('mysvc.edit') : s('mysvc.new')} onClose={onClose} width={640} footer={<>
      <div style={{ width: 150 }}><Pick size="sm" value={svc.status} onChange={(v) => setSvc({ ...svc, status: v })}
        options={['published', 'paused', 'draft'].map((v) => ({ value: v, label: s(`mysvc.st.${v}`) }))} /></div>
      <span style={{ flex: 1 }} />
      <button className="btn btn-outline" onClick={onClose}>{s('common.cancel')}</button>
      <button className="btn btn-primary" disabled={!valid || busy} onClick={save}>{s('common.save')}</button></>}>
      <label className="v2-label">{s('mysvc.fTitle')} <small>{s('mysvc.fTitleHint')}</small>
        <input className="v2-input" value={svc.title} maxLength={90} onChange={(e) => setSvc({ ...svc, title: e.target.value })} placeholder={s('mysvc.fTitlePh')} /></label>
      <div className="v2-row">
        <label className="v2-label">{s('mysvc.fCat')}
          <Pick value={svc.category} onChange={(v) => setSvc({ ...svc, category: v })} options={SERVICE_CATEGORIES.map((c) => ({ value: c, label: s(`svc.cat.${c}`) }))} /></label>
        <label className="v2-label">{s('mysvc.fSoftware')}
          <Pick multiple search value={svc.software || []} onChange={(v) => setSvc({ ...svc, software: v })} placeholder={s('mysvc.pickSoftware')}
            options={SOFTWARE_LIST.filter((x) => x !== 'Other').map((x) => ({ value: x, label: x }))} /></label>
      </div>
      <label className="v2-label">{s('mysvc.fDesc')}
        <textarea className="v2-textarea" rows={4} maxLength={5000} value={svc.description} onChange={(e) => setSvc({ ...svc, description: e.target.value })} /></label>
      <label className="v2-label">{s('mysvc.fCover')} <small>{s('mysvc.fCoverHint')}</small>
        <input className="v2-input" value={cover} onChange={(e) => setCover(e.target.value)} placeholder="https://…" /></label>
      <div className="svc-ed-pkgs">
        {pkgs.map((p, i) => (
          <div key={i} className="svc-ed-pkg">
            <div className="svc-ed-pkg-head"><input className="v2-input" value={p.name} maxLength={40} onChange={(e) => setP(i, 'name', e.target.value)} />
              {pkgs.length > 1 && <button className="btn-icon" onClick={() => setPkgs((l) => l.filter((_, j) => j !== i))} aria-label={s('common.delete')}><Trash2 size={15} /></button>}</div>
            <input className="v2-input" value={p.description} maxLength={600} onChange={(e) => setP(i, 'description', e.target.value)} placeholder={s('mysvc.pkgDescPh')} />
            <div className="svc-ed-nums">
              <label>{s('mysvc.price')}<input className="v2-input" type="number" min={5} max={5000} value={p.price} onChange={(e) => setP(i, 'price', e.target.value)} /></label>
              <label>{s('mysvc.daysL')}<input className="v2-input" type="number" min={1} max={60} value={p.delivery_days} onChange={(e) => setP(i, 'delivery_days', e.target.value)} /></label>
              <label>{s('mysvc.revL')}<input className="v2-input" type="number" min={0} max={10} value={p.revisions} onChange={(e) => setP(i, 'revisions', e.target.value)} /></label>
            </div>
            <small className="svc-ed-net">{s('mysvc.youGet', { v: eur(net(p).toFixed(2), s.lang) })}</small>
          </div>
        ))}
        {pkgs.length < 3 && <button className="svc-ed-add" onClick={() => setPkgs((l) => [...l, emptyPkg(l.length)])}><Plus size={16} /> {s('mysvc.addPkg')}</button>}
      </div>
      {error && <p className="v2-error">{error}</p>}
    </Modal>
  );
}

/* ── Creator profile: their services (shown only if they have some) ─── */
export function CreatorServices({ sellerId, username }) {
  const s = useS();
  const [rows, setRows] = useState([]);
  useEffect(() => { if (sellerId || username) listServices({ sellerId: sellerId || username }).then(setRows); }, [sellerId, username]);
  if (!rows.length) return null;
  return (
    <div className="profile-content" style={{ marginBottom: 32 }}>
      <h2 className="text-xl font-bold mb-lg" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Briefcase size={20} /> {s('svc.creatorTitle')}</h2>
      <div className="svc-grid">{rows.map((svc) => <ServiceCard key={svc.id} svc={svc} />)}</div>
    </div>
  );
}
