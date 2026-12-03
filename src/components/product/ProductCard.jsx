import { memo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Star, X, Rocket, Play, Heart, Plus, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MOCK_CREATORS } from '../../lib/seed';
import { getLocalizedString } from '../../utils/i18nHelpers';
import { getThumbnailUrl } from '../../utils/mediaHelpers';
import { useCurrency } from '../../context/CurrencyContext';
import { useAuth } from '../../context/AuthContext';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import Cover from '../market/Cover';
import { swMark, swList } from '../market/software';
import { NiEye } from '../icons/NothiIcons';
import { openQuickLook } from '../market/quickLook';
import ProBadge from '../common/ProBadge';
import tx from '../../lib/tx';
import './ProductCard.css';

// Asked once: only mouse devices get the hover video preview
const CAN_HOVER = typeof window !== 'undefined' && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
const NO_STYLE = {};

/**
 * A product in a list: the preview first, then title, creator and price.
 * Everything else (description, software, style) lives on the product page.
 *   size: 'md' (grids, rows) | 'lg' (the big first row of the home page)
 */
function ProductCard({ product, cardStyle = NO_STYLE, onRemove, size = 'md' }) {
  const { i18n } = useTranslation();
  const { formatPrice } = useCurrency();
  const { profile, isMockMode } = useAuth();
  const wish = useWishlist();
  const cart = useCart();
  const [imgError, setImgError] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  const lang = (i18n.language || 'en').split('-')[0];
  const title = getLocalizedString(product.title, lang);
  const previewVideo = (product.media || []).find((m) => m.type === 'video' && m.url)?.url || product.video_url || null;
  const thumb = getThumbnailUrl(product);

  const creatorName = product.creatorName
    || product.creator_username
    || MOCK_CREATORS.find((c) => c.id === product.creator_id)?.username
    || 'nothi';

  const reviewCount = Number(product.reviews ?? product.reviews_count ?? 0);
  const salePrice = product.salePrice ?? product.sale_price ?? null;
  const price = Number(product.price) || 0;
  const now = salePrice != null ? Number(salePrice) : price;
  const isFree = now === 0;
  const off = salePrice != null && price > 0 ? Math.round((1 - Number(salePrice) / price) * 100) : 0;

  const isOwner = profile?.id && profile.id === (product.creator_id || product.seller_id);
  const isBoosted = isMockMode
    ? (product.boost && new Date(product.boost.endDate) > new Date())
    : (product.boosted_until && new Date(product.boosted_until) > new Date()) || product.is_boosted;

  const saved = wish?.isInWishlist ? wish.isInWishlist(product.id) : false;
  const onHeart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    wish?.toggleWishlist?.(product);
  };

  const hoverable = previewVideo && CAN_HOVER;
  // moving the mouse across the picture scrubs the video, like a timeline
  const vid = useRef(null);
  const [scrub, setScrub] = useState(-1);
  const onScrub = (e) => {
    const v = vid.current;
    if (!v || !v.duration || !isFinite(v.duration)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    v.pause();
    v.currentTime = x * v.duration;
    setScrub(x);
  };
  // the picture grows into the product page (view transition)
  const media = useRef(null);
  const markHero = () => {
    document.querySelectorAll('.pc-media.vt').forEach((el) => el.classList.remove('vt'));
    media.current?.classList.add('vt');
  };
  const sw = swList(product);
  const inCart = cart?.isInCart ? cart.isInCart(product.id) : false;
  const canAdd = !isFree && !isOwner && !onRemove && cart?.addItem;
  const onAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (inCart) cart.openCart?.();
    else cart.addItem(product);
  };

  return (
    <article
      className={`pc pc-${size}${cardStyle && cardStyle.background ? ' pc-boxed' : ''}`}
      style={cardStyle || NO_STYLE}
      onMouseEnter={hoverable ? () => setPreviewing(true) : undefined}
      onMouseLeave={hoverable ? () => { setPreviewing(false); setVideoReady(false); setScrub(-1); } : undefined}
    >
      <div className="pc-top">
      <Link
        to={`/product/${product.id}`}
        state={{ product }}
        className="pc-media"
        aria-label={title}
        ref={media}
        viewTransition
        onClick={markHero}
        onMouseMove={hoverable && videoReady ? onScrub : undefined}
      >
        {thumb && !imgError ? (
          <img src={thumb} alt="" loading="lazy" decoding="async" onError={() => setImgError(true)} />
        ) : (
          <Cover category={product.category} seed={String(product.id)} />
        )}
        {previewing && (
          <video
            ref={vid}
            className={`pc-video${videoReady ? ' on' : ''}`}
            src={previewVideo}
            muted
            loop
            playsInline
            autoPlay
            preload="metadata"
            onPlaying={() => setVideoReady(true)}
          />
        )}

        <span className="pc-flags">
          {isFree && <span className="pc-flag free">{tx('Free')}</span>}
          {off > 0 && <span className="pc-flag sale">−{off}%</span>}
          {isOwner && isBoosted && <span className="pc-flag"><Rocket size={11} /> {tx('Boosted')}</span>}
        </span>
        {sw.length > 0 && (
          <span className="pc-sw" aria-label={sw.join(', ')}>
            {sw.slice(0, 3).map((s) => <i key={s} title={s}>{swMark(s)}</i>)}
            {sw.length > 3 && <i title={sw.slice(3).join(', ')}>+{sw.length - 3}</i>}
          </span>
        )}
        {scrub >= 0 && <span className="pc-scrub" style={{ '--x': scrub }} aria-hidden="true" />}
        {previewVideo && !previewing && (
          <span className="pc-play" aria-label={tx('Has a video preview')}><Play size={10} fill="currentColor" /></span>
        )}
      </Link>

      <button
        type="button"
        className="pc-ql"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); openQuickLook(product); }}
        title={tx('Quick look')}
        aria-label={tx('Quick look')}
      >
        <NiEye size={16} />
        <span>{tx('Quick look')}</span>
      </button>

      {onRemove ? (
        <button
          type="button"
          className="pc-act"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onRemove(product.id); }}
          title={tx('Remove')}
          aria-label={tx('Remove')}
        >
          <X size={15} strokeWidth={2.2} />
        </button>
      ) : wish?.toggleWishlist && !isOwner ? (
        <button
          type="button"
          className={`pc-act${saved ? ' on' : ''}`}
          onClick={onHeart}
          aria-pressed={saved}
          title={saved ? tx('Remove from favorites') : tx('Add to favorites')}
          aria-label={saved ? tx('Remove from favorites') : tx('Add to favorites')}
        >
          <Heart size={15} strokeWidth={2} fill={saved ? 'currentColor' : 'none'} />
        </button>
      ) : null}
      </div>

      <div className="pc-body">
        <Link to={`/product/${product.id}`} state={{ product }} className="pc-title" title={title} viewTransition onClick={markHero}>{title}</Link>
        <div className="pc-row">
          <Link to={`/creator/${creatorName}`} className="pc-by">
            <span className="pc-av">
              {product.creator_avatar ? <img src={product.creator_avatar} alt="" /> : creatorName.charAt(0).toUpperCase()}
            </span>
            <span className="pc-name">{creatorName}</span>
            {product.creator_is_pro && <ProBadge size={13} />}
          </Link>
          {reviewCount > 0 && (
            <span className="pc-rate" title={tx('{{n}} reviews', { n: reviewCount })}>
              <Star size={11} fill="currentColor" strokeWidth={0} />
              {Number(product.rating).toFixed(1)}
            </span>
          )}
          <span className="pc-price">
            <b>{isFree ? tx('Free') : formatPrice(now)}</b>
          </span>
          {canAdd && (
            <button
              type="button"
              className={`pc-add${inCart ? ' on' : ''}`}
              onClick={onAdd}
              title={inCart ? tx('In your cart') : tx('Add to cart')}
              aria-label={inCart ? tx('In your cart') : tx('Add to cart')}
            >
              {inCart ? <Check key="c" size={15} strokeWidth={2.4} /> : <Plus key="p" size={16} strokeWidth={2.2} />}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// Cards are re-used as-is while their product has not changed (long lists stay cheap)
export default memo(ProductCard);
