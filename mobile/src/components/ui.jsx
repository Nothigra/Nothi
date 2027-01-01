import { createPortal } from 'react-dom';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronLeft, Heart, ArrowRight, Check, Play, Plus, SquareSplitHorizontal } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { money, onSale, previewOf, priceOf, swMark, text, thumbOf } from '../lib/data';
import { tap } from '../lib/native';
import { goBack } from '../lib/back';

export function CapyMark({ size = 28, stroke = 3, className = '' }) {
  return (
    <svg viewBox="8 16 64 52" width={size} height={size * 0.81} className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 61C15 47 21 36 27.5 29.5C25.5 26 27 21.5 30.8 20.5C33.5 19.8 35.6 21.5 36 24C46 24 57 26.5 63 31.5C67 35 68.5 38.5 68 42.5C67.5 47.5 64.5 51 59.5 52L52 52.5C46.5 53 43.5 57.5 43.8 63.8" />
        <path d="M63.4 40.1L66 40.7" />
      </g>
      <ellipse cx="47.2" cy="34.5" rx="2.3" ry="1.4" fill="currentColor" />
    </svg>
  );
}

/** Screens that slide in load their pictures at once (lazy loading misses images that appear mid-slide). */
export const EagerImages = createContext(false);

/** Image that fades in over a shimmer; shows the capy mark if missing. */
export function Img({ src, alt = '', className = '', eager = false }) {
  const forceEager = useContext(EagerImages);
  const [st, setSt] = useState({ src, ok: false, bad: !src });
  // new picture → start again (done while rendering, so a picture that is already loaded is never hidden)
  if (st.src !== src) setSt({ src, ok: false, bad: !src });
  const ok = st.src === src && st.ok;
  const bad = st.src === src ? st.bad : !src;
  return (
    <div className={`img ${ok ? 'is-ok' : ''} ${className}`}>
      {!bad && (
        <img src={src} alt={alt} loading={eager || forceEager ? 'eager' : 'lazy'} decoding="async" draggable="false"
          ref={(el) => { if (el && el.complete && el.naturalWidth && !ok) setSt({ src, ok: true, bad: false }); }}
          onLoad={() => setSt({ src, ok: true, bad: false })} onError={() => setSt({ src, ok: false, bad: true })} />
      )}
      {bad && <div className="img-none"><CapyMark size={34} stroke={2.5} /></div>}
    </div>
  );
}

export function Avatar({ src, name = '?', size = 36 }) {
  const [bad, setBad] = useState(!src);
  useEffect(() => setBad(!src), [src]);
  const letter = (name || '?').trim().charAt(0).toUpperCase();
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {bad ? letter : <img src={src} alt="" onError={() => setBad(true)} />}
    </span>
  );
}

export function Price({ p, big = false }) {
  const { t, lang } = useT();
  const v = priceOf(p);
  if (!v) return <span className={`price is-free ${big ? 'big' : ''}`}>{t('p.free')}</span>;
  return (
    <span className={`price ${big ? 'big' : ''}`}>
      {money(v, lang)}
      {onSale(p) && <s>{money(p.price, lang)}</s>}
    </span>
  );
}

export function FavButton({ p, className = '' }) {
  const { isFav, toggleFav, say } = useApp();
  const { t } = useT();
  const on = isFav(p.id);
  return (
    <button type="button" className={`fav ${on ? 'on' : ''} ${className}`} aria-label={on ? t('p.unsaved') : t('fd.save')} aria-pressed={on}
      onClick={(e) => { e.stopPropagation(); tap(on ? 'Light' : 'Medium'); const added = toggleFav(p); say(added ? t('p.saved') : t('p.unsaved')); }}>
      <Heart size={18} strokeWidth={2.2} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}

/** The software it works with, as small marks (Ae, Pr, Dv…). */
export function Marks({ p, n = 4 }) {
  const list = (p.software || []).filter((s) => s !== 'All');
  if (!list.length) return null;
  return <span className="sw">{list.slice(0, n).map((s) => <i key={s} title={s}>{swMark(s)}</i>)}{list.length > n && <i>+{list.length - n}</i>}</span>;
}

/** Two-column grid tile. */
export function Tile({ p }) {
  const nav = useNavigate();
  const { t, lang } = useT();
  const { user, inCart, toggleCart, say } = useApp();
  const added = inCart(p.id);
  const kind = previewOf(p).kind;
  const [peek, setPeek] = useState(false);
  const timer = useRef(null);
  const long = useRef(false);
  const start = () => { long.current = false; timer.current = setTimeout(() => { long.current = true; setPeek(true); }, 420); };
  const stop = () => clearTimeout(timer.current);
  return (
    <>
    <article className="tile" onClick={() => { if (long.current) { long.current = false; return; } tap(); nav(`/p/${p.id}`); }}
      onTouchStart={start} onTouchEnd={stop} onTouchMove={stop} onTouchCancel={stop}
      onContextMenu={(e) => { e.preventDefault(); stop(); long.current = true; setPeek(true); }}>
      <div className="tile-media">
        <Img src={thumbOf(p)} />
        {onSale(p) && <span className="tile-off">−{Math.round((1 - priceOf(p) / p.price) * 100)}%</span>}
        <FavButton p={p} />
        <Marks p={p} n={3} />
        {kind !== 'cover' && <i className="tile-kind" aria-hidden="true">{kind === 'compare' ? <SquareSplitHorizontal size={12} /> : <Play size={10} fill="currentColor" strokeWidth={0} />}</i>}
      </div>
      <div className="tile-body">
        <h3 className="clamp2">{text(p.title, lang)}</h3>
        <div className="tile-row">
          <span className="tile-by clamp1">{p.creator_username || 'nothi'}</span>
          <b>{priceOf(p) ? money(priceOf(p), lang) : t('p.free')}</b>
          {priceOf(p) > 0 && p.seller_id !== user?.id && (
            <button type="button" className={`tile-add ${added ? 'on' : ''}`} aria-pressed={added} aria-label={added ? t('cart.remove') : t('cart.add')}
              onClick={(e) => { e.stopPropagation(); tap('Medium'); say(toggleCart(p) ? t('cart.added') : t('cart.removed')); }}>{added ? <Check size={15} strokeWidth={2.4} /> : <Plus size={16} strokeWidth={2.2} />}</button>
          )}
        </div>
      </div>
    </article>
    {/* long press: a quick look, without leaving the list (no vibration) */}
    <Sheet open={peek} onClose={() => setPeek(false)}
      footer={<button type="button" className="btn primary block" onClick={() => { setPeek(false); nav(`/p/${p.id}`); }}>{t('pv.open')}<ArrowRight size={17} /></button>}>
      <div className="peek">
        <Img src={thumbOf(p)} className="peek-img" eager />
        <div className="peek-row"><h3>{text(p.title, lang)}</h3><FavButton p={p} className="inline" /></div>
        <div className="peek-row"><Price p={p} big />{p.creator_username && <span className="by">{p.creator_username}</span>}</div>
        {(p.software || []).length > 0 && <div className="peek-sw">{p.software.slice(0, 4).map((s) => <span key={s}>{s}</span>)}</div>}
      </div>
    </Sheet>
    </>
  );
}

/** Horizontal row card (library, search). */
export function Row({ p, right, onClick, sub }) {
  const nav = useNavigate();
  const { lang } = useT();
  return (
    <div className="row" role="button" tabIndex={0} onClick={onClick || (() => { tap(); nav(`/p/${p.id}`); })}>
      <Img src={thumbOf(p)} className="row-img" />
      <div className="row-body">
        <b className="clamp1">{text(p.title, lang)}</b>
        <small className="clamp1">{sub ?? p.creator_username}</small>
        {!right && <Price p={p} />}
      </div>
      {right}
    </div>
  );
}

export function TileSkeletons({ n = 4 }) {
  return (
    <div className="grid">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="tile sk-tile"><div className="sk sk-media" /><div className="sk sk-line" /><div className="sk sk-line short" /></div>
      ))}
    </div>
  );
}

export function Empty({ icon, title, sub, action, onAction }) {
  return (
    <div className="empty">
      <div className="empty-ic">{icon || <CapyMark size={44} stroke={2.4} />}</div>
      <h3>{title}</h3>
      {sub && <p>{sub}</p>}
      {action && <button type="button" className="btn primary" onClick={onAction}>{action}<ArrowRight size={17} /></button>}
    </div>
  );
}

/**
 * A scrolling screen: big title that shrinks into the top bar when you scroll,
 * and pull-down-to-refresh.
 */
export function Screen({ title, left, right, back = false, onRefresh, children, className = '', bare = false, scrollRef }) {
  const nav = useNavigate();
  const own = useRef(null);
  const ref = scrollRef || own;
  const [scrolled, setScrolled] = useState(false);
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const start = useRef(null);

  const onScroll = (e) => setScrolled(e.currentTarget.scrollTop > 28);
  const onTouchStart = (e) => { if (onRefresh && ref.current.scrollTop <= 0) start.current = e.touches[0].clientY; };
  const onTouchMove = (e) => {
    if (start.current == null || busy) return;
    const d = e.touches[0].clientY - start.current;
    if (d > 0 && ref.current.scrollTop <= 0) setPull(Math.min(110, d * 0.5));
    else if (d < 0) { start.current = null; setPull(0); }
  };
  const onTouchEnd = async () => {
    if (start.current == null) return;
    start.current = null;
    if (pull > 62) {
      tap('Medium');
      setBusy(true); setPull(56);
      try { await onRefresh(); } finally { setBusy(false); setPull(0); }
    } else setPull(0);
  };

  return (
    <div className={`screen ${className}`}>
      <header className={`bar ${scrolled || bare ? 'is-scrolled' : ''}`}>
        <div className="bar-side">
          {back && (
            <button type="button" className="icon-btn" aria-label="back" onClick={() => { tap(); goBack(nav); }}>
              <ChevronLeft size={24} />
            </button>
          )}
          {left}
        </div>
        <div className={`bar-title ${(scrolled && !left) || back ? 'show' : ''}`}>{title}</div>
        <div className="bar-side right">{right}</div>
      </header>
      <div className="scroll" ref={ref} onScroll={onScroll} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
        {onRefresh && (
          <div className={`ptr ${busy ? 'busy' : ''}`} style={{ height: pull, opacity: Math.min(1, pull / 50) }}>
            {/* the capybara glides on the ice while it refreshes */}
            <span className="ptr-capy" style={busy ? undefined : { transform: `translateX(${(pull - 55) * 0.9}px) rotate(${(pull - 55) / 6}deg)` }}>
              <CapyMark size={30} stroke={3} />
            </span>
            <span className="ptr-ice" />
          </div>
        )}
        {!back && title && <h1 className="big-title">{title}</h1>}
        {children}
        <div className="tab-space" />
      </div>
    </div>
  );
}

/** Bottom sheet with a grab handle; drag down or tap outside to close. */
export function Sheet({ open, onClose, title, children, footer }) {
  const { onBack } = useApp();
  const [dy, setDy] = useState(0);
  const y0 = useRef(null);
  useEffect(() => (open ? onBack(onClose) : undefined), [open, onBack, onClose]);
  if (!open) return null;
  // drawn at the top of the app, so it always covers the tab bar
  return createPortal(
    <div className="sheet-scrim" onClick={onClose}>
      <div className="sheet" style={{ transform: dy ? `translateY(${dy}px)` : undefined, transition: dy ? 'none' : undefined }}
        onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-grab"
          onTouchStart={(e) => { y0.current = e.touches[0].clientY; }}
          onTouchMove={(e) => { if (y0.current != null) setDy(Math.max(0, e.touches[0].clientY - y0.current)); }}
          onTouchEnd={() => { if (dy > 90) onClose(); setDy(0); y0.current = null; }}>
          <span />
        </div>
        {title && <h3 className="sheet-title">{title}</h3>}
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.querySelector('.app') || document.body,
  );
}

export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  return <div className="toast" key={toast.k} role="status">{toast.msg}</div>;
}
