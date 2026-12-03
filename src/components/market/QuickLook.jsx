import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { X, Plus, Check, Star, Download } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { getLocalizedString } from '../../utils/i18nHelpers';
import { getThumbnailUrl } from '../../utils/mediaHelpers';
import { MOCK_CREATORS } from '../../lib/seed';
import Cover from './Cover';
import { catLabel } from './cats';
import { swMark, swList } from './software';
import { QL_EVENT } from './quickLook';
import tx from '../../lib/tx';
import './QuickLook.css';

/**
 * Quick look: the video (or picture), what it is, what it works with and the price,
 * without leaving the list. Space or Esc closes, the page stays where it was.
 */
export default function QuickLook() {
  const { i18n, t } = useTranslation();
  const { formatPrice } = useCurrency();
  const { profile } = useAuth();
  const cart = useCart();
  const [p, setP] = useState(null);
  const [closing, setClosing] = useState(false);
  const panel = useRef(null);
  const lastFocus = useRef(null);

  useEffect(() => {
    const on = (e) => { lastFocus.current = document.activeElement; setClosing(false); setP(e.detail); };
    addEventListener(QL_EVENT, on);
    return () => removeEventListener(QL_EVENT, on);
  }, []);

  const close = () => {
    setClosing(true);
    setTimeout(() => { setP(null); setClosing(false); lastFocus.current?.focus?.(); }, 220);
  };

  useEffect(() => {
    if (!p) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    const key = (e) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', key);
    return () => { document.body.style.overflow = prev; removeEventListener('keydown', key); };
  }, [p]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return null;
  const lang = (i18n.language || 'en').split('-')[0];
  const title = getLocalizedString(p.title, lang);
  const desc = getLocalizedString(p.description, lang);
  const video = (p.media || []).find((m) => m.type === 'video' && m.url)?.url || p.video_url || null;
  const thumb = getThumbnailUrl(p);
  const price = Number(p.price) || 0;
  const now = Number(p.sale_price ?? p.salePrice ?? p.price) || 0;
  const by = p.creatorName || p.creator_username || MOCK_CREATORS.find((c) => c.id === (p.creator_id || p.seller_id))?.username || 'nothi';
  const sw = swList(p);
  const nRev = Number(p.reviews ?? p.reviews_count ?? 0);
  const mine = profile?.id && profile.id === (p.creator_id || p.seller_id);
  const inCart = cart?.isInCart?.(p.id);

  return createPortal(
    <div className={`ql${closing ? ' out' : ''}`} role="presentation">
      <div className="ql-scrim" onClick={close} aria-hidden="true" />
      <div className="ql-panel" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel}>
        <button type="button" className="ql-x" onClick={close} aria-label={tx('Close')}><X size={18} /></button>
        <div className="ql-media">
          {video ? (
            <video src={video} poster={thumb || undefined} autoPlay muted loop playsInline controls />
          ) : thumb ? (
            <img src={thumb} alt="" />
          ) : (
            <Cover category={p.category} seed={String(p.id)} />
          )}
        </div>
        <div className="ql-info">
          <small className="ql-k">{catLabel(t, p.category)}{nRev > 0 && <> · <Star size={12} fill="currentColor" strokeWidth={0} /> {Number(p.rating).toFixed(1)} ({nRev})</>}</small>
          <h2>{title}</h2>
          <Link to={`/creator/${by}`} className="ql-by" onClick={close}>{tx('by')} <b>{by}</b></Link>
          {desc && <p className="ql-desc">{desc}</p>}
          {sw.length > 0 && (
            <ul className="ql-sw" aria-label={tx('Works with')}>
              {sw.map((s) => <li key={s}><i>{swMark(s)}</i>{s}</li>)}
            </ul>
          )}
          <div className="ql-buy">
            <span className="ql-price">
              <b>{now === 0 ? tx('Free') : formatPrice(now)}</b>
              {now < price && <s>{formatPrice(price)}</s>}
            </span>
            <div className="ql-cta">
              {!mine && now > 0 && (
                <button type="button" className="btn btn-primary" onClick={() => (inCart ? cart.openCart() : cart.addItem(p))}>
                  {inCart ? <Check size={16} /> : <Plus size={16} />}{inCart ? tx('In your cart') : tx('Add to cart')}
                </button>
              )}
              {!mine && now === 0 && (
                <Link to={`/product/${p.id}`} state={{ product: p }} className="btn btn-primary" onClick={close}><Download size={16} />{tx('Download for free')}</Link>
              )}
              <Link to={`/product/${p.id}`} state={{ product: p }} className="btn btn-outline" onClick={close}>{tx('See the product')}</Link>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
