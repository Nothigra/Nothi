import { useState, useEffect } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router';
import { 
  Plus, Search, Edit, Trash2, CheckSquare, Square, 
  Download, ChevronDown, Rocket, 
  TrendingUp, CircleDollarSign, Box, Eye
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useTranslation } from 'react-i18next';
import { getLocalizedString } from '../../utils/i18nHelpers';
import Input from '../../components/ui/Input';
import BoostModal from '../../components/dashboard/BoostModal';
import { PLAN_LIMITS, isPro } from '../../config/plans';
import { getMyProducts } from '../../api/productApi';
import { isMockMode, supabase, withTimeoutSafety } from '../../lib/supabase';
import './DashboardProducts.css';
import { askConfirm, notify } from '../../components/common/ConfirmHost';
import { isNativeApp } from '../../lib/native';
import tx from '../../lib/tx';
import EmptyState from '../../components/common/EmptyState';
import Cover from '../../components/market/Cover';
import { catLabel } from '../../components/market/cats';

// Same rule as the DB function active_sale_price()
const isSaleActive = (p) =>
  p.sale_price != null
  && Number(p.sale_price) >= 0.5
  && Number(p.sale_price) < Number(p.price)
  && (!p.sale_ends_at || new Date(p.sale_ends_at) > new Date());

export default function DashboardProducts() {
  const { profile, updateProfile, isLoading: isAuthLoading } = useAuth();
  // Earnings and charged amounts are real euros, whatever display currency is picked.
  const { formatEur: formatPrice } = useCurrency();
  const { t, i18n } = useTranslation();
  const baseLang = (i18n.language || 'en').split('-')[0];
  
  const [activeTab, setActiveTab] = useState('All');
  const [selectedIds, setSelectedIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [boostModalProduct, setBoostModalProduct] = useState(null);
  
  const [myProducts, setMyProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true); // Distinct local loading state
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const [boostNotice, setBoostNotice] = useState(
    location.state?.boostError ? { type: 'info', text: `Product published, but the boost wasn't applied: ${location.state.boostError}` } : null
  );
  const [reloadKey, setReloadKey] = useState(0);

  // Back from Stripe Checkout for a paid boost. The webhook applies the boost
  // a moment after payment, so re-fetch a couple of times.
  useEffect(() => {
    const status = searchParams.get('boost');
    if (!status) return;
    setBoostNotice(status === 'success'
      ? { type: 'success', text: 'Payment received — your boost is being activated.' }
      : { type: 'info', text: 'Boost checkout cancelled. You have not been charged.' });
    searchParams.delete('boost');
    setSearchParams(searchParams, { replace: true });
    if (status === 'success') {
      const t1 = setTimeout(() => setReloadKey(k => k + 1), 2500);
      const t2 = setTimeout(() => setReloadKey(k => k + 1), 7000);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let isMounted = true;
    async function load() {
      if (isAuthLoading) return;
      if (profile?.id) {
        setIsLoading(true);
        if (isMockMode) {
          if (isMounted) setMyProducts(profile.products || []);
        } else {
          const data = await getMyProducts(profile.id);
          if (isMounted) {
            setMyProducts(data);
          }
        }
        if (isMounted) setIsLoading(false);
      }
    }
    load();
    return () => { isMounted = false; };
  }, [profile?.id, profile?.products, isAuthLoading, reloadKey]);
  // Calculate quick stats
  const publishedCount = myProducts.filter(p => p.status === 'published' || !p.status).length;
  const draftCount = myProducts.filter(p => p.status === 'draft').length;
  // products.revenue is stored in euros (numeric), not cents
  const totalRevenue = myProducts.reduce((sum, p) => sum + Number(p.revenue || 0), 0);
  const totalDownloads = myProducts.reduce((sum, p) => sum + (p.sales_count || 0), 0);

  let filteredProducts = activeTab === 'All' 
    ? myProducts 
    : myProducts.filter(p => (p.status || 'published') === activeTab.toLowerCase());

  if (searchQuery) {
    filteredProducts = filteredProducts.filter(p => 
      getLocalizedString(p.title, baseLang).toLowerCase().includes(searchQuery.toLowerCase())
    );
  }

  const handleSelectAll = () => {
    if (selectedIds.length === filteredProducts.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredProducts.map(p => p.id));
    }
  };

  const handleSelect = (id) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(itemId => itemId !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleDelete = async (productId) => {
    const ok = await askConfirm({
      title: 'Delete this product?',
      message: 'It disappears from the marketplace. People who already bought it keep it in their library.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    
    if (isMockMode) {
      const updated = myProducts.filter(p => p.id !== productId);
      await updateProfile({ products: updated });
    } else {
      const { error } = await withTimeoutSafety(() => supabase.from('products').delete().eq('id', productId));
      if (error) {
        notify("Failed to delete product.");
        return;
      }
    }
    setMyProducts(myProducts.filter(p => p.id !== productId));
    setSelectedIds(selectedIds.filter(id => id !== productId));
  };

  // Mock mode only — real boosts are applied server-side (RPC / Stripe webhook).
  const handleBoost = async (productId, boostData) => {
    if (!isMockMode) return;
    const updated = myProducts.map(p => p.id === productId ? { ...p, boost: boostData } : p);
    await updateProfile({ products: updated });
  };

  // Real mode: the server already applied the boost; reflect it locally.
  const handleBoosted = (productId, boostedUntil) => {
    setMyProducts(prev => prev.map(p => p.id === productId ? { ...p, boosted_until: boostedUntil } : p));
    setBoostNotice({ type: 'success', text: 'Boost activated.' });
  };

  const renderBoostBadge = (product) => {
    const isBoosted = isMockMode 
      ? (product.boost && new Date(product.boost.endDate) > new Date())
      : (product.boosted_until && new Date(product.boosted_until) > new Date());
      
    if (!isBoosted) return null;
    
    const now = new Date();
    const endDate = new Date(isMockMode ? product.boost.endDate : product.boosted_until);
    
    if (endDate > now) {
      const diffMs = endDate - now;
      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      return (
        <span className="dp-boost-badge ml-xs">
          <Rocket size={10} /> Active ({days}d)
        </span>
      );
    }
    return null;
  };

  return (
    <div className="dashboard-products pb-3xl">
      <div className="dashboard-page-header mb-xl">
        <div>
          <h1 className="dashboard-title">{tx('Products')}</h1>
          <p className="dashboard-subtitle">{tx('Manage your digital products and assets.')}</p>
        </div>
        <div>
          <Link to="/dashboard/upload" className="btn btn-primary flex items-center gap-sm px-lg">
            <Plus size={18} /> {tx('New Product')}
          </Link>
        </div>
      </div>

      {boostNotice && (
        <div className={`dp-notice dp-notice-${boostNotice.type}`} role="status">
          <span>{boostNotice.text}</span>
          <button onClick={() => setBoostNotice(null)} aria-label="Dismiss">×</button>
        </div>
      )}

      {!isMockMode && !isPro(profile) && myProducts.length > 0 && (
        <div className="dp-notice dp-notice-info">
          <span>
            {myProducts.length}/{PLAN_LIMITS.free.maxProducts} products on the Free plan.
            {myProducts.length >= PLAN_LIMITS.free.maxProducts - 5 && ' '}
            {myProducts.length >= PLAN_LIMITS.free.maxProducts - 5 && !isNativeApp && <Link to="/pricing">{tx('Go Pro for unlimited products.')}</Link>}
          </span>
        </div>
      )}

      {/* Quick Stats Header */}
      {myProducts.length > 0 && (
        <div className="dp-stats-grid">
          <div className="dp-stat-card">
            <div className="dp-stat-header">
              <Box size={16} /> {tx('Total Products')}
            </div>
            <div className="dp-stat-value">{myProducts.length}</div>
          </div>
          <div className="dp-stat-card">
            <div className="dp-stat-header">
              <CheckSquare size={16} /> {tx('Published')}
            </div>
            <div className="dp-stat-value text-success">{publishedCount}</div>
          </div>
          <div className="dp-stat-card">
            <div className="dp-stat-header">
              <TrendingUp size={16} /> Downloads
            </div>
            <div className="dp-stat-value">{totalDownloads}</div>
          </div>
          <div className="dp-stat-card">
            <div className="dp-stat-header">
              <CircleDollarSign size={16} /> Revenue
            </div>
            <div className="dp-stat-value text-accent">{formatPrice(totalRevenue)}</div>
          </div>
        </div>
      )}

      {myProducts.length > 0 ? (
        <>
          <div className="dp-toolbar">
            <div className="dp-tabs">
              {['All', 'Published', 'Draft'].map(tab => (
                <button 
                  key={tab}
                  className={`dp-tab ${activeTab === tab ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>
            
            <div style={{ maxWidth: '300px', width: '100%' }}>
              <Input
                iconLeft={Search}
                placeholder={tx('Search products...')}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                clearable={true}
                onClear={() => setSearchQuery('')}
              />
            </div>
          </div>


          <div className="dp-list">
            {/* Header Row */}
            <div className="flex items-center px-md py-sm text-xs font-semibold text-secondary uppercase tracking-wider mb-xs">
              <div 
                className="mr-lg cursor-pointer hover:text-primary transition-colors" 
                onClick={handleSelectAll}
              >
                {selectedIds.length > 0 && selectedIds.length === filteredProducts.length ? <CheckSquare size={18} /> : <Square size={18} />}
              </div>
              <div className="flex-1">{tx('Product Details')}</div>
              <div className="w-[300px] text-right pr-2xl">{tx('Results')}</div>
            </div>
            {filteredProducts.length === 0 ? (
              <div className="text-center py-2xl text-secondary">{tx('No products found.')}</div>
            ) : (
              filteredProducts.map(product => {
                const title = getLocalizedString(product.title, baseLang);
                const isSelected = selectedIds.includes(product.id);
                const status = product.status || 'published';
                
                let thumbnailUrl = '';
                if (product.media && product.media.length > 0) {
                  const firstMedia = product.media[0];
                  thumbnailUrl = firstMedia.thumbUrl || (firstMedia.type === 'video' ? (firstMedia.posterUrl || thumbnailUrl) : firstMedia.url);
                } else if (product.images && product.images.length > 0) {
                  thumbnailUrl = product.images[0];
                }

                return (
                  <div key={product.id} className="dp-list-item">
                    <div 
                      className={`dp-item-checkbox ${isSelected ? 'checked' : ''}`} 
                      onClick={() => handleSelect(product.id)}
                    >
                      {isSelected ? <CheckSquare size={20} /> : <Square size={20} />}
                    </div>

                    {thumbnailUrl ? (
                      <img src={thumbnailUrl} alt="" className="dp-item-image" />
                    ) : (
                      <span className="dp-item-image dp-item-cover"><Cover category={product.category} seed={String(product.id)} /></span>
                    )}

                    <div className="dp-item-info">
                      <div className="dp-item-title">{title}</div>
                      <div className="dp-item-meta">
                        <span className={`dp-status ${status}`}>
                          {tx({ published: 'Live', draft: 'Draft', archived: 'Archived', pending: 'In review' }[status] || status)}
                        </span>
                        {isSaleActive(product) ? (
                          <span className="dp-sale-price">
                            <s>{formatPrice(product.price)}</s> {formatPrice(product.sale_price)}
                            <span className="dp-sale-badge">
                              {product.sale_ends_at ? tx('On sale until {{date}}', { date: new Date(product.sale_ends_at).toLocaleDateString(document.documentElement.lang || 'en') }) : tx('On sale')}
                            </span>
                          </span>
                        ) : (
                          <span>{formatPrice(product.price)}</span>
                        )}
                        <span>{catLabel(t, product.category)}</span>
                        {renderBoostBadge(product)}
                      </div>
                    </div>

                    <div className="dp-item-stats">
                      <div className="dp-stat-group">
                        <span className="label">{tx('Sales')}</span>
                        <span className="value">{product.sales_count || 0}</span>
                      </div>
                      <div className="dp-stat-group">
                        <span className="label">{tx('Revenue')}</span>
                        <span className="value text-success">{formatPrice(Number(product.revenue || 0))}</span>
                      </div>
                    </div>

                    <div className="dp-item-actions">
                      <Link to={`/product/${product.id}`} className="dp-btn-icon" title={tx('See the public page')} aria-label={tx('See the public page')}>
                        <Eye size={18} />
                      </Link>
                      <button 
                        className="dp-btn-icon" 
                        title={tx('Boost Product')}
                        onClick={() => setBoostModalProduct(product)}
                      >
                        <Rocket size={18} />
                      </button>
                      <Link to={`/dashboard/upload?edit=${product.id}`} state={{ product }}>
                        <button className="dp-btn-icon" title={tx('Edit')}>
                          <Edit size={18} />
                        </button>
                      </Link>
                      <button 
                        className="dp-btn-icon danger" 
                        title={tx('Delete')}
                        onClick={() => handleDelete(product.id)}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        <EmptyState mood="idle" title={tx('No products yet')} text={tx('Create your first product to start selling digital assets to your audience.')} action={tx('Create First Product')} to="/dashboard/upload" />
      )}

      {boostModalProduct && (
        <BoostModal 
          isOpen={!!boostModalProduct} 
          onClose={() => setBoostModalProduct(null)} 
          product={boostModalProduct} 
          onBoost={handleBoost}
          onBoosted={handleBoosted}
        />
      )}
    </div>
  );
}
