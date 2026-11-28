/* Nothi v2 screens in the app: notification choices, seller space, ideas, orders. */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Moon, Radio, Volume2, VolumeX, ChevronUp, Plus, ExternalLink, Store, LayoutDashboard, Briefcase } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { WEBSITE } from '../lib/supa';
import { openUrl, tap } from '../lib/native';
import { getPref, setPref } from '../lib/prefs';
import { NOTIF_DEFAULTS, loadNotifPrefs, saveNotifPrefs, enablePush, sellerPulse, onNewSale, listIdeas, myVotes, vote, postIdea, listOrders } from '../lib/v2';
import { CapyMark, Empty, Screen } from '../components/ui';

const GROUPS = [['push', ['sales', 'messages', 'orders', 'follows', 'price_drops', 'updates', 'ideas']], ['sound', ['sounds', 'live_sound']], ['email', ['email_receipts', 'email_weekly']]];
const eur = (c, lang) => new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR' }).format((c || 0) / 100);
const flag = (cc) => (cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 127397 + c.charCodeAt(0))) : '🌍');

function Toggles({ prefs, onFlip }) {
  const { t } = useT();
  return GROUPS.map(([g, keys]) => (
    <div key={g}>
      <h4 className="group-h">{t(`n.g.${g}`)}</h4>
      <div className="group">
        {keys.map((k) => (
          <label key={k} className="item toggle-row">
            <span className="item-l"><b>{t(`n.k.${k}`)}</b></span>
            <span className={`switch ${prefs[k] !== false ? 'on' : ''}`}>
              <input type="checkbox" checked={prefs[k] !== false} onChange={() => onFlip(k)} /><i />
            </span>
          </label>
        ))}
      </div>
    </div>
  ));
}

/** Asked once per account, right after signing up or signing in on the phone. Everything ticked. */
export function NotifAsk({ onDone }) {
  const { t, lang } = useT();
  const { user } = useApp();
  const [prefs, setPrefs] = useState(NOTIF_DEFAULTS);
  const done = async () => {
    tap();
    setPref(`notifAsked:${user.id}`, true);
    try { await saveNotifPrefs(prefs, lang); } catch { /* saved next time */ }
    const anyPush = GROUPS[0][1].some((k) => prefs[k]);
    if (anyPush) enablePush().catch(() => {});
    onDone();
  };
  return (
    <div className="notif-ask">
      <div className="scroll">
        <div className="notif-ask-head">
          <span className="capy-bob"><CapyMark size={56} stroke={2.6} /></span>
          <h1>{t('n.askTitle')}</h1>
          <p>{t('n.askSub')}</p>
        </div>
        <Toggles prefs={prefs} onFlip={(k) => setPrefs((p) => ({ ...p, [k]: !p[k] }))} />
        <div style={{ height: 110 }} />
      </div>
      <div className="notif-ask-foot"><button type="button" className="btn primary block" onClick={done}>{t('n.ok')}</button></div>
    </div>
  );
}

export function useNeedsNotifAsk() {
  const { user } = useApp();
  const [need, setNeed] = useState(false);
  useEffect(() => {
    if (!user) { setNeed(false); return; }
    if (getPref(`notifAsked:${user.id}`, false)) { setNeed(false); enablePush().catch(() => {}); return; }
    loadNotifPrefs(user.id).then(({ setAt }) => { if (setAt) setPref(`notifAsked:${user.id}`, true); setNeed(!setAt); });
  }, [user]);
  return [need, () => setNeed(false)];
}

export function NotifSettings() {
  const { t, lang } = useT();
  const { user, say } = useApp();
  const [prefs, setPrefs] = useState(NOTIF_DEFAULTS);
  useEffect(() => { loadNotifPrefs(user?.id).then((x) => setPrefs(x.prefs)); }, [user?.id]);
  const flip = async (k) => {
    const next = { ...prefs, [k]: !prefs[k] };
    setPrefs(next); tap();
    try { await saveNotifPrefs({ [k]: next[k] }, lang); say('✓'); } catch { setPrefs(prefs); }
  };
  return <Screen title={t('v2.notifs')} back><Toggles prefs={prefs} onFlip={flip} /></Screen>;
}

function ding() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [[880, 0], [1320, 0.11]].forEach(([f, d]) => {
      const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + d); g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d + 0.5); o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.55);
    });
  } catch { /* no sound */ }
}

export function Seller() {
  const { t, lang } = useT();
  const { user } = useApp();
  const me = user?.id;
  const [d, setD] = useState(null);
  const [bump, setBump] = useState(0);
  const [sound, setSound] = useState(() => getPref('liveSound', true));
  const load = () => sellerPulse(me).then(setD);
  useEffect(() => { if (me) load(); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onNewSale(me, (s) => {
    setD((x) => x && ({ ...x, today: { count: x.today.count + 1, cents: x.today.cents + (s.amount_cents || 0) }, recent: [{ id: Date.now(), title: s.title, cents: s.amount_cents, country: s.country, at: new Date().toISOString() }, ...x.recent] }));
    setBump((b) => b + 1);
    if (getPref('liveSound', true)) ding();
  }), [me]);
  const title = (x) => (typeof x === 'string' ? x : x?.[lang] || x?.en || x?.fr || '');
  const night = d?.away && (() => { const h = new Date(d.away.since).getHours(); return h >= 21 || h < 7 || Date.now() - new Date(d.away.since) > 6 * 3600000; })();
  return (
    <Screen title={t('s.title')} back onRefresh={load}>
      {d?.away && (
        <div className="s-away">
          <span className="s-away-ic"><Moon size={20} /></span>
          <div className="grow">
            <small>{night ? t('s.sleeping') : t('s.since')}</small>
            <b>{eur(d.away.earned_cents, lang)}</b>
            <span>{t('s.line', { n: d.away.sales, top: title(d.away.top_product) || '—' })}</span>
          </div>
          <span className="s-flags">{(d.away.countries || []).slice(0, 4).map(flag).join('')}</span>
        </div>
      )}
      <div className={`s-live ${bump ? 'bump' : ''}`} key={bump}>
        <span className="s-dot"><Radio size={13} /> {t('s.live')}</span>
        <div className="s-nums"><b>{d?.today.count ?? '–'}</b><small>{t('s.today')}</small><b>{eur(d?.today.cents, lang)}</b><small>{t('s.earned')}</small></div>
        <button type="button" className="icon-btn soft" aria-label={t('s.sound')} aria-pressed={sound} onClick={() => { const v = !sound; setSound(v); setPref('liveSound', v); if (v) ding(); }}>
          {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
        </button>
      </div>
      <h4 className="group-h">{t('s.recent')}</h4>
      {d?.recent?.length ? (
        <div className="group">
          {d.recent.map((r) => (
            <div key={r.id} className="item static">
              <span className="item-ic">{flag(r.country)}</span>
              <span className="item-l"><b className="clamp1">{title(r.title)}</b><small>{new Date(r.at).toLocaleString(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></span>
              <b className="s-plus">+{eur(r.cents, lang)}</b>
            </div>
          ))}
        </div>
      ) : <p className="muted pad">{t('s.none')}</p>}
      <div className="group">
        <button type="button" className="item" onClick={() => openUrl(`${WEBSITE}/dashboard/upload`)}><span className="item-ic"><Store size={19} /></span><span className="item-l"><b>{t('s.publish')}</b><small>{t('s.publishSub')}</small></span><ExternalLink size={16} className="muted" /></button>
        <button type="button" className="item" onClick={() => openUrl(`${WEBSITE}/dashboard`)}><span className="item-ic"><LayoutDashboard size={19} /></span><span className="item-l"><b>{t('s.dash')}</b></span><ExternalLink size={16} className="muted" /></button>
      </div>
    </Screen>
  );
}

export function Ideas() {
  const { t } = useT();
  const nav = useNavigate();
  const { user, say } = useApp();
  const me = user?.id;
  const [rows, setRows] = useState(null);
  const [votes, setVotes] = useState(new Set());
  const [text, setText] = useState('');
  const load = () => listIdeas().then(setRows);
  useEffect(() => { load(); if (me) myVotes(me).then(setVotes); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = async (i) => {
    if (!me) { nav('/auth'); return; }
    tap();
    const on = !votes.has(i.id);
    const v = new Set(votes); on ? v.add(i.id) : v.delete(i.id); setVotes(v);
    setRows((l) => l.map((x) => (x.id === i.id ? { ...x, vote_count: x.vote_count + (on ? 1 : -1) } : x)));
    try { await vote(me, i.id, on); } catch { load(); }
  };
  const post = async () => {
    if (!me) { nav('/auth'); return; }
    if (text.trim().length < 4) return;
    try { await postIdea(me, text.trim(), 'app'); setText(''); say(t('i.posted')); load(); } catch { say(t('p.err')); }
  };
  return (
    <Screen title={t('i.title')} back onRefresh={load}>
      <p className="muted pad">{t('i.sub')}</p>
      <form className="idea-new" onSubmit={(e) => { e.preventDefault(); post(); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('i.ph')} maxLength={80} />
        <button type="submit" className="btn primary sm"><Plus size={16} />{t('i.new')}</button>
      </form>
      <div className="group">
        {(rows || []).map((i) => (
          <div key={i.id} className="item static idea-item">
            <button type="button" className={`idea-v ${votes.has(i.id) ? 'on' : ''}`} onClick={() => toggle(i)} aria-pressed={votes.has(i.id)}>
              <ChevronUp size={17} strokeWidth={2.6} /><b>{i.vote_count}</b>
            </button>
            <span className="item-l"><b>{i.title}</b>{i.status !== 'proposed' && <small className={`st st-${i.status}`}>{t(`i.st.${i.status}`)}</small>}</span>
          </div>
        ))}
      </div>
    </Screen>
  );
}

export function Orders() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const [rows, setRows] = useState(null);
  const load = () => listOrders().then(setRows);
  useEffect(() => { load(); }, []);
  return (
    <Screen title={t('o.title')} back onRefresh={load}>
      {rows && !rows.length ? <Empty icon={<Briefcase size={32} />} title={t('o.empty')} sub={t('o.emptySub')} action={t('tab.home')} onAction={() => nav('/')} /> : (
        <div className="group">
          {(rows || []).map((o) => (
            <button key={o.id} type="button" className="item" onClick={() => openUrl(`${WEBSITE}/dashboard/orders/${o.id}`)}>
              <span className="item-l"><b className="clamp1">{o.title}</b><small>{t(`o.${o.role}`)} · {o.package_name} · {eur(o.price_cents, lang)}</small></span>
              <small className={`st st-${o.status}`}>{t(`o.st.${o.status}`)}</small>
            </button>
          ))}
        </div>
      )}
    </Screen>
  );
}

export function useServices() {
  const [rows, setRows] = useState([]);
  useEffect(() => { import('../lib/v2').then((m) => m.listServices()).then(setRows).catch(() => {}); }, []);
  return useMemo(() => rows, [rows]);
}
