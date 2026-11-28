/* Opening a shop: real name, country, birth date. 13–17: a parent says yes by email.
   Private individuals only — no company number needed. */
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Store, ShieldCheck, Mail, Check } from 'lucide-react';
import Pick from '../../components/v2/Pick';
import useS from '../../lib/useS';
import LivingCapy from '../../components/capy/LivingCapy';
import { getSellerStatus, getSellerIdentity, openShop, confirmGuardian, ageFrom } from '../../api/v2Api';
import './v2pages.css';

const COUNTRIES = ['FR', 'BE', 'CH', 'CA', 'US', 'GB', 'DE', 'ES', 'IT', 'PT', 'NL', 'IN', 'BR', 'MX', 'MA', 'DZ', 'TN', 'SN', 'CI', 'JP', 'KR', 'AU', 'PH', 'ID', 'NG', 'AR', 'CO', 'PL', 'SE', 'IE', 'AT', 'LU'];

export function OpenShopPage() {
  const s = useS();
  const [status, setStatus] = useState(null);
  const [form, setForm] = useState({ legalName: '', country: 'FR', birthdate: '', guardianName: '', guardianEmail: '', rights: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    getSellerStatus().then(setStatus);
    getSellerIdentity().then((x) => x && setForm((f) => ({ ...f, legalName: x.legal_name || '', country: x.country || 'FR', birthdate: x.birthdate || '', guardianName: x.guardian_name || '', guardianEmail: x.guardian_email || '' })));
  }, []);
  const age = form.birthdate ? ageFrom(form.birthdate) : null;
  const minor = age !== null && age < 18;
  const tooYoung = age !== null && age < 13;
  const countries = [...new Set([form.country, ...COUNTRIES])];
  const names = new Intl.DisplayNames([s.lang], { type: 'region' });
  const valid = form.legalName.trim().length >= 2 && form.birthdate && !tooYoung && form.rights
    && (!minor || (form.guardianName.trim().length >= 2 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.guardianEmail)));
  const submit = async () => {
    setBusy(true); setError('');
    try {
      const res = await openShop(form);
      setStatus(res.minor && !res.guardian_confirmed ? 'waiting_guardian' : 'ready');
    } catch (e) { setError(s(`shop.err.${e.message}`).startsWith('shop.err') ? s('refund.err.generic') : s(`shop.err.${e.message}`)); }
    finally { setBusy(false); }
  };
  if (status === null) return <div className="dashboard-page"><div className="skeleton" style={{ height: 320, borderRadius: 18 }} /></div>;
  if (status === 'ready' || status === 'waiting_guardian') {
    return (
      <div className="dashboard-page">
        <div className="v2-card v2-empty shop-done">
          <LivingCapy mood={status === 'ready' ? 'happy' : 'sleep'} size={92} />
          <h3>{s(`shop.done.${status}`)}</h3>
          <p>{status === 'ready' ? s('shop.doneText.ready') : s('shop.doneText.waiting', { email: form.guardianEmail || '…' })}</p>
          {status === 'ready'
            ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}><Link to="/dashboard/upload" className="btn btn-primary">{s('shop.publishPack')}</Link><Link to="/dashboard/services" className="btn btn-outline">{s('shop.offerService')}</Link></div>
            : <button className="btn btn-outline" onClick={() => setStatus('none')}>{s('shop.changeEmail')}</button>}
        </div>
      </div>
    );
  }
  return (
    <div className="dashboard-page">
      <div className="dashboard-page-header"><div>
        <h1 className="dashboard-title"><Store size={22} style={{ verticalAlign: -3 }} /> {s('shop.title')}</h1>
        <p className="dashboard-subtitle">{s('shop.subtitle')}</p>
      </div></div>
      <div className="shop-grid">
        <div className="v2-card shop-form">
          <label className="v2-label">{s('shop.legalName')} <small>{s('shop.legalNameHint')}</small>
            <input className="v2-input" value={form.legalName} maxLength={120} onChange={(e) => setForm({ ...form, legalName: e.target.value })} autoComplete="name" /></label>
          <div className="v2-row">
            <label className="v2-label">{s('shop.country')}
              <Pick search value={form.country} onChange={(v) => setForm({ ...form, country: v })}
                options={countries.map((c) => ({ value: c, label: names.of(c) })).sort((a, b) => a.label.localeCompare(b.label, s.lang))} /></label>
            <label className="v2-label">{s('shop.birthdate')}
              <input className="v2-input" type="date" value={form.birthdate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setForm({ ...form, birthdate: e.target.value })} /></label>
          </div>
          {tooYoung && <p className="v2-error">{s('shop.tooYoung')}</p>}
          {minor && !tooYoung && (
            <div className="shop-guardian">
              <b><Mail size={15} /> {s('shop.guardianTitle')}</b>
              <p className="v2-muted">{s('shop.guardianText')}</p>
              <div className="v2-row">
                <label className="v2-label">{s('shop.guardianName')}<input className="v2-input" value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} /></label>
                <label className="v2-label">{s('shop.guardianEmail')}<input className="v2-input" type="email" value={form.guardianEmail} onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })} /></label>
              </div>
            </div>
          )}
          <label className="shop-rights">
            <input type="checkbox" checked={form.rights} onChange={(e) => setForm({ ...form, rights: e.target.checked })} />
            <span>{s('shop.rights')} <Link to="/license" target="_blank">{s('shop.rightsLink')}</Link></span>
          </label>
          {error && <p className="v2-error">{error}</p>}
          <button className="btn btn-primary" disabled={!valid || busy} onClick={submit}>{minor ? s('shop.sendToParent') : s('shop.open')}</button>
        </div>
        <aside className="v2-card shop-why">
          <ShieldCheck size={22} />
          <b>{s('shop.whyTitle')}</b>
          <ul>{['1', '2', '3', '4'].map((k) => <li key={k}><Check size={14} /> {s(`shop.why.${k}`)}</li>)}</ul>
        </aside>
      </div>
    </div>
  );
}

export function ParentConsentPage() {
  const s = useS();
  const { token } = useParams();
  const [state, setState] = useState('ask');
  const [name, setName] = useState('');
  const yes = async () => {
    setState('busy');
    try { const n = await confirmGuardian(token); if (!n) { setState('invalid'); return; } setName(n); setState('done'); }
    catch { setState('invalid'); }
  };
  return (
    <div className="v2page container" style={{ maxWidth: 560 }}>
      <div className="v2-card v2-empty" style={{ padding: 32 }}>
        <LivingCapy mood={state === 'done' ? 'happy' : 'idle'} size={86} />
        {state === 'done' ? (<><h3>{s('parent.doneTitle')}</h3><p>{s('parent.doneText', { name })}</p></>)
          : state === 'invalid' ? (<><h3>{s('parent.invalidTitle')}</h3><p>{s('parent.invalidText')}</p></>)
            : (<>
              <h3>{s('parent.title')}</h3>
              <p style={{ textAlign: 'left' }}>{s('parent.text')}</p>
              <ul className="parent-list">{['1', '2', '3'].map((k) => <li key={k}><Check size={14} /> {s(`parent.p.${k}`)}</li>)}</ul>
              <button className="btn btn-primary" disabled={state === 'busy'} onClick={yes}>{s('parent.yes')}</button>
              <p className="v2-muted" style={{ fontSize: 12.5 }}>{s('parent.no')}</p>
            </>)}
      </div>
    </div>
  );
}
