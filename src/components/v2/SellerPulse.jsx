/* Seller dashboard, top: "Sold while you were sleeping", the live sales counter
   (with an optional little sound) and the first-sale celebration. */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Moon, Radio, Volume2, VolumeX, Share2, Download, Sparkles } from 'lucide-react';
import { supabase, isMockMode } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import useS from '../../lib/useS';
import LivingCapy from '../capy/LivingCapy';
import Modal from './Modal';
import { sellerSinceLastVisit, markDashboardSeen, subscribeNotifications, saveNotifPrefs, markFirstSaleSeen, listNotifications } from '../../api/v2Api';
import { makeShareCard } from './shareCard';
import './SellerPulse.css';

const flag = (cc) => (cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 127397 + c.charCodeAt(0))) : '🌍');
const eur = (cents, lang) => new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR' }).format((cents || 0) / 100);

// A soft two-note "ding" (no file to download)
function ding() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    [[880, 0], [1320, 0.11]].forEach(([f, t]) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.5);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.55);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch { /* no sound available */ }
}

export default function SellerPulse() {
  const s = useS();
  const { profile, updateProfile } = useAuth();
  const [away, setAway] = useState(null);
  const [today, setToday] = useState({ count: 0, cents: 0 });
  const [pulse, setPulse] = useState(0);
  const [sound, setSound] = useState(profile?.notif_prefs?.live_sound !== false && profile?.notif_prefs?.sounds !== false);
  const [firstSale, setFirstSale] = useState(null);
  const soundRef = useRef(sound); soundRef.current = sound;

  useEffect(() => {
    if (!profile?.id) return undefined;
    sellerSinceLastVisit().then((x) => setAway(x && x.sales + x.free_claims > 0 ? x : null));
    const t = setTimeout(() => markDashboardSeen(), 4000);
    // today's sales
    (async () => {
      if (isMockMode) { setToday({ count: 4, cents: 3420 }); return; }
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const { data } = await supabase.from('purchases').select('seller_amount_cents').eq('seller_id', profile.id)
        .eq('status', 'completed').eq('is_free', false).gte('purchased_at', start.toISOString());
      setToday({ count: data?.length || 0, cents: (data || []).reduce((a, r) => a + (r.seller_amount_cents || 0), 0) });
    })();
    // first sale not celebrated yet?
    if (!profile.first_sale_seen) {
      listNotifications(30).then((rows) => {
        const f = rows.find((n) => n.kind === 'sale' && n.data?.first);
        if (f) setFirstSale(f.data);
      });
    }
    const off = subscribeNotifications(profile.id, (n) => {
      if (n.category !== 'sales' || n.kind !== 'sale') return;
      setToday((x) => ({ count: x.count + 1, cents: x.cents + (n.data?.amount_cents || 0) }));
      setPulse((p) => p + 1);
      if (soundRef.current) ding();
      if (n.data?.first) setFirstSale(n.data);
    });
    return () => { clearTimeout(t); off(); };
  }, [profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSound = async () => {
    const next = !sound; setSound(next);
    if (next) ding();
    try { if (isMockMode) updateProfile({ notif_prefs: { ...(profile.notif_prefs || {}), live_sound: next } }); else await saveNotifPrefs({ live_sound: next }); } catch { /* ignore */ }
  };
  const nightly = away && (() => { const h = new Date(away.since).getHours(); return h >= 21 || h < 7 || (Date.now() - new Date(away.since)) > 6 * 3600000; })();

  return (
    <div className="spulse">
      {away && (
        <div className="spulse-away">
          <div className="spulse-away-icon">{nightly ? <Moon size={20} /> : <Sparkles size={20} />}</div>
          <div className="spulse-away-main">
            <span className="spulse-kicker">{nightly ? s('pulse.whileSleeping') : s('pulse.sinceVisit')}</span>
            <b className="spulse-big">{eur(away.earned_cents, s.lang)}</b>
            <span>{s('pulse.awayLine', { n: away.sales, top: away.top_product || '—' })}</span>
          </div>
          {away.countries?.length > 0 && <div className="spulse-flags" title={away.countries.join(', ')}>{away.countries.slice(0, 6).map((c) => <span key={c}>{flag(c)}</span>)}</div>}
        </div>
      )}
      <div className={`spulse-live ${pulse ? 'bump' : ''}`} key={pulse}>
        <span className="spulse-dot"><Radio size={14} /> {s('pulse.live')}</span>
        <div className="spulse-live-nums">
          <b>{today.count}</b><span>{s('pulse.salesToday')}</span>
          <b>{eur(today.cents, s.lang)}</b><span>{s('pulse.earnedToday')}</span>
        </div>
        <button className="btn-icon" onClick={toggleSound} aria-pressed={sound} title={sound ? s('pulse.soundOn') : s('pulse.soundOff')}>
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </div>
      {firstSale && <FirstSale data={firstSale} onClose={() => { setFirstSale(null); markFirstSaleSeen(); if (isMockMode) updateProfile({ first_sale_seen: true }); }} />}
    </div>
  );
}

function FirstSale({ data, onClose }) {
  const s = useS();
  const { profile } = useAuth();
  const [img, setImg] = useState(null);
  useEffect(() => { makeShareCard({ kind: 'first', title: s('pulse.cardTitle'), line: data.title, user: profile?.username }).then(setImg); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const share = async () => {
    try {
      const blob = await (await fetch(img)).blob();
      const file = new File([blob], 'nothi-premiere-vente.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: s('pulse.shareText') }); return; }
    } catch { /* fall back to download */ }
    const a = document.createElement('a'); a.href = img; a.download = 'nothi-premiere-vente.png'; a.click();
  };
  return (
    <Modal title={s('pulse.firstTitle')} onClose={onClose} width={440} footer={<>
      <button className="btn btn-outline" onClick={onClose}>{s('common.close')}</button>
      <button className="btn btn-primary" onClick={share} disabled={!img}><Share2 size={16} /> {s('pulse.share')}</button></>}>
      <div className="v2-center">
        <LivingCapy mood="happy" size={88} />
        <p>{s('pulse.firstText', { title: data.title })}</p>
        {img && <img src={img} alt="" className="spulse-card" />}
        <a href={img || '#'} download="nothi-premiere-vente.png" className="v2-muted" style={{ fontSize: 12.5 }}><Download size={12} /> {s('pulse.download')}</a>
        <Link to="/dashboard/promo" className="v2-muted" style={{ fontSize: 12.5, textDecoration: 'underline' }} onClick={onClose}>{s('pulse.nextStep')}</Link>
      </div>
    </Modal>
  );
}
