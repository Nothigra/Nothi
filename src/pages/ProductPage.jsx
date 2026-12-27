import { useState, useEffect, useMemo, useRef } from 'react';
import { m as motion, AnimatePresence } from 'framer-motion';
import { useParams, Link, useNavigate, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import {
  Star, ShoppingCart, Check, Heart, ShieldCheck,
  Download, RefreshCw, MessageSquare,
  PlayCircle, UserPlus, CheckCircle2, Flag,
} from 'lucide-react';
import { getLocalizedString } from '../utils/i18nHelpers';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { useTheme } from '../context/ThemeContext';
import { useGamification } from '../context/GamificationContext';
import ReportModal from '../components/common/ReportModal';
import { MOCK_CREATORS, softwareLabels, styleLabels } from '../lib/seed';
import { getProductById, queryPublicProducts, createPurchase, checkHasPurchased, getReviews, submitReview, getUserReviewForProduct } from '../api/productApi';
import { detectTrafficSource, detectDeviceType } from '../utils/analyticsTracking';
import { supabase, isMockMode as supabaseMockMode } from '../lib/supabase';
import ProductRail from '../components/market/ProductRail';
import Cover from '../components/market/Cover';
import { catLabel } from '../components/market/cats';
import ProBadge from '../components/common/ProBadge';
import './ProductPage.css';
import ProductExtras, { MadeWithPack, PriceHistoryNote, PayWhatYouWant } from '../components/v2/ProductExtras';
import Textarea from '../components/ui/Textarea';
import { isNativeApp } from '../lib/native';
import { usePageTitle } from '../lib/pageTitle';
import { avatarFallback } from '../utils/helpers';
import { notify } from '../components/common/ConfirmHost';
import tx from '../lib/tx';
import { getThumbnailUrl } from '../utils/mediaHelpers';
import BackBar from '../components/nav/BackBar';
import Fabric from '../components/common/Fabric';
import { swMark } from '../components/market/software';

// the cloth behind the page takes the colour of the product; its fold passes on the left
const foldAt = (t, W) => [W * 0.07, 200];

export default function ProductPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme } = useTheme();
  const baseLang = (i18n.language || 'en').split('-')[0];
  const { user, profile, isMockMode, followCreator, unfollowCreator, updateProfile } = useAuth();
  const { refreshState } = useGamification();
  const { currency, formatPrice, formatEur, isConverted } = useCurrency();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { addItem, openCart } = useCart();
  
  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US').format(num || 0);
  };
  
  const [activeMedia, setActiveMedia] = useState(0);

  const getInitialProduct = () => {
    const p = location.state?.product;
    if (!p) return null;
    if (!p.id || !p.title || typeof p.price === 'undefined') {
      console.warn("ProductPage resiliency fix triggered: incomplete location.state.product passed. Forcing fresh fetch.", p);
      return null;
    }
    return p;
  };

  const initialProduct = getInitialProduct();
  const [rawProduct, setRawProduct] = useState(initialProduct);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [pwyw, setPwyw] = useState(null); // pay what you want: the price the buyer picked
  const [loading, setLoading] = useState(!initialProduct);
  const [isDownloading, setIsDownloading] = useState(false);
  const [hasPurchased, setHasPurchased] = useState(false);
  const [creatorStats, setCreatorStats] = useState({ products: null, rating: null });
  const [moreFromCreator, setMoreFromCreator] = useState([]);

  useEffect(() => {
    async function loadProduct() {
      if (!initialProduct) setLoading(true);
      
      const [data, ownershipStatus] = await Promise.all([
        getProductById(id, isMockMode),
        profile?.id ? checkHasPurchased(profile.id, id, isMockMode) : Promise.resolve(false)
      ]);
      
      setHasPurchased(ownershipStatus);

      if (!initialProduct) {
        setRawProduct(data || profile?.products?.find(p => String(p.id) === String(id)));
      }
      
      // Creator numbers + related products, asked from the database (not the whole catalogue)
      const sellerId = data?.seller_id || data?.creator_id || initialProduct?.seller_id || initialProduct?.creator_id;
      const cat = data?.category || initialProduct?.category;
      const [theirsRes, relatedRes] = await Promise.all([
        sellerId ? queryPublicProducts({ sellerIds: [sellerId], limit: 200, sort: 'popular' }, isMockMode) : Promise.resolve(null),
        (data || initialProduct) && cat ? queryPublicProducts({ category: cat, excludeId: id, limit: 12, sort: 'popular' }, isMockMode) : Promise.resolve(null),
      ]);
      if (theirsRes) {
        const theirs = isMockMode ? theirsRes.items.filter(p => (p.seller_id || p.creator_id) === sellerId) : theirsRes.items;
        const rated = theirs.filter(p => Number(p.reviews_count ?? p.reviews ?? 0) > 0 && Number(p.rating) > 0);
        const totalReviews = rated.reduce((n, p) => n + Number(p.reviews_count ?? p.reviews ?? 0), 0);
        setMoreFromCreator(theirs.filter(p => String(p.id) !== String(id)).slice(0, 12));
        setCreatorStats({
          products: theirsRes.count ?? theirs.length,
          rating: totalReviews ? rated.reduce((n, p) => n + Number(p.rating) * Number(p.reviews_count ?? p.reviews ?? 0), 0) / totalReviews : null,
        });
      }
      if (relatedRes) setRelatedProducts(relatedRes.items);
      setLoading(false);
      
      // Phase 2: Log a real analytics event (view count + source/device) in real mode
      if (!isMockMode && !supabaseMockMode) {
        supabase.rpc('log_product_view', {
          product_id_param: id,
          source_param: detectTrafficSource(),
          device_type_param: detectDeviceType(),
        }).then(({ error }) => {
          if (error) console.error('Failed to log product view:', error);
        });
      }
    }
    loadProduct();
  }, [id, isMockMode, profile?.products]); // initialProduct derived from location.state which is stable

  const product = rawProduct ? {
    ...rawProduct,
    creator_id: rawProduct.creator_id || rawProduct.seller_id,
    creatorName: rawProduct.creator_username || rawProduct.creatorName || MOCK_CREATORS.find(c => c.id === (rawProduct.creator_id || rawProduct.seller_id))?.username || profile?.username || 'Unknown',
    reviews: rawProduct.reviews ?? rawProduct.reviews_count ?? 0,
    salePrice: rawProduct.salePrice ?? rawProduct.sale_price ?? null,
    saleEndsAt: rawProduct.saleEndsAt ?? rawProduct.sale_ends_at ?? null,
  } : null;

  // STRIP SALES COUNT FROM PUBLIC PAYLOAD FOR SECURITY
  usePageTitle(product ? getLocalizedString(product.title, baseLang) : null);
  if (product && 'sales' in product) delete product.sales;
  if (product && 'sales_count' in product) delete product.sales_count;

  const galleryMedia = useMemo(() => {
    if (!product) return [];
    // the video comes first: it shows the product better than any picture
    if (product.media?.length > 0) return [...product.media].sort((a, b) => (b.type === 'video') - (a.type === 'video'));
    
    // Fallback for legacy
    const fallback = [];
    let order = 0;
    if (product.video_url) {
      fallback.push({ type: 'video', url: product.video_url, posterUrl: product.images?.[0] || '', order: order++ });
    }
    if (product.images?.length > 0) {
      product.images.forEach(img => {
        fallback.push({ type: 'image', url: img, order: order++ });
      });
    }
    return fallback;
  }, [product]);

  // ── Real reviews state ──────────────────────────────────────────────────
  const [ppTab, setPpTab] = useState('about');
  const [realReviews, setRealReviews] = useState([]);
  const [ownReview, setOwnReview] = useState(null);   // current user's review if any
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewHover, setReviewHover] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewStatus, setReviewStatus] = useState(null); // 'success' | 'error' | null

  // Fetch reviews + own review whenever the product page loads or id changes
  useEffect(() => {
    if (!id || isMockMode) return;
    getReviews(id).then(setRealReviews);
    if (profile?.id) {
      getUserReviewForProduct(id, profile.id).then(existing => {
        if (existing) {
          setOwnReview(existing);
          setReviewRating(existing.rating);
          setReviewComment(existing.comment || '');
        }
      });
    }
  }, [id, isMockMode, profile?.id]);

  // Rating distribution for bar chart — computed from real data
  const ratingDistribution = useMemo(() => {
    const total = realReviews.length;
    return [5, 4, 3, 2, 1].map(star => ({
      star,
      count: realReviews.filter(r => r.rating === star).length,
      pct: total > 0 ? Math.round((realReviews.filter(r => r.rating === star).length / total) * 100) : 0,
    }));
  }, [realReviews]);

  const handleSubmitReview = async () => {
    if (!reviewRating || !profile?.id) return;
    setReviewSubmitting(true);
    setReviewStatus(null);
    const result = await submitReview({ productId: id, buyerId: profile.id, rating: reviewRating, comment: reviewComment });
    if (result.success) {
      // Refresh reviews list + own review from DB to get joined username/avatar
      const [fresh, own] = await Promise.all([
        getReviews(id),
        getUserReviewForProduct(id, profile.id),
      ]);
      setRealReviews(fresh);
      setOwnReview(own);
      setReviewStatus('success');
    } else {
      setReviewStatus('error');
    }
    setReviewSubmitting(false);
  };

  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const isOwnProduct = profile && product && profile.id === product.seller_id;

  const handleFreeDownload = async () => {
    if (!profile) {
      navigate('/login');
      return;
    }
    
    setIsDownloading(true);
    
    try {
      // Create actual purchase record
      const { success, error } = await createPurchase({
        buyer_id: profile.id,
        seller_id: product.seller_id || product.creator_id, 
        product_id: product.id,
        price_paid: 0,
        currency: 'EUR',
        is_free: true,
        status: 'completed'
      }, isMockMode);
      
      if (!success) {
        throw new Error(error?.message || t('product.downloadFailed', 'Failed to process free download.'));
      }
      
      // Fallback for mock mode
      if (isMockMode) {
        const currentPurchases = profile.purchases || [];
        const uniquePurchases = Array.from(new Set([...currentPurchases, product.id]));
        await updateProfile({ purchases: uniquePurchases });
      }
      
      refreshState();
      navigate('/dashboard/purchases');
    } catch (err) {
      console.error('Download error:', err);
      notify(err.message);
    } finally {
      setIsDownloading(false);
    }
  };

  // NOTE: these hooks must stay ABOVE the early `loading`/`!product` returns
  // below — calling useRef/useEffect only on some renders (after an early
  // return) violates the Rules of Hooks and corrupts React's internal hook
  // list, which previously surfaced as cryptic DOM errors ("Node cannot be
  // found in the current page") when navigating into a product page.
  const purchaseActionsRef = useRef(null);
  const [showStickyBar, setShowStickyBar] = useState(false);

  useEffect(() => {
    const el = purchaseActionsRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [product, loading]); // the buttons only exist once loading is over

  if (loading) {
    return (
      <div className="container py-2xl text-center flex items-center justify-center" style={{ minHeight: '70vh' }}>
        <div className="loader spin"></div>
      </div>
    );
  }
  if (!product) {
    return (
      <div className="container py-2xl text-center flex flex-col items-center justify-center" style={{ minHeight: '70vh', gap: 12 }}>
        <h2 style={{ margin: 0 }}>{tx('Product not found')}</h2>
        <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>{tx('It may have been removed by its creator, or the link is wrong.')}</p>
        <button className="btn btn-primary mt-md" onClick={() => navigate('/marketplace')}>
          {tx('Browse the marketplace')}
        </button>
      </div>
    );
  }

  const handleAddToCart = () => {
    if (!profile) {
      navigate('/login');
      return;
    }
    addItem(pwyw ? { ...product, chosenPrice: pwyw } : product);
    openCart();
  };

  const renderMainActionButton = (compact = false) => {
    const sizeProps = compact
      ? { style: { height: '100%', padding: '0 20px', flex: 1 } }
      : { style: { height: '100%', padding: '0 24px', flex: 1 } };

    if (hasPurchased) {
      return (
        <button
          className="btn btn-primary flex-center gap-sm text-lg font-bold"
          style={sizeProps.style}
          onClick={() => navigate(isNativeApp ? '/library' : '/dashboard/purchases')}
        >
          {isNativeApp ? tx('Open in Library') : tx('Open in my library')}
        </button>
      );
    }
    if (product.salePrice === 0 || product.price === 0) {
      return (
        <button
          className="btn btn-primary flex-center gap-sm text-lg font-bold"
          style={{ ...sizeProps.style, filter: isOwnProduct ? 'grayscale(100%)' : 'none', opacity: isOwnProduct ? 0.6 : 1, cursor: isOwnProduct ? 'not-allowed' : 'pointer' }}
          onClick={isOwnProduct ? (e) => e.preventDefault() : handleFreeDownload}
          disabled={isDownloading || isOwnProduct}
        >
          <Download size={20} />
          {isDownloading ? '…' : (isOwnProduct ? tx('Your product') : tx('Download for free'))}
        </button>
      );
    }
    // Mobile app: App Store / Play rules forbid selling digital goods outside
    // their billing, and any button or link pointing to another checkout.
    // Paid products are bought on the website; purchases then appear in Library.
    if (isNativeApp && !isOwnProduct) {
      return (
        <div className={`app-web-only ${compact ? 'compact' : ''}`}>
          {tx('Available on the Nothi website')}
          <small>{tx('Bought with this account? It appears in your Library.')}</small>
        </div>
      );
    }
    return (
      <button
        className="btn btn-primary flex-center gap-sm text-lg font-bold"
        style={{ ...sizeProps.style, filter: isOwnProduct ? 'grayscale(100%)' : 'none', opacity: isOwnProduct ? 0.6 : 1, cursor: isOwnProduct ? 'not-allowed' : 'pointer' }}
        onClick={isOwnProduct ? (e) => e.preventDefault() : handleAddToCart}
        disabled={isOwnProduct}
      >
        <ShoppingCart size={20} />
        {isOwnProduct ? tx('Your product') : tx('Add to cart')}
      </button>
    );
  };

  const title = getLocalizedString(product.title, baseLang);
  const isFree = product.salePrice === 0 || Number(product.price) === 0;
  const following = !!profile?.following?.find((f) => f.creatorId === product.creator_id);
  const avg = realReviews.length > 0 ? realReviews.reduce((s, r) => s + r.rating, 0) / realReviews.length : Number(product.rating) || 0;
  const nReviews = realReviews.length || Number(product.reviews) || 0;
  const media = galleryMedia[activeMedia];
  const fmtDate = (d) => new Date(d).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' });
  const toggleFollow = () => {
    if (!user) { navigate('/login'); return; }
    if (following) unfollowCreator(product.creator_id); else followCreator(product.creator_id);
  };

  const creatorCard = (
    <div className="pp-creator">
      <Link to={`/creator/${product.creatorName}`} className="pp-cav">
        {product.creator_avatar ? <img src={product.creator_avatar} alt="" /> : <span>{(product.creatorName || '?').charAt(0).toUpperCase()}</span>}
      </Link>
      <div className="pp-cmain">
        <Link to={`/creator/${product.creatorName}`} className="pp-cname">{product.creatorName} {product.creator_is_pro && <ProBadge />}</Link>
        <span className="pp-cstats">
          {creatorStats.rating ? <><Star size={12} fill="currentColor" strokeWidth={0} /> {creatorStats.rating.toFixed(1)}</> : null}
          {creatorStats.products != null && <span>{tx(creatorStats.products === 1 ? '1 product' : '{{n}} products', { n: creatorStats.products })}</span>}
        </span>
      </div>
      {(!user || user.id !== product.creator_id) && (
        <button type="button" className={`btn btn-sm ${following ? 'btn-secondary' : 'btn-outline'}`} onClick={toggleFollow}>
          {following ? <Check size={14} /> : <UserPlus size={14} />} {following ? tx('Followed') : tx('Follow')}
        </button>
      )}
    </div>
  );

  return (
    <div className={`product-page pp ${isNativeApp ? 'is-app-page' : ''}`}>
      {!isNativeApp && <Fabric className="wide" src={getThumbnailUrl(product)} at={foldAt} dim={0.55} force={1.15} />}
      <div className="mk-page">
        <BackBar crumbs={[
          { label: tx('Explore'), to: '/marketplace' },
          { label: catLabel(t, product.category), to: `/marketplace?category=${product.category}` },
          { label: getLocalizedString(product.title, (i18n.language || 'en').split('-')[0]) },
        ]} />

        <div className="pp-grid">
          {/* left: what you get to see */}
          <div className="pp-left">
            <div className="pp-stage">
              {media ? (
                media.type === 'video' ? (
                  <video key={media.url} src={media.url} controls autoPlay muted playsInline preload="metadata" poster={media.posterUrl} />
                ) : (
                  <img src={media.url} alt={title} decoding="async" fetchPriority="high" />
                )
              ) : (
                <Cover category={product.category} seed={String(product.id)} />
              )}
            </div>
            {galleryMedia.length > 1 && (
              <div className="pp-thumbs">
                {galleryMedia.map((item, idx) => (
                  <button key={idx} type="button" className={activeMedia === idx ? 'on' : ''} onClick={() => setActiveMedia(idx)} aria-label={tx('Preview {{n}}', { n: idx + 1 })}>
                    <img src={item.thumbUrl || item.posterUrl || item.url} alt="" loading="lazy" decoding="async" />
                    {item.type === 'video' && <i><PlayCircle size={16} /></i>}
                  </button>
                ))}
              </div>
            )}

            {/* Description | Reviews, like before */}
            <div className="pp-tabs" role="tablist" data-t={ppTab}>
              <button type="button" role="tab" aria-selected={ppTab === 'about'} onClick={() => setPpTab('about')}>{tx('Description')}</button>
              <button type="button" role="tab" aria-selected={ppTab === 'reviews'} onClick={() => setPpTab('reviews')} id="reviews">
                {tx('Reviews')} {nReviews > 0 && <span className="pp-tab-n">{nReviews}</span>}
              </button>
              <i className="pp-tabs-k" aria-hidden="true" />
            </div>

            {ppTab === 'about' ? (
              <div className="pp-tab" key="about">
                <p className="pp-desc">{getLocalizedString(product.description, baseLang)}</p>

                <h3 className="pp-h3">{tx("What's in the file")}</h3>
                <ul className="pp-inside">
                  {(Array.isArray(product.contents) && product.contents.length ? product.contents : [
                    product.format && tx('Files: {{f}}', { f: product.format }),
                    product.file_size && tx('Download size: {{s}}', { s: product.file_size }),
                    product.version && tx('Version {{v}}', { v: product.version }),
                    tx('A read-me with how to install and use it'),
                  ].filter(Boolean)).map((line) => <li key={line}><Check size={15} strokeWidth={2.4} />{line}</li>)}
                </ul>

                {product.software?.length > 0 && (
                  <>
                    <h3 className="pp-h3">{tx('Works with')}</h3>
                    <div className="pp-sw">{softwareLabels(product.software).map((sw) => <span key={sw}><i>{swMark(sw)}</i>{sw}</span>)}</div>
                  </>
                )}
                {product.style?.length > 0 && (
                  <>
                    <h3 className="pp-h3">{tx('Style')}</h3>
                    <div className="pp-chips">{styleLabels(product.style).map((st) => <span key={st}>{st}</span>)}</div>
                  </>
                )}

                <h3 className="pp-h3">{tx('Licence')}</h3>
                <p className="pp-licence">{tx('One licence, included in the price: use it in all your videos, client work included. Reselling or sharing the files is not allowed.')} <Link to="/license">{tx('Read the licence')}</Link></p>

                <ProductExtras product={product} />

                {realReviews.some((r) => r.comment) && (
                  <div className="pp-latest">
                    <div className="pp-sec-h">
                      <h3 className="pp-h3">{tx('What buyers say')}</h3>
                      <button type="button" className="pp-link" onClick={() => setPpTab('reviews')}>{tx('See all reviews')}</button>
                    </div>
                    {realReviews.filter((r) => r.comment).slice(0, 2).map((r) => (
                      <blockquote key={r.id}>
                        <span className="pp-rv-stars">{[...Array(5)].map((_, i) => <Star key={i} size={12} fill={i < r.rating ? 'currentColor' : 'none'} strokeWidth={i < r.rating ? 0 : 1.5} />)}</span>
                        <p>{r.comment}</p>
                        <cite>{r.buyer?.username || tx('Buyer')}</cite>
                      </blockquote>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="pp-tab" key="reviews">
                <div className="pp-sec-h">
                  {nReviews > 0 && (
                    <span className="pp-avg"><Star size={15} fill="currentColor" strokeWidth={0} /> <b>{avg.toFixed(1)}</b> {tx(nReviews === 1 ? '1 review' : '{{n}} reviews', { n: nReviews })}</span>
                  )}
                </div>
              {realReviews.length > 0 && (
                <div className="pp-dist">
                  {ratingDistribution.map(({ star, pct }) => (
                    <div key={star}><span>{star}</span><i><b style={{ width: `${pct}%` }} /></i><small>{pct}%</small></div>
                  ))}
                </div>
              )}

              {hasPurchased && !isOwnProduct && (
                <div className="pp-review-form">
                  <h3>{ownReview ? tx('Edit your review') : tx('Leave a review')}</h3>
                  <div className="pp-stars-pick">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button key={star} type="button" onClick={() => setReviewRating(star)} onMouseEnter={() => setReviewHover(star)} onMouseLeave={() => setReviewHover(0)}
                        aria-label={tx(star === 1 ? '1 star' : '{{n}} stars', { n: star })} className={(reviewHover || reviewRating) >= star ? 'on' : ''}>
                        <Star size={26} fill={(reviewHover || reviewRating) >= star ? 'currentColor' : 'none'} />
                      </button>
                    ))}
                  </div>
                  <Textarea label={tx('Share your experience (optional)')} value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} minRows={3} wrapperClassName="mb-md" />
                  {reviewStatus === 'success' && <p className="pp-ok"><CheckCircle2 size={14} /> {tx('Review saved!')}</p>}
                  {reviewStatus === 'error' && <p className="pp-err">{tx('Something went wrong. Please try again.')}</p>}
                  <button type="button" onClick={handleSubmitReview} disabled={!reviewRating || reviewSubmitting} className="btn btn-primary btn-sm">
                    {reviewSubmitting ? tx('Saving…') : ownReview ? tx('Update review') : tx('Publish review')}
                  </button>
                </div>
              )}

              {realReviews.length > 0 ? (
                <ul className="pp-reviews">
                  {realReviews.map((review) => (
                    <li key={review.id}>
                      <img src={review.buyer?.avatar_url || avatarFallback(review.buyer?.username)} alt="" />
                      <div>
                        <div className="pp-rv-h">
                          <b>{review.buyer?.username || tx('Buyer')}</b>
                          <span className="pp-rv-stars" aria-label={tx('{{n}} stars', { n: review.rating })}>
                            {[...Array(5)].map((_, i) => <Star key={i} size={12} fill={i < review.rating ? 'currentColor' : 'none'} strokeWidth={i < review.rating ? 0 : 1.5} />)}
                          </span>
                          <small>{fmtDate(review.created_at)}</small>
                        </div>
                        {review.comment && <p>{review.comment}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : nReviews === 0 ? (
                <p className="pp-muted">{hasPurchased && !isOwnProduct ? tx('No reviews yet. Be the first to leave one.') : tx('No reviews yet.')}</p>
              ) : null}
              </div>
            )}

            {creatorCard}

            <MadeWithPack productId={product.id} canShare={hasPurchased && !isOwnProduct} />
          </div>

          {/* right: everything needed to decide and buy, always in view */}
          <aside className="pp-right">
            <div className="pp-buy">
              <div className="pp-meta">
                <Link to={`/marketplace?category=${product.category}`} className="pp-cat">{catLabel(t, product.category)}</Link>
                {nReviews > 0 && (
                  <a href="#reviews" className="pp-rate"><Star size={13} fill="currentColor" strokeWidth={0} /> {avg.toFixed(1)} <span>({nReviews})</span></a>
                )}
              </div>
              <h1 className="pp-title">{title}</h1>
              <Link to={`/creator/${product.creatorName}`} className="pp-by">{tx('by')} <b>{product.creatorName}</b></Link>

              <div className="pp-price">
                {product.salePrice != null && product.salePrice !== '' && Number(product.salePrice) > 0 ? (
                  <>
                    <b>{formatPrice(product.salePrice)}</b>
                    {(() => { const was = Number(product.reference_price ?? product.price); return was > product.salePrice ? (<>
                      <s>{formatPrice(was)}</s>
                      <span className="pp-off">−{Math.round((1 - product.salePrice / was) * 100)}%</span>
                    </>) : null; })()}
                  </>
                ) : (
                  <b>{isFree ? tx('Free') : formatPrice(product.price)}</b>
                )}
              </div>
              <PriceHistoryNote product={product} />
              <PayWhatYouWant product={product} value={pwyw} onChange={setPwyw} />
              {product.salePrice && product.saleEndsAt && (
                <p className="pp-note">{tx('Sale ends on {{date}}', { date: new Date(product.saleEndsAt).toLocaleDateString(i18n.language) })}</p>
              )}
              {isConverted && product.price > 0 && (
                <p className="pp-note">{tx('Charged in EUR: {{amount}}', { amount: formatEur(product.salePrice ?? product.price) })}</p>
              )}

              <div className="pp-actions" ref={purchaseActionsRef}>
                {renderMainActionButton()}
                <button
                  type="button"
                  className={`pp-heart${isInWishlist(product.id) ? ' on' : ''}`}
                  onClick={(e) => { e.preventDefault(); toggleWishlist(product); }}
                  aria-pressed={isInWishlist(product.id)}
                  aria-label={isInWishlist(product.id) ? tx('Remove from favorites') : tx('Add to favorites')}
                  title={isInWishlist(product.id) ? tx('Remove from favorites') : tx('Add to favorites')}
                >
                  <Heart size={19} fill={isInWishlist(product.id) ? 'currentColor' : 'none'} />
                </button>
              </div>

              <ul className="pp-promises">
                <li><Download size={15} /> {tx('Instant download, then anytime from your library')}</li>
                <li><RefreshCw size={15} /> {tx('Updates included, for free')}</li>
                {!isFree && !isNativeApp && <li><ShieldCheck size={15} /> {tx('Card, PayPal, Apple Pay and more, secured by Stripe')}</li>}
              </ul>
            </div>

            {hasPurchased && !isOwnProduct && (
              <button
                type="button"
                className="pp-msg"
                onClick={() => navigate('/dashboard/messages', { state: { startNewChat: true, sellerId: product.seller_id || product.creator_id, sellerName: product.creatorName, productId: product.id, productTitle: typeof product.title === 'string' ? product.title : Object.values(product.title)[0] } })}
              >
                <MessageSquare size={15} /> {tx('Ask the creator a question')}
              </button>
            )}
          </aside>
        </div>

        {moreFromCreator.length > 0 && (
          <ProductRail title={tx('More from {{name}}', { name: product.creatorName })} to={`/creator/${product.creatorName}`} products={moreFromCreator} />
        )}
        {relatedProducts.length > 0 && (
          <ProductRail title={tx('You may also like')} to={`/marketplace?category=${product.category}`} products={relatedProducts} />
        )}

        <div className="pp-foot">
          {product.created_at && <span>{tx('Published')} {fmtDate(product.created_at)}</span>}
          {product.updated_at && product.created_at && new Date(product.updated_at) - new Date(product.created_at) > 86400000 && (
            <span>{tx('Updated')} {fmtDate(product.updated_at)}</span>
          )}
          <button type="button" onClick={() => setIsReportModalOpen(true)}><Flag size={13} /> {tx('Report this product')}</button>
        </div>
      </div>

      <ReportModal isOpen={isReportModalOpen} onClose={() => setIsReportModalOpen(false)} type="product" targetId={product.id} />

      {/* phones: the buy button follows once the real one scrolls away (portalled: the page wrapper has a transform) */}
      {createPortal(
        <AnimatePresence>
          {showStickyBar && (
            <motion.div className="sticky-buy-bar" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
              <div className="sticky-buy-bar-who">
                <span className="sticky-buy-bar-th">{getThumbnailUrl(product) ? <img src={getThumbnailUrl(product)} alt="" /> : <Cover category={product.category} seed={String(product.id)} />}</span>
                <span className="sticky-buy-bar-t"><b>{title}</b><small>{product.creatorName}</small></span>
              </div>
              <div className="sticky-buy-bar-price">
                <span className="sticky-buy-bar-current">{isFree ? tx('Free') : formatPrice(product.salePrice || product.price)}</span>
                {product.salePrice ? <span className="sticky-buy-bar-was">{formatPrice(product.price)}</span> : null}
              </div>
              <div className="sticky-buy-bar-action">{renderMainActionButton(true)}</div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
