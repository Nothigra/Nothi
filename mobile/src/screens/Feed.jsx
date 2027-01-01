/* The feed: one screen, one pack. Swipe for the next one, touch to try it. */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ArrowRight, ChevronUp, Heart, Share2, SlidersHorizontal, Star, Check, RotateCcw } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { WEBSITE } from '../lib/supa';
import { buildFeed } from '../lib/feed';
import { SOFTWARE, fetchProducts, fetchPurchases, onSale, previewOf, priceOf, swMark, text, thumbOf, useQuery, worksWith } from '../lib/data';
import { getPref, setPref } from '../lib/prefs';
import { share, tap } from '../lib/native';
import { CapyMark, Empty, Img, Marks, Price, Sheet } from '../components/ui';
import { Try } from '../components/Preview';
import Cloth from '../components/Cloth';
import { NiCart } from '../../../src/components/icons/NothiIcons';

const SEEN_MAX = 300;
const remember = (id) => setPref('seen', [id, ...getPref('seen', []).filter((x) => x !== id)].slice(0, SEEN_MAX));

/** My software: what the feed and the home put first. */
export function SetupSheet({ open, onClose }) {
  const { t } = useT();
  const { setup, setSetup } = useApp();
  return (
    <Sheet open={open} onClose={onClose} title={t('fd.setup')}
      footer={<button type="button" className="btn primary block" onClick={onClose}>{t('fd.setupOk')}</button>}>
      <p className="muted sheet-p">{t('fd.setupSub')}</p>
      <div className="wrap-chips">
        {SOFTWARE.map((s) => {
          const on = setup.includes(s);
          return <button key={s} type="button" aria-pressed={on} className={`chip ${on ? 'on' : ''}`} onClick={() => { tap(); setSetup(on ? setup.filter((x) => x !== s) : [...setup, s]); }}>{on && <Check size={14} />}{s}</button>;
        })}
      </div>
    </Sheet>
  );
}

const Slide = memo(function Slide({ p, active, first, onOpen }) {
  const nav = useNavigate();
  const { t, lang } = useT();
  const { isFav, toggleFav, inCart, toggleCart, say } = useApp();
  const [burst, setBurst] = useState(0);
  const last = useRef(0);
  const fav = isFav(p.id);
  const added = inCart(p.id);
  const title = text(p.title, lang);

  // two quick taps on the picture: favourite
  const onTap = () => {
    const now = Date.now();
    if (now - last.current < 300) { tap('Medium'); setBurst(now); if (!fav) toggleFav(p); last.current = 0; } else last.current = now;
  };
  return (
    <>
      <div className="fd-cloth" aria-hidden="true"><Cloth src={thumbOf(p)} x={0.07} y={0.2} dim={0.55} force={1.2} /></div>
      <div className={`stage is-${previewOf(p).kind}`} onClick={onTap}>
        <Try p={p} active={active} />
        {burst > 0 && <span className="stage-burst" key={burst}><Heart size={92} fill="currentColor" strokeWidth={0} /></span>}
        {onSale(p) && <span className="flag">−{Math.round((1 - priceOf(p) / p.price) * 100)}%</span>}
      </div>
      <div className="fd-info">
        <div className="pd-tags">
          <span className="pd-cat">{t(`cat.${p.category}`)}</span>
          {Number(p.rating) > 0 && <span className="pd-rate"><Star size={14} fill="currentColor" /><b>{Number(p.rating).toFixed(1)}</b> ({p.reviews_count || 0})</span>}
          <Marks p={p} />
        </div>
        <h2 className="clamp2">{title}</h2>
        <div className="fd-line">
          <p className="pd-by">{t('pd.by')} <button type="button" onClick={() => { tap(); nav(`/u/${p.seller_id}`); }}>{p.creator_username || 'nothi'}</button></p>
          <Price p={p} big />
        </div>
        <div className="fd-go">
          <button type="button" className={`icon-btn soft lg fav-btn ${fav ? 'fav-on' : ''}`} aria-pressed={fav} aria-label={fav ? t('p.unsaved') : t('fd.save')} onClick={() => { tap('Medium'); toggleFav(p); }}><Heart size={21} fill={fav ? 'currentColor' : 'none'} /></button>
          {priceOf(p) > 0 && (
            <button type="button" className={`icon-btn soft lg ${added ? 'on' : ''}`} aria-pressed={added} aria-label={added ? t('cart.remove') : t('cart.add')}
              onClick={() => { tap('Medium'); say(toggleCart(p) ? t('cart.added') : t('cart.removed')); }}>{added ? <Check size={21} /> : <NiCart size={21} />}</button>
          )}
          <button type="button" className="btn primary grow" onClick={() => onOpen(p)}>{t('fd.open')}<ArrowRight size={18} /></button>
        </div>
      </div>
      {first && <span className="fd-hint" aria-hidden="true"><ChevronUp size={20} />{t('fd.hint')}</span>}
    </>
  );
});

function End({ n, liked, onAgain }) {
  const nav = useNavigate();
  const { t } = useT();
  return (
    <div className="fd-end">
      <div className="fd-cloth" aria-hidden="true"><Cloth x={0.07} y={0.2} dim={0.55} force={1.2} /></div>
      <span className="capy-bob"><CapyMark size={72} stroke={2.4} /></span>
      <h2>{t('fd.end')}</h2>
      <p>{t(n === 1 ? 'fd.endSub1' : 'fd.endSub', { n })}</p>
      {liked.length > 0 && (
        <button type="button" className="fd-liked" onClick={() => { tap(); nav('/library?tab=saved'); }}>
          <span>{liked.slice(0, 3).map((p) => <Img key={p.id} src={thumbOf(p)} eager />)}</span><b>{t('fd.liked', { n: liked.length })}</b><ArrowRight size={18} />
        </button>
      )}
      <button type="button" className="btn primary" onClick={() => { tap(); nav('/explore'); }}>{t('tab.explore')}</button>
      <button type="button" className="btn ghost" onClick={onAgain}><RotateCcw size={17} />{t('fd.again')}</button>
    </div>
  );
}

const MODES = ['you', 'new', 'free'];

export default function Feed() {
  const nav = useNavigate();
  const here = useLocation().pathname === '/feed';
  const { t, lang } = useT();
  const { user, setup, favs, cartOpen, say } = useApp();
  const me = user?.id;
  const q = useQuery('products', fetchProducts);
  const buys = useQuery(`purchases:${me}`, () => fetchPurchases(me), { enabled: !!me });
  const [mode, setMode] = useState('you');
  const [round, setRound] = useState(1);
  const [cur, setCur] = useState(0);
  const [pick, setPick] = useState(false);
  const [hint, setHint] = useState(() => !getPref('feedHint', false));
  const box = useRef(null);

  // the order is decided once per visit (and per tab, software or "again"): it never moves under the finger
  const ready = !!q.data && (!me || !!buys.data || !!buys.error);
  const list = useMemo(() => {
    if (!ready) return [];
    const mine = (q.data || []).filter((p) => p.seller_id === me).map((p) => p.id);
    const opts = { exclude: [...mine, ...(buys.data || []).map((b) => b.product_id)], works: (p) => worksWith(p, setup), lively: (p) => previewOf(p).kind !== 'cover', seed: Math.floor(Date.now() / 864e5) + round };
    if (mode === 'you') return buildFeed(q.data, { ...opts, seen: getPref('seen', []) });
    const base = buildFeed(q.data, opts);
    return mode === 'free' ? base.filter((p) => priceOf(p) === 0) : [...base].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [ready, mode, setup, round]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { box.current?.scrollTo({ top: 0, behavior: 'instant' }); setCur(0); }, [list]);
  useEffect(() => {
    if (!here || !list[cur]) return undefined;
    const id = setTimeout(() => remember(list[cur].id), 900); // really looked at, not just flown over
    return () => clearTimeout(id);
  }, [here, cur, list]);

  const onScroll = (e) => {
    const n = Math.round(e.currentTarget.scrollTop / e.currentTarget.clientHeight);
    if (n !== cur) { setCur(n); tap(); if (hint) { setHint(false); setPref('feedHint', true); } }
  };
  // a short, slow swipe is enough: when the page starts falling back, send it on instead
  const hold = useRef(0);
  const onTouchStart = (e) => { const el = e.currentTarget; hold.current = Math.round(el.scrollTop / el.clientHeight); };
  const onTouchEnd = (e) => {
    const el = e.currentTarget; const at = el.scrollTop; const h = el.clientHeight;
    const gone = at - hold.current * h;
    if (Math.abs(gone) < h * 0.1) return;
    const dir = Math.sign(gone);
    setTimeout(() => { if ((el.scrollTop - at) * dir <= 0) el.scrollTo({ top: (hold.current + dir) * h, behavior: 'smooth' }); }, 50);
  };
  const open = useCallback((p) => { tap(); nav(`/p/${p.id}`); }, [nav]);
  const doShare = async () => { tap(); const p = list[cur]; if (await share({ title: text(p.title, lang), url: `${WEBSITE}/product/${p.id}` }) === 'copied') say(t('p.copied')); };
  const ids = new Set(list.map((p) => p.id));

  return (
    <div className="screen feed">
      <header className="fd-bar">
        <div className="seg mini">{MODES.map((m) => <button key={m} type="button" className={mode === m ? 'on' : ''} aria-pressed={mode === m} onClick={() => { tap(); setMode(m); }}>{t(`fd.${m}`)}</button>)}</div>
        <div className="fd-tools">
          {list[cur] && <button type="button" className="fd-setup" aria-label={t('fd.share')} onClick={doShare}><Share2 size={17} /></button>}
          <button type="button" className={`fd-setup ${setup.length ? 'on' : ''}`} onClick={() => { tap(); setPick(true); }} aria-label={t('fd.setup')}>
            {setup.length ? <span className="sw">{setup.slice(0, 2).map((s) => <i key={s}>{swMark(s)}</i>)}{setup.length > 2 && <i>+{setup.length - 2}</i>}</span> : <SlidersHorizontal size={18} />}
          </button>
        </div>
      </header>
      {!ready && !q.error ? <div className="fd-slide"><div className="stage sk" /><div className="fd-info"><div className="sk sk-line" /><div className="sk sk-line short" /></div></div>
        : q.error && !q.data ? <div className="fd-none"><Empty title={t('p.err')} sub={t('common.offline')} action={t('common.retry')} onAction={q.reload} /></div>
          : !list.length ? <div className="fd-none"><Empty title={t('fd.none')} sub={t('fd.noneSub')} action={t('tab.explore')} onAction={() => nav('/explore')} /></div>
            : (
              <div className="scroll fd-track" ref={box} onScroll={onScroll} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                {list.map((p, i) => (
                  <section key={p.id} className="fd-slide" aria-label={text(p.title, 'en')}>
                    {Math.abs(i - cur) <= 1 && <Slide p={p} active={here && !cartOpen && !pick && i === cur} first={i === 0 && hint && list.length > 1} onOpen={open} />}
                  </section>
                ))}
                <section className="fd-slide"><End n={list.length} liked={favs.filter((f) => ids.has(f.id))} onAgain={() => { tap(); setRound(round + 1); }} /></section>
              </div>
            )}
      <SetupSheet open={pick} onClose={() => setPick(false)} />
    </div>
  );
}
