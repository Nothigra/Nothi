import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { Download, ShoppingBag, ExternalLink, MessageSquare, AlertCircle, Clock, Undo2, Film, RefreshCw } from 'lucide-react';
import LivingCapy from '../../components/capy/LivingCapy';
import { capySay } from '../../components/capy/CapyToastHost';
import useS from '../../lib/useS';
import { waiveWithdrawal } from '../../api/v2Api';
import RefundModal from '../../components/v2/RefundModal';
import ShareEditModal from '../../components/v2/ShareEditModal';
import { useAuth } from '../../context/AuthContext';
import { messagingService } from '../../lib/MessagingService';
import { useCurrency } from '../../context/CurrencyContext';
import { getUserPurchases, getPublicProducts, requestDownloadUrl } from '../../api/productApi';
import { useTranslation } from 'react-i18next';
import { getLocalizedString } from '../../utils/i18nHelpers';
import { getThumbnailUrl } from '../../utils/mediaHelpers';
import './DashboardPages.css';
import { downloadFile } from '../../lib/native';
import tx from '../../lib/tx';
import EmptyState from '../../components/common/EmptyState';

function readLibraryCache(key) {
  if (!key) return null;
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function writeLibraryCache(key, list) {
  if (!key) return;
  try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* storage full / private mode */ }
}

export default function DashboardPurchases() {
  const { profile, isMockMode } = useAuth();
  // Earnings and charged amounts are real euros, whatever display currency is picked.
  const { formatEur: formatPrice } = useCurrency();
  const { i18n } = useTranslation();
  const baseLang = (i18n.language || 'en').split('-')[0];
  const navigate = useNavigate();

  // Library shows instantly (and offline) from the last copy saved on this device
  const cacheKey = profile?.id && !isMockMode ? `nothi-library-${profile.id}` : null;
  const [purchasedProducts, setPurchasedProducts] = useState(() => readLibraryCache(cacheKey) || []);
  const [isLoading, setIsLoading] = useState(() => !readLibraryCache(cacheKey));
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadError, setDownloadError] = useState('');
  const [refundFor, setRefundFor] = useState(null);
  const [shareFor, setShareFor] = useState(null);
  const s = useS();
  const pendingWithdrawal = (p) => p.withdrawal_waived === false && p.withdrawal_deadline && new Date(p.withdrawal_deadline) > new Date();
  const fmtDate = (d) => new Date(d).toLocaleDateString(s.lang, { day: 'numeric', month: 'long' });
  const markLocal = (id, patch) => setPurchasedProducts((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  useEffect(() => {
    async function loadData() {
      if (!profile?.id) {
        setPurchasedProducts([]);
        setIsLoading(false);
        return;
      }
      
      const purchases = await getUserPurchases(profile.id, isMockMode);
      
      if (isMockMode && (!purchases || purchases.length === 0) && profile.purchases) {
        // Fallback to legacy mock behavior for test user 1
        const allProducts = await getPublicProducts(isMockMode);
        const mockPurchased = profile.purchases.map(id => 
          allProducts.find(p => String(p.id) === String(id))
        ).filter(Boolean).map((product, idx) => ({ 
          id: `mock-${product.id}`, 
          product, 
          price_paid: product.salePrice || product.price, 
          purchased_at: new Date().toISOString(),
          // test data: the first one shows the "withdrawal right kept" state
          ...(idx === 0 ? { withdrawal_waived: false, withdrawal_deadline: new Date(Date.now() + 12 * 86400000).toISOString() } : { withdrawal_waived: true }),
        }));
        setPurchasedProducts(mockPurchased);
      } else if (purchases) {
        setPurchasedProducts(purchases);
        writeLibraryCache(cacheKey, purchases);
      } else if (!readLibraryCache(cacheKey)) {
        setPurchasedProducts([]); // offline and nothing saved yet
      }
      
      setIsLoading(false);
    }
    loadData();
  }, [profile?.purchases, isMockMode]);

  if (isLoading) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-page-header">
          <div>
            <h1 className="dashboard-title">{tx('My Purchases')}</h1>
            <p className="dashboard-subtitle">{tx('Products you\'ve bought on Nothi.')}</p>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 'var(--space-xl)' }}>
          {[1, 2, 3].map(i => (
            <div key={i} className="purchase-card glass-card" style={{ height: 400, borderRadius: 'var(--radius-xl)' }}>
              <div className="skeleton" style={{ height: '50%', borderTopLeftRadius: 'var(--radius-xl)', borderTopRightRadius: 'var(--radius-xl)' }}></div>
              <div style={{ padding: 'var(--space-xl)', display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
                <div className="skeleton skeleton-text" style={{ width: '40%' }}></div>
                <div className="skeleton skeleton-text" style={{ width: '80%' }}></div>
                <div className="skeleton skeleton-text" style={{ width: '60%' }}></div>
                <div className="skeleton" style={{ height: 48, borderRadius: 'var(--radius-md)', marginTop: 'auto' }}></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const handleDownload = async (purchase, { waiveFirst = false } = {}) => {
    const productId = purchase.product?.id;
    if (!productId) return;
    setDownloadingId(purchase.id);
    setDownloadError('');
    try {
      if (waiveFirst) {
        await waiveWithdrawal(purchase.id);
        markLocal(purchase.id, { withdrawal_waived: true, waived_at: new Date().toISOString() });
      }
      capySay('carry', s('purchases.onItsWay'), 2200);
      if (isMockMode) { markLocal(purchase.id, { first_download_at: new Date().toISOString() }); return; }
      const { downloadUrl } = await requestDownloadUrl(productId);
      await downloadFile(downloadUrl); // system browser in the app, <a> on the web
      markLocal(purchase.id, { first_download_at: purchase.first_download_at || new Date().toISOString() });
    } catch (err) {
      if (err.error === 'withdrawal_pending') { setDownloadError(s('purchases.stillPending', { date: fmtDate(err.until) })); return; }
      if (err.error === 'no_file') {
        setDownloadError(`"${purchase.product?.title ? (typeof purchase.product.title === 'string' ? purchase.product.title : Object.values(purchase.product.title)[0]) : 'This product'}" — the seller hasn't uploaded a file yet. Contact them for assistance.`);
      } else {
        setDownloadError(err.message || 'Download failed. Please try again.');
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const handleContactSeller = (purchase) => {
    if (!purchase.product) return;
    
    if (isMockMode) {
      const conv = messagingService.getOrCreateConversation(
        profile.id,
        purchase.seller_id || purchase.product.creator_id,
        purchase.product.id
      );
      navigate('/dashboard/messages', { state: { activeChatId: conv.id } });
    } else {
      navigate('/dashboard/messages', {
        state: {
          startNewChat: true,
          sellerId: purchase.seller_id || purchase.product.creator_id,
          productId: purchase.product.id,
          productTitle: typeof purchase.product.title === 'string' ? purchase.product.title : Object.values(purchase.product.title)[0]
        }
      });
    }
  };

  return (
    <div className="dashboard-page">
      <div className="dashboard-page-header">
        <div>
          <h1 className="dashboard-title">{tx('My Purchases')}</h1>
          <p className="dashboard-subtitle">{tx('Products you\'ve bought on Nothi.')}</p>
        </div>
      </div>

      {downloadError && (
        <div className="dashboard-card mb-lg flex items-start gap-sm" style={{ background: 'var(--color-danger-subtle, rgba(239,68,68,0.08))', border: '1px solid var(--color-danger, #ef4444)', borderRadius: 'var(--radius-lg)', padding: 'var(--space-md) var(--space-lg)' }}>
          <AlertCircle size={16} style={{ color: 'var(--color-danger, #ef4444)', flexShrink: 0, marginTop: 2 }} />
          <span className="text-sm" style={{ color: 'var(--color-danger, #ef4444)' }}>{downloadError}</span>
          <button onClick={() => setDownloadError('')} style={{ marginLeft: 'auto', opacity: 0.6 }}>×</button>
        </div>
      )}

      {refundFor && <RefundModal purchase={refundFor} onClose={() => setRefundFor(null)}
        onDone={(res) => { if (res?.refunded) markLocal(refundFor.id, { status: 'refunded' }); }} />}
      {shareFor && <ShareEditModal productId={shareFor.product?.id} onClose={() => setShareFor(null)} />}
      {purchasedProducts.length === 0 ? (
        <EmptyState title={tx('No purchases yet')} text={tx('Everything you buy shows up here, ready to download.')} action={tx('Browse Marketplace')} to="/marketplace" />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 'var(--space-xl)' }}>
          {purchasedProducts.map((purchase) => {
            const product = purchase.product;
            if (!product) {
              return (
                <div key={purchase.id} className="purchase-card glass-card flex-center flex-col p-2xl text-center" style={{ borderRadius: 'var(--radius-xl)', border: '2px dashed var(--color-border)' }}>
                   <div className="bg-secondary p-md rounded-full mb-md"><ShoppingBag size={24} className="text-muted" /></div>
                   <h3 className="font-bold text-lg mb-xs">{tx('Product Unavailable')}</h3>
                   <p className="text-muted text-sm mb-md">{tx('This product is no longer available from the creator.')}</p>
                   <span className="badge font-bold">{formatPrice(purchase.price_paid)}</span>
                </div>
              );
            }

            return (
            <div 
              key={purchase.id} 
              className="purchase-card glass-card"
              style={{
                borderRadius: 'var(--radius-xl)',
                border: '2px solid var(--color-border)',
                boxShadow: '0 12px 30px rgba(0, 0, 0, 0.08)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                background: 'linear-gradient(145deg, var(--color-bg-card) 0%, var(--color-bg-secondary) 100%)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 20px 40px rgba(0, 0, 0, 0.12)';
                e.currentTarget.style.borderColor = 'var(--color-accent)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'none';
                e.currentTarget.style.boxShadow = '0 12px 30px rgba(0, 0, 0, 0.08)';
                e.currentTarget.style.borderColor = 'var(--color-border)';
              }}
            >
              <div style={{ height: '180px', width: '100%', position: 'relative' }}>
                <img 
                  src={getThumbnailUrl(product) || `https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400&h=300&fit=crop&q=80&sig=${product.id}`} 
                  alt={getLocalizedString(product.title, baseLang)} 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <div style={{ position: 'absolute', top: '12px', right: '12px' }}>
                  <span className="badge font-bold" style={{ backgroundColor: 'var(--color-bg-card)', color: 'var(--color-text-primary)', padding: '6px 12px', boxShadow: '0 4px 10px rgba(0,0,0,0.1)' }}>
                    {formatPrice(purchase.price_paid || product.price)}
                  </span>
                </div>
              </div>
              <div style={{ padding: 'var(--space-xl)', display: 'flex', flexDirection: 'column', flex: 1 }}>
                <div className="flex items-center justify-between mb-sm">
                  <span className="text-secondary text-sm font-medium tracking-wide uppercase">{product.category}</span>
                </div>
                <h3 className="font-bold text-xl mb-xl" style={{ color: 'var(--color-text-primary)', lineHeight: 1.3 }}>
                  {getLocalizedString(product.title, baseLang)}
                </h3>
                
                {purchase.status === 'refunded' ? (
                  <p className="purchase-note"><Undo2 size={14} /> {s('purchases.refunded')}</p>
                ) : pendingWithdrawal(purchase) ? (
                  <p className="purchase-note"><Clock size={14} /> {s('purchases.waitingNote', { date: fmtDate(purchase.withdrawal_deadline) })}</p>
                ) : product.version && product.version !== '1.0' ? (
                  <p className="purchase-note"><RefreshCw size={14} /> {s('purchases.versionNote', { v: product.version })}</p>
                ) : null}
                <div className="mt-auto flex gap-md">
                  {purchase.status === 'refunded' ? null : pendingWithdrawal(purchase) ? (
                  <button
                    className="btn btn-primary flex-1 flex-center gap-sm font-bold"
                    onClick={() => handleDownload(purchase, { waiveFirst: true })}
                    disabled={downloadingId === purchase.id}
                    style={{ height: '48px' }}
                    title={s('purchases.downloadNowHint')}
                  >
                    <Download size={18} /> {s('purchases.downloadNow')}
                  </button>
                  ) : (
                  <button 
                    className="btn btn-primary flex-1 flex-center gap-sm font-bold" 
                    onClick={() => handleDownload(purchase)}
                    disabled={downloadingId === purchase.id}
                    style={{ height: '48px' }}
                  >
                    {downloadingId === purchase.id
                      ? <><LivingCapy mood="carry" size={22} /> {s('purchases.preparing')}</>
                      : <><Download size={18} /> {s('purchases.download')}</>
                    }
                  </button>
                  )}
                  <Link 
                    to={`/product/${product.id}`} 
                    className="btn btn-outline flex-center" 
                    title={tx('View Product Page')}
                    style={{ width: '48px', height: '48px', padding: 0 }}
                  >
                    <ExternalLink size={18} />
                  </Link>
                </div>
                <button 
                  className="btn btn-outline w-full flex-center gap-sm mt-sm" 
                  onClick={() => handleContactSeller(purchase)}
                >
                  <MessageSquare size={16} /> {tx('Contact Seller')}
                </button>
                {purchase.status !== 'refunded' && (
                  <div className="purchase-links">
                    {purchase.first_download_at && <button type="button" onClick={() => setShareFor(purchase)}><Film size={14} /> {s('purchases.shareEdit')}</button>}
                    {!purchase.is_free && Number(purchase.price_paid) > 0 && (
                      <button type="button" onClick={() => setRefundFor(purchase)}><Undo2 size={14} /> {pendingWithdrawal(purchase) && !purchase.first_download_at ? s('purchases.cancelRefund') : s('purchases.problem')}</button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )})}
        </div>
      )}
    </div>
  );
}
