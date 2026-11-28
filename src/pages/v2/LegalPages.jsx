/* Licence (one licence per product, included in the price) and refund rules. */
import { Link } from 'react-router';
import { Check, X, Clock, Globe2, FileWarning } from 'lucide-react';
import useS from '../../lib/useS';
import LivingCapy from '../../components/capy/LivingCapy';
import './v2pages.css';

export function LicensePage() {
  const s = useS();
  return (
    <div className="v2page container legal-page">
      <header className="v2page-head"><div>
        <span className="v2page-kicker">{s('legal.kicker')}</span>
        <h1>{s('license.title')}</h1><p>{s('license.subtitle')}</p>
      </div><LivingCapy mood="idle" size={72} /></header>
      <div className="legal-grid">
        <div className="v2-card"><h3><Check size={18} className="ok" /> {s('license.canTitle')}</h3>
          <ul>{['1', '2', '3', '4', '5'].map((k) => <li key={k}><Check size={14} className="ok" /> {s(`license.can.${k}`)}</li>)}</ul></div>
        <div className="v2-card"><h3><X size={18} className="no" /> {s('license.cantTitle')}</h3>
          <ul>{['1', '2', '3', '4'].map((k) => <li key={k}><X size={14} className="no" /> {s(`license.cant.${k}`)}</li>)}</ul></div>
      </div>
      <div className="v2-card legal-text">
        {['1', '2', '3', '4'].map((k) => <p key={k}>{s(`license.p.${k}`)}</p>)}
        <p className="v2-muted">{s('license.files')}</p>
      </div>
    </div>
  );
}

export function RefundsPage() {
  const s = useS();
  return (
    <div className="v2page container legal-page">
      <header className="v2page-head"><div>
        <span className="v2page-kicker">{s('legal.kicker')}</span>
        <h1>{s('refunds.title')}</h1><p>{s('refunds.subtitle')}</p>
      </div><LivingCapy mood="carry" size={72} /></header>
      <div className="legal-grid three">
        <div className="v2-card"><Clock size={22} /><h3>{s('refunds.c1t')}</h3><p>{s('refunds.c1')}</p></div>
        <div className="v2-card"><Globe2 size={22} /><h3>{s('refunds.c2t')}</h3><p>{s('refunds.c2')}</p></div>
        <div className="v2-card"><FileWarning size={22} /><h3>{s('refunds.c3t')}</h3><p>{s('refunds.c3')}</p></div>
      </div>
      <div className="v2-card legal-text">
        {['1', '2', '3', '4', '5'].map((k) => <p key={k}><b>{s(`refunds.q.${k}`)}</b><br />{s(`refunds.a.${k}`)}</p>)}
        <p><Link to="/dashboard/purchases" className="btn btn-outline btn-sm">{s('refunds.toPurchases')}</Link></p>
      </div>
    </div>
  );
}
