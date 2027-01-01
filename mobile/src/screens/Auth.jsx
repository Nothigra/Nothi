import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { X, Mail, Lock, Eye, EyeOff, Loader2, ArrowRight } from 'lucide-react';
import { useApp, OAUTH_RETURN } from '../lib/app';
import { useT } from '../lib/i18n';
import { supabase } from '../lib/supa';
import { isNative, openUrl, tap } from '../lib/native';
import { goBack } from '../lib/back';
import { CapyMark } from '../components/ui';

function GoogleG() {
  return (
    <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default function Auth() {
  const nav = useNavigate();
  const { t } = useT();
  const { user } = useApp();
  const [up, setUp] = useState(false);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => { if (user) goBack(nav); }, [user, nav]);

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (pw.length < 6) { setMsg({ bad: true, text: t('auth.short') }); return; }
    tap('Medium'); setBusy(true);
    try {
      if (up) {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: pw });
        if (error) throw error;
        if (!data.session) setMsg({ text: t('auth.check') });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) throw error;
      }
    } catch (err) {
      setMsg({ bad: true, text: /invalid/i.test(err.message) ? t('auth.bad') : err.message });
    } finally { setBusy(false); }
  };

  const forgot = async () => {
    if (!email.trim()) { setMsg({ bad: true, text: t('auth.needEmail') }); return; }
    await supabase.auth.resetPasswordForEmail(email.trim());
    setMsg({ text: t('auth.resetSent') });
  };

  const google = async () => {
    tap();
    const redirectTo = isNative ? OAUTH_RETURN : `${location.origin}${location.pathname.replace(/[^/]*$/, '')}`;
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
    if (error) { setMsg({ bad: true, text: t('p.err') }); return; }
    if (!data?.url) return; // demo mode: already signed in
    if (isNative) await openUrl(data.url);
    else window.top.location.href = data.url; // Google can't open inside a frame
  };

  return (
    <div className="screen auth">
      <button type="button" className="icon-btn auth-x" aria-label={t('auth.later')} onClick={() => goBack(nav)}><X size={22} /></button>
      <div className="scroll">
        <div className="auth-in">
          <div className="auth-mark"><CapyMark size={54} stroke={2.6} /></div>
          <h1>{up ? t('auth.titleUp') : t('auth.title')}</h1>
          <p className="muted">{t('auth.sub')}</p>

          <button type="button" className="btn google" onClick={google}><GoogleG />{t('auth.google')}</button>
          <div className="or"><span>{t('auth.or')}</span></div>

          <form onSubmit={submit} className="auth-form">
            <label className="field"><Mail size={18} />
              <input type="email" inputMode="email" autoComplete="email" placeholder={t('auth.email')} value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label className="field"><Lock size={18} />
              <input type={show ? 'text' : 'password'} autoComplete={up ? 'new-password' : 'current-password'} placeholder={t('auth.password')} value={pw} onChange={(e) => setPw(e.target.value)} required />
              <button type="button" className="eye" onClick={() => setShow(!show)} aria-label="show">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </label>
            {!up && <button type="button" className="link right" onClick={forgot}>{t('auth.forgot')}</button>}
            {msg && <p className={`auth-msg ${msg.bad ? 'bad' : ''}`}>{msg.text}</p>}
            <button type="submit" className="btn primary block" disabled={busy}>{up ? t('auth.signup') : t('auth.login')}<span className="sq">{busy ? <Loader2 size={17} className="spin" /> : <ArrowRight size={17} />}</span></button>
          </form>

          <p className="auth-switch">{up ? t('auth.hasAcc') : t('auth.noAcc')} <button type="button" className="link" onClick={() => { setUp(!up); setMsg(null); }}>{up ? t('auth.toIn') : t('auth.toUp')}</button></p>
        </div>
      </div>
    </div>
  );
}
