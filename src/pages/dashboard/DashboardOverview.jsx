import { useState, useEffect, useMemo } from 'react';
import { supabase, withTimeoutSafety } from '../../lib/supabase';
import { getSellerEarnings } from '../../api/billingApi';
import { 
  DollarSign, TrendingUp, Package, ShoppingBag, Plus, 
  ArrowRight, Settings, CheckCircle2, Circle, Users, Globe, Eye,
  MessageSquare, Heart
} from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
const orders = [];
import './DashboardOverview.css';
import SellerPulse from '../../components/v2/SellerPulse';
import tx from '../../lib/tx';


export default function DashboardOverview() {
  const { profile, isMockMode } = useAuth();
  // Earnings and charged amounts are real euros, whatever display currency is picked.
  const { formatEur: formatPrice } = useCurrency();
  const [timeRange, setTimeRange] = useState('30d');
  const [realProducts, setRealProducts] = useState([]);
  const [realOrders, setRealOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [earnings, setEarnings] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      if (isMockMode || !profile?.id) return;
      
      try {
        const [productsRes, ordersRes, earningsRes] = await Promise.all([
          withTimeoutSafety(() => supabase.from('products').select('*').eq('seller_id', profile.id)),
          withTimeoutSafety(() => supabase.from('purchases')
            .select('id, purchased_at, price_paid, status, product:products(title), buyer:public_profiles!buyer_id(username, avatar_url)')
            .eq('seller_id', profile.id)
            .order('purchased_at', { ascending: false })
            .limit(4)),
          getSellerEarnings(profile.id).catch((err) => {
            console.error('Error fetching earnings:', err);
            return null;
          }),
        ]);

        if (productsRes.data) setRealProducts(productsRes.data);
        if (ordersRes.data) setRealOrders(ordersRes.data);
        setEarnings(earningsRes);
      } catch (err) {
        console.error('Error loading dashboard overview:', err);
      } finally {
        setLoadingOrders(false);
      }
    };

    fetchData();
  }, [profile?.id, isMockMode]);

  const products = isMockMode ? (profile?.products || []) : realProducts;
  const displayOrders = isMockMode ? orders : realOrders.map(o => ({
    id: o.id,
    product: o.product?.title || 'Unknown Product',
    customer: o.buyer?.username || 'Guest',
    email: o.buyer?.email || '',
    date: o.purchased_at,
    amount: o.price_paid,
    status: o.status
  }));
  const totalSales = products.reduce((sum, p) => sum + (p.sales_count || 0), 0);
  // products.revenue = gross amount paid by buyers, in euros
  const totalRevenue = products.reduce((sum, p) => sum + Number(p.revenue || 0), 0);
  const totalViews = products.reduce((sum, p) => sum + (p.views || 0), 0);
  // Store-wide totals include sales of products that were later deleted, so
  // they come from the purchase history / profile counters, not from summing
  // the products that still exist (the per-product table does that).
  const grossSales = isMockMode ? totalRevenue : (earnings ? earnings.grossCents / 100 : null);
  const totalOrders = isMockMode ? totalSales : Math.max(profile?.sales_count || 0, totalSales);
  const publishedCount = products.filter(p => (p.status || 'published') === 'published').length;
  // Real mode: seller's share after fees + what's still waiting to be transferred.
  // Mock mode keeps the simulated balance.
  const netEarnings = isMockMode ? totalRevenue : (earnings ? earnings.netCents / 100 : null);
  const pendingEarnings = isMockMode ? (profile?.balance || 0) / 100 : (earnings ? earnings.pendingCents / 100 : null);

  const sortedTopProducts = useMemo(() => {
    return [...products].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0)).slice(0, 5);
  }, [products]);
  const productsBySales = useMemo(
    () => [...products].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0)),
    [products]
  );

  // Calculate completion percentage
  const steps = [
    { id: 'profile', label: tx('Complete profile'), done: !!(profile?.username && (profile?.avatar_url || profile?.bio)), to: '/dashboard/settings' },
    { id: 'payment', label: tx('Connect payouts'), done: !!(profile?.stripe_account_id || profile?.paypal_email), to: '/dashboard/payouts' },
    { id: 'product', label: tx('Publish first product'), done: products.length > 0, to: '/dashboard/upload' },
    { id: 'sale', label: tx('Make first sale'), done: totalOrders > 0, to: `/creator/${profile?.username || ''}` }
  ];
  const completedSteps = steps.filter(s => s.done).length;
  const isNew = products.length === 0 && totalOrders === 0;
  const completionPercentage = Math.round((completedSteps / steps.length) * 100);

  return (
    <div className="dashboard-overview">
      {/* Premium Hero */}
      <div className="premium-hero">
        <div>
          <h1 className="dashboard-title text-3xl mb-xs">{tx('Hi {{name}}', { name: profile?.username || '' })}</h1>
          <p className="text-secondary text-lg">
            {publishedCount === 0
              ? tx('Your shop is ready for its first asset.')
              : tx('{{n}} assets online', { n: publishedCount })}
            {pendingEarnings > 0 ? <> · {tx('{{amount}} on its way to you', { amount: formatPrice(pendingEarnings) })}</> : null}
          </p>
        </div>
        
        <div className="hero-stats-row">
          <div className="hero-stat">
            <span className="text-sm text-secondary">{tx('Net Earnings')}</span>
            <span className="text-2xl font-bold">{netEarnings === null ? '…' : formatPrice(netEarnings)}</span>
          </div>
          <div className="hero-stat">
            <Link to="/dashboard/payouts" className="text-sm text-secondary">{tx('To Be Transferred')}</Link>
            <span className="text-2xl font-bold">{pendingEarnings === null ? '…' : formatPrice(pendingEarnings)}</span>
          </div>
          <div className="hero-stat">
            <span className="text-sm text-secondary">{tx('Total Orders')}</span>
            <span className="text-2xl font-bold">{totalOrders}</span>
          </div>
        </div>
      </div>

      {isNew && <SetupCard steps={steps} completionPercentage={completionPercentage} highlight />}

      {!isNew && <SellerPulse />}

      {/* Quick Links — mobile only: sidebar isn't reachable on mobile, so this is
          the primary way to get to the rest of the dashboard from a phone.
          Grouped by theme (rather than one flat list of 10) so it reads at
          a glance instead of requiring the user to scan every icon. */}
      <div className="dashboard-quick-links-groups mb-2xl">
        <div className="quick-links-group">
          <h4 className="quick-links-group-title">{tx('Sell')}</h4>
          <div className="dashboard-quick-links">
            <Link to="/dashboard/upload" className="quick-link-card">
              <span className="quick-link-icon"><Plus size={20} /></span>
              <span>{tx('Publish')}</span>
            </Link>
            <Link to="/dashboard/products" className="quick-link-card">
              <span className="quick-link-icon"><Package size={20} /></span>
              <span>{tx('Products')}</span>
            </Link>
            <Link to="/dashboard/payouts" className="quick-link-card">
              <span className="quick-link-icon"><DollarSign size={20} /></span>
              <span>{tx('Payouts')}</span>
            </Link>
            <Link to={`/creator/${profile?.username || ''}`} className="quick-link-card">
              <span className="quick-link-icon"><Globe size={20} /></span>
              <span>{tx('My Shop')}</span>
            </Link>
          </div>
        </div>

        <div className="quick-links-group">
          <h4 className="quick-links-group-title">{tx('Buy & Connect')}</h4>
          <div className="dashboard-quick-links">
            <Link to="/dashboard/purchases" className="quick-link-card">
              <span className="quick-link-icon"><ShoppingBag size={20} /></span>
              <span>{tx('Purchases')}</span>
            </Link>
            <Link to="/dashboard/wishlist" className="quick-link-card">
              <span className="quick-link-icon"><Heart size={20} /></span>
              <span>{tx('Wishlist')}</span>
            </Link>
            <Link to="/dashboard/following" className="quick-link-card">
              <span className="quick-link-icon"><Users size={20} /></span>
              <span>{tx('Following')}</span>
            </Link>
            <Link to="/dashboard/messages" className="quick-link-card">
              <span className="quick-link-icon"><MessageSquare size={20} /></span>
              <span>Messages</span>
            </Link>
          </div>
        </div>

        <div className="quick-links-group">
          <h4 className="quick-links-group-title">{tx('Account')}</h4>
          <div className="dashboard-quick-links">
            <Link to="/dashboard/badges" className="quick-link-card">
              <span className="quick-link-icon"><CheckCircle2 size={20} /></span>
              <span>{tx('My Badges')}</span>
            </Link>
            <Link to="/dashboard/settings" className="quick-link-card">
              <span className="quick-link-icon"><Settings size={20} /></span>
              <span>{tx('Settings')}</span>
            </Link>
          </div>
        </div>
      </div>

      {!isNew && (<>
      {/* Premium Stats Grid */}
      <div className="stats-grid stats-grid-3 mb-2xl">
        <div className="premium-stat-card">
          <div className="flex justify-between items-start mb-md">
            <div className="stat-icon-wrapper text-accent bg-accent-subtle">
              <DollarSign size={20} />
            </div>
          </div>
          <p className="text-sm text-secondary mb-xs">{tx('Gross Sales')}</p>
          <h3 className="text-3xl font-bold">{grossSales === null ? '…' : formatPrice(grossSales)}</h3>
        </div>

        <div className="premium-stat-card">
          <div className="flex justify-between items-start mb-md">
            <div className="stat-icon-wrapper text-accent bg-accent-subtle">
              <Eye size={20} />
            </div>
          </div>
          <p className="text-sm text-secondary mb-xs">{tx('Product Views')}</p>
          <h3 className="text-3xl font-bold">{totalViews}</h3>
        </div>

        <div className="premium-stat-card">
          <div className="flex justify-between items-start mb-md">
            <div className="stat-icon-wrapper text-accent bg-accent-subtle">
              <TrendingUp size={20} />
            </div>
          </div>
          <p className="text-sm text-secondary mb-xs">{tx('Conversion Rate')}</p>
          <h3 className="text-3xl font-bold">{totalViews > 0 ? ((totalSales / totalViews) * 100).toFixed(1) : '0.0'}%</h3>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-xl mb-2xl">
        {/* Per-Product Performance — table on desktop/tablet */}
        <div className="settings-card m-0 lg:col-span-3 mb-2xl product-performance-table-view">
          <div className="card-header border-b border-border pb-md mb-0">
            <h3 className="card-title text-base flex items-center gap-xs"><Package size={18} className="text-secondary" /> {tx('Per-Product Performance')}</h3>
          </div>
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="dashboard-table w-full">
                <thead>
                  <tr>
                    <th className="pl-xl">{tx('Product')}</th>
                    <th className="text-right">{tx('Views')}</th>
                    <th className="text-right">{tx('Sales')}</th>
                    <th className="text-right">{tx('Revenue')}</th>
                    <th className="text-right pr-xl">{tx('Conversion')}</th>
                  </tr>
                </thead>
                <tbody>
                  {products.length === 0 && (
                    <tr>
                      <td colSpan="5" className="text-center py-xl text-secondary italic">{tx('No products yet.')}</td>
                    </tr>
                  )}
                  {productsBySales.map(p => {
                    const views = p.views || 0;
                    const sales = p.sales_count || 0;
                    const revenue = p.revenue || 0;
                    const conv = views > 0 ? ((sales / views) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={p.id}>
                        <td className="pl-xl py-md font-medium">{p.title}</td>
                        <td className="text-right py-md">{views}</td>
                        <td className="text-right py-md text-accent font-medium">{sales}</td>
                        <td className="text-right py-md">{formatPrice(revenue)}</td>
                        <td className="text-right pr-xl py-md text-emerald-500">{conv}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Per-Product Performance — stacked cards on mobile (a 5-column
            table doesn't fit a phone screen without cramping or scrolling) */}
        <div className="settings-card m-0 lg:col-span-3 mb-2xl product-performance-card-view">
          <div className="card-header border-b border-border pb-md mb-0">
            <h3 className="card-title text-base flex items-center gap-xs"><Package size={18} className="text-secondary" /> {tx('Per-Product Performance')}</h3>
          </div>
          <div className="card-body p-0">
            {products.length === 0 ? (
              <p className="text-center py-xl text-secondary italic">{tx('No products yet.')}</p>
            ) : (
              productsBySales.map(p => {
                const views = p.views || 0;
                const sales = p.sales_count || 0;
                const revenue = p.revenue || 0;
                const conv = views > 0 ? ((sales / views) * 100).toFixed(1) : '0.0';
                return (
                  <div key={p.id} className="perf-mobile-card">
                    <div className="perf-mobile-card-title">{p.title}</div>
                    <div className="perf-mobile-card-stats">
                      <div className="perf-mobile-stat">
                        <span className="perf-mobile-stat-value">{views}</span>
                        <span className="perf-mobile-stat-label">{tx('Views')}</span>
                      </div>
                      <div className="perf-mobile-stat">
                        <span className="perf-mobile-stat-value text-accent">{sales}</span>
                        <span className="perf-mobile-stat-label">{tx('Sales')}</span>
                      </div>
                      <div className="perf-mobile-stat">
                        <span className="perf-mobile-stat-value">{formatPrice(revenue)}</span>
                        <span className="perf-mobile-stat-label">{tx('Revenue')}</span>
                      </div>
                      <div className="perf-mobile-stat">
                        <span className="perf-mobile-stat-value" style={{ color: 'var(--color-success, #10b981)' }}>{conv}%</span>
                        <span className="perf-mobile-stat-label">{tx('Conv.')}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className={`dashboard-grid ${completionPercentage < 100 ? 'two-cols' : ''} mb-2xl`}>
        {/* Recent Orders */}
        <div className="settings-card m-0 flex flex-col h-full">
          <div className="card-header flex justify-between items-center border-b border-border pb-md mb-0">
            <h3 className="card-title text-lg">{tx('Recent Orders')}</h3>
          </div>
          <div className="card-body p-0 flex-1">
            {displayOrders.length === 0 ? (
              <p className="text-sm text-secondary" style={{ padding: '24px', textAlign: 'center' }}>
                {tx('No orders yet. Your sales will show up here.')}
              </p>
            ) : (
            <table className="dashboard-table w-full recent-orders-table">
              <thead>
                <tr>
                  <th className="text-xs uppercase text-secondary font-semibold pl-xl">{tx('Product')}</th>
                  <th className="text-xs uppercase text-secondary font-semibold col-date">{tx('Date')}</th>
                  <th className="text-xs uppercase text-secondary font-semibold pr-xl text-right">{tx('Amount')}</th>
                </tr>
              </thead>
              <tbody>
                {displayOrders.slice(0, 4).map(o => (
                  <tr key={o.id}>
                    <td className="pl-xl py-md">
                      <div className="font-medium text-sm text-primary">{o.product}</div>
                      <div className="text-xs text-secondary">{o.customer}</div>
                    </td>
                    <td className="text-sm text-secondary py-md col-date">{new Date(o.date).toLocaleDateString(document.documentElement.lang || 'en')}</td>
                    <td className="text-sm font-medium pr-xl text-right py-md">{formatPrice(o.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
          </div>
        </div>

        {completionPercentage < 100 && <SetupCard steps={steps} completionPercentage={completionPercentage} />}
      </div>
      </>)}
    </div>
  );
}

/* "Ta boutique" checklist: each step opens the page where you do it */
function SetupCard({ steps, completionPercentage, highlight = false }) {
  return (
    <div className={`settings-card m-0 setup-card${highlight ? ' setup-card-hl mb-2xl' : ''}`}>
      <div className="card-header border-b border-border pb-md mb-lg">
        <h3 className="card-title text-lg">{tx('Store Setup')}</h3>
        {highlight && <p className="text-sm text-secondary mt-xs">{tx('Four steps and you can sell.')}</p>}
      </div>
      <div className="card-body pt-0">
        <div className="flex justify-between items-end mb-sm">
          <span className="text-3xl font-bold">{completionPercentage}%</span>
        </div>
        <div className="completion-progress-bar">
          <div className="completion-progress-fill" style={{ width: `${completionPercentage}%` }}></div>
        </div>
        <div className="flex flex-col mt-md">
          {steps.map((step) => (
            <Link key={step.id} to={step.to} className="completion-item py-xs">
              <div className={`completion-icon ${step.done ? 'done' : 'pending'}`}>
                {step.done ? <CheckCircle2 size={16} /> : <Circle size={16} />}
              </div>
              <span className={`text-sm ${step.done ? 'text-secondary line-through' : 'text-primary font-medium'}`}>{step.label}</span>
              {!step.done && <ArrowRight size={15} className="setup-go" />}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
