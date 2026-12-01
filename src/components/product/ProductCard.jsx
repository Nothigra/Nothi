import { memo, useState } from 'react';
import { Link } from 'react-router';
import { 
  Star, 
  Sliders, 
  MoveRight, 
  Palette, 
  Layers, 
  Music, 
  FolderOpen, 
  Package, 
  Wand2, 
  LayoutTemplate,
  Image as ImageIcon,
  X,
  Rocket, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MOCK_CREATORS, softwareLabels } from '../../lib/seed';
import { getLocalizedString } from '../../utils/i18nHelpers';
import { getThumbnailUrl } from '../../utils/mediaHelpers';
import AvatarFrame from '../common/AvatarFrame';
import { useCurrency } from '../../context/CurrencyContext';
import { useAuth } from '../../context/AuthContext';
import './ProductCard.css';

import ProBadge from '../common/ProBadge';
import tx from '../../lib/tx';
const CAT_STYLES = {
  'presets': { var: '--cat-presets', Icon: Sliders },
  'transitions': { var: '--cat-transitions', Icon: MoveRight },
  'luts': { var: '--cat-luts', Icon: Palette },
  'overlays': { var: '--cat-overlays', Icon: Layers },
  'sfx': { var: '--cat-sfx', Icon: Music },
  'project-files': { var: '--cat-project-files', Icon: FolderOpen },
  'editing-packs': { var: '--cat-editing-packs', Icon: Package },
  'motion-graphics': { var: '--cat-motion-graphics', Icon: Wand2 },
  'templates': { var: '--cat-templates', Icon: LayoutTemplate },
  // current category ids (lib/seed CATEGORIES)
  'packs': { var: '--cat-editing-packs', Icon: Package },
  'effects': { var: '--cat-motion-graphics', Icon: Wand2 },
  'projects': { var: '--cat-project-files', Icon: FolderOpen },
  'scripts': { var: '--cat-presets', Icon: Sliders },
};

// Asked once: only mouse devices get the hover video preview
const CAN_HOVER = typeof window !== 'undefined' && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
const NO_STYLE = {};

function ProductCard({ product, cardStyle = NO_STYLE, onRemove }) {
  const { t, i18n } = useTranslation();
  const { formatPrice } = useCurrency();
  const { profile, isMockMode } = useAuth();
  const [imgError, setImgError] = useState(false);
  // Video preview on hover (mouse devices only — never auto-loads video on phones)
  const [previewing, setPreviewing] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const previewVideo = (product.media || []).find(m => m.type === 'video' && m.url)?.url || product.video_url || null;
  const canHover = CAN_HOVER;
  
  const catKey = product.category.toLowerCase().replace(' ', '-');
  const catStyle = CAT_STYLES[catKey] || { var: '--color-text-secondary', Icon: ImageIcon };
  const CategoryIcon = catStyle.Icon;
  
  const localizedTitle = getLocalizedString(product.title, (i18n.language || 'en').split('-')[0]);
  const localizedDesc = getLocalizedString(product.description, (i18n.language || 'en').split('-')[0]);

  // Resolve creator name: use provided creatorName, or look up from creator_id
  const creatorName = product.creatorName 
    || product.creator_username
    || MOCK_CREATORS.find(c => c.id === product.creator_id)?.username 
    || 'Unknown';
  
  // Handle both field name conventions (camelCase from enriched data, snake_case from mock data)
  const reviewCount = product.reviews ?? product.reviews_count ?? 0;
  const salePrice = product.salePrice ?? product.sale_price ?? null;

  const isOwner = profile?.id === (product.creator_id || product.seller_id);
  
  const isBoosted = isMockMode
    ? (product.boost && new Date(product.boost.endDate) > new Date())
    : (product.boosted_until && new Date(product.boosted_until) > new Date()) || product.is_boosted;

  const thumbnailUrl = getThumbnailUrl(product);

  return (
    <div
      className="product-card"
      style={cardStyle}
      onMouseEnter={previewVideo && canHover ? () => setPreviewing(true) : undefined}
      onMouseLeave={previewVideo && canHover ? () => { setPreviewing(false); setVideoReady(false); } : undefined}
    >
      <Link 
        to={`/product/${product.id}`} 
        state={{ product: product }}
        className="product-card-link-overlay" 
        aria-label={`View ${localizedTitle}`}
      />
      <div className="product-thumbnail relative">
        {onRemove && (
          <button 
            className="absolute top-sm right-sm w-8 h-8 rounded-full bg-bg-card flex items-center justify-center shadow-md hover:bg-red-50 text-red-500 transition-colors border border-border z-10"
            onClick={(e) => { 
              e.preventDefault(); 
              e.stopPropagation(); 
              onRemove(product.id); 
            }}
            title="Remove"
            aria-label="Remove"
          >
            <X size={14} strokeWidth={2.5} />
          </button>
        )}
        {isOwner && isBoosted && (
          <div 
            className="absolute top-sm left-sm bg-accent px-[8px] py-[2px] rounded-full text-[10px] font-bold uppercase tracking-wider shadow-md flex items-center gap-[4px] z-10"
            style={{ color: 'var(--color-accent-text)' }}
          >
            <Rocket size={10} /> Boosted
          </div>
        )}
        {thumbnailUrl && !imgError ? (
          <img 
            src={thumbnailUrl} 
            alt={localizedTitle} 
            className="thumbnail-img" 
            loading="lazy"
            decoding="async"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="thumbnail-fallback">
            <CategoryIcon size={40} className="fallback-icon" />
          </div>
        )}
        {previewing && (
          <video
            className={`thumbnail-video ${videoReady ? 'ready' : ''}`}
            src={previewVideo}
            muted
            loop
            playsInline
            autoPlay
            preload="metadata"
            onPlaying={() => setVideoReady(true)}
          />
        )}
        {previewVideo && !previewing && (
          <span className="video-badge" aria-label={tx('Has a video preview')}><Play size={11} fill="currentColor" /></span>
        )}
        <div className="category-badge">
          {t(`categories.${catKey}`, { defaultValue: product.category })}
        </div>
      </div>
      
      <div className="product-content">
        <Link to={`/creator/${creatorName}`} className="product-creator">
          <AvatarFrame 
            imageUrl={product.creator_avatar} 
            level={Number(product.creator_level) || undefined}
            size="sm" 
            fallbackLetter={creatorName.charAt(0).toUpperCase()} 
          />
          <span className="creator-name">{creatorName}</span>
          {product.creator_is_pro && <ProBadge size={14} />}
        </Link>
        
        <h3 className="product-title" title={localizedTitle}>
          {localizedTitle}
        </h3>
        
        {localizedDesc && (
          <p className="product-description line-clamp-2 text-sm text-secondary mt-xs mb-sm" title={localizedDesc} style={{ color: 'var(--card-desc-color, var(--color-text-secondary))' }}>
            {localizedDesc}
          </p>
        )}
        

        
        <div className="product-software">
          {product.software && softwareLabels(product.software).slice(0, 3).map((soft, index) => (
            <span key={index} className="software-tag">
              {soft}
            </span>
          ))}
          {product.software && product.software.length > 3 && (
            <span className="software-tag fallback-tag">+{product.software.length - 3}</span>
          )}
        </div>
        
        <div className="product-footer">
          <div className="product-price-wrap">
            {salePrice ? (
              <>
                <span className="price-old">{formatPrice(product.price)}</span>
                <span className="price-current">{formatPrice(salePrice)}</span>
              </>
            ) : (
              <span className="price-current">{Number(product.price) === 0 ? t('common.free', { defaultValue: 'Free' }) : formatPrice(product.price)}</span>
            )}
          </div>
          {reviewCount > 0 ? (
            <div className="product-rating">
              <Star size={12} fill="currentColor" className="star-icon" />
              <span>{Number(product.rating).toFixed(1)}</span>
              <span className="review-count">({reviewCount})</span>
            </div>
          ) : (
            <span className="product-new">{tx('New')}</span>
          )}
        </div>
      </div>
    </div>
  );
}

// Cards are re-used as-is while their product has not changed (long lists stay cheap)
export default memo(ProductCard);
