/* Two-step sign-in (an authenticator app). When it's on, changing where your
   money is paid (PayPal email, payout method) asks for the 6-digit code. */
import { useEffect, useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { supabase, isMockMode } from '../../lib/supabase';
import useS from '../../lib/useS';
import './v2.css';

export default function TwoFactor() {
  const s = useS();
  const [factors, setFactors] = useState(null);
  const [enroll, setEnroll] = useState(null); // { id, qr, secret }
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const load = async () => {
    if (isMockMode || !supabase) { setFactors([]); return; }
    const { data } = await supabase.auth.mfa.listFactors();
    setFactors((data?.totp || []).filter((f) => f.status === 'verified'));
  };
  useEffect(() => { load(); }, []);
  const start = async () => {
    setError('');
    if (isMockMode) { setEnroll({ id: 'demo', qr: null, secret: 'JBSWY3DPEHPK3PXP' }); return; }
    const { data, error: e } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Nothi' });
    if (e) { setError(e.message); return; }
    setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };
  const verify = async () => {
    setError('');
    if (isMockMode) { setFactors([{ id: 'demo', friendly_name: 'Nothi' }]); setEnroll(null); return; }
    const { data: ch, error: e1 } = await supabase.auth.mfa.challenge({ factorId: enroll.id });
    if (e1) { setError(e1.message); return; }
    const { error: e2 } = await supabase.auth.mfa.verify({ factorId: enroll.id, challengeId: ch.id, code });
    if (e2) { setError(s('tfa.badCode')); return; }
    setEnroll(null); setCode(''); load();
  };
  const remove = async (id) => {
    if (isMockMode) { setFactors([]); return; }
    const { error: e } = await supabase.auth.mfa.unenroll({ factorId: id });
    if (e) setError(/aal2/i.test(e.message) ? s('tfa.needCode') : e.message); else load();
  };
  return (
    <div className="v2-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 style={{ fontSize: 15, margin: 0, display: 'flex', gap: 8, alignItems: 'center' }}><ShieldCheck size={18} /> {s('tfa.title')}</h3>
      <p className="v2-muted">{s('tfa.text')}</p>
      {factors === null ? null : factors.length > 0 ? (
        factors.map((f) => (
          <div key={f.id} className="v2-toggle-row" style={{ cursor: 'default' }}>
            <span><b>{s('tfa.on')}</b><small>{f.friendly_name || 'Authenticator'}</small></span>
            <button className="btn btn-outline btn-sm" onClick={() => remove(f.id)}><Trash2 size={14} /> {s('tfa.remove')}</button>
          </div>
        ))
      ) : enroll ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p className="v2-muted">{s('tfa.scan')}</p>
          {enroll.qr && <img src={enroll.qr} alt="" width={168} height={168} style={{ background: '#fff', borderRadius: 12, padding: 8 }} />}
          <code style={{ fontSize: 13, userSelect: 'all' }}>{enroll.secret}</code>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="v2-input" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="123456" style={{ maxWidth: 140, letterSpacing: '.2em' }} />
            <button className="btn btn-primary btn-sm" disabled={code.length !== 6} onClick={verify}>{s('tfa.confirm')}</button>
          </div>
        </div>
      ) : (
        <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={start}>{s('tfa.turnOn')}</button>
      )}
      {error && <p className="v2-error">{error}</p>}
    </div>
  );
}
