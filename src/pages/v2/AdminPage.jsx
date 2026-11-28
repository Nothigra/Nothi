/* Moderation (admins only): reports, refund requests, packs to review, order disputes. */
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Flag, Undo2, Eye, Scale, Check, X } from 'lucide-react';
import useS from '../../lib/useS';
import LivingCapy from '../../components/capy/LivingCapy';
import { amIAdmin, adminQueue, resolveReport, reviewProduct, decideRefund, decideDispute } from '../../api/v2Api';
import './v2pages.css';

export default function AdminPage() {
  const s = useS();
  const [ok, setOk] = useState(null);
  const [q, setQ] = useState(null);
  const load = () => adminQueue().then(setQ);
  useEffect(() => { amIAdmin().then((a) => { setOk(a); if (a) load(); }); }, []);
  if (ok === null) return <div className="dashboard-page"><div className="skeleton" style={{ height: 200, borderRadius: 18 }} /></div>;
  if (!ok) return <div className="dashboard-page v2-empty"><LivingCapy mood="sleep" size={80} /><h3>{s('admin.denied')}</h3></div>;
  const act = async (fn) => { await fn(); load(); };
  const Section = ({ icon: Icon, title, rows, render }) => (
    <section className="admin-sec">
      <h2><Icon size={18} /> {title} <span className="v2-pill">{rows?.length ?? 0}</span></h2>
      {!rows?.length ? <p className="v2-muted">{s('admin.nothing')}</p> : <div className="admin-rows">{rows.map(render)}</div>}
    </section>
  );
  const when = (d) => new Date(d).toLocaleString(s.lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <div className="dashboard-page">
      <div className="dashboard-page-header"><div><h1 className="dashboard-title">{s('admin.title')}</h1><p className="dashboard-subtitle">{s('admin.subtitle')}</p></div></div>
      {!q ? <div className="skeleton" style={{ height: 200, borderRadius: 18 }} /> : (<>
        <Section icon={Undo2} title={s('admin.refunds')} rows={q.refunds} render={(r) => (
          <div key={r.id} className="admin-row">
            <div><b>{s(`refund.r.${r.reason}`)}</b> · {r.purchases?.price_paid ? `${r.purchases.price_paid} €` : ''} <small>{when(r.created_at)}</small><p>{r.details}</p></div>
            <div className="admin-acts">
              <button className="btn btn-primary btn-sm" onClick={() => act(() => decideRefund(r.id, true))}><Check size={14} /> {s('admin.refund')}</button>
              <button className="btn btn-outline btn-sm" onClick={() => act(() => decideRefund(r.id, false))}><X size={14} /> {s('admin.decline')}</button>
            </div>
          </div>)} />
        <Section icon={Eye} title={s('admin.review')} rows={q.products} render={(p) => (
          <div key={p.id} className="admin-row">
            <div><Link to={`/product/${p.id}`}><b>{typeof p.title === 'string' ? p.title : Object.values(p.title || {})[0]}</b></Link><small>{when(p.created_at)}</small></div>
            <div className="admin-acts">
              <button className="btn btn-primary btn-sm" onClick={() => act(() => reviewProduct(p.id, true))}>{s('admin.approve')}</button>
              <button className="btn btn-outline btn-sm" onClick={() => act(() => reviewProduct(p.id, false))}>{s('admin.remove')}</button>
            </div>
          </div>)} />
        <Section icon={Scale} title={s('admin.disputes')} rows={q.disputes} render={(o) => (
          <div key={o.id} className="admin-row">
            <div><Link to={`/dashboard/orders/${o.id}`}><b>{o.title}</b></Link> · {(o.price_cents / 100).toFixed(2)} €</div>
            <div className="admin-acts">
              <button className="btn btn-outline btn-sm" onClick={() => act(() => decideDispute(o.id, 'refund'))}>{s('admin.refundBuyer')}</button>
              <button className="btn btn-primary btn-sm" onClick={() => act(() => decideDispute(o.id, 'release'))}>{s('admin.paySeller')}</button>
            </div>
          </div>)} />
        <Section icon={Flag} title={s('admin.reports')} rows={q.reports} render={(r) => (
          <div key={r.id} className="admin-row">
            <div><b>{r.reason}</b> {r.auto && <span className="v2-pill">auto</span>} <small>{when(r.created_at)}</small><p>{r.details}</p>
              {r.reported_product_id && <Link to={`/product/${r.reported_product_id}`}>{s('admin.seeProduct')}</Link>}</div>
            <div className="admin-acts"><button className="btn btn-outline btn-sm" onClick={() => act(() => resolveReport(r.id))}><Check size={14} /> {s('admin.done')}</button></div>
          </div>)} />
      </>)}
    </div>
  );
}
