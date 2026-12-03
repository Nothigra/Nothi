import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Search, SlidersHorizontal, ArrowRight, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { queryPublicProducts } from '../api/productApi';
import ProductCard from '../components/product/ProductCard';
import { CardSkeleton } from '../components/market/ProductRail';
import FilterPanel from '../components/market/FilterPanel';
import CatTabs from '../components/market/CatTabs';
import Cover from '../components/market/Cover';
import { PRICES } from '../components/market/filters';
import { catLabel } from '../components/market/cats';
import { useUiPrefs } from '../lib/uiPrefs';
import { getLocalizedString } from '../utils/i18nHelpers';
import { getThumbnailUrl } from '../utils/mediaHelpers';
import { MOCK_CREATORS } from '../lib/seed';
import tx from '../lib/tx';
import '../components/market/market.css';
import './MarketplacePage.css';
import './HomePage.css';

/* a block of products with its title and a link to all of them */
function Shelf({ title, sub, to, items, loading, n = 8 }) {
  if (!loading && !items?.length) return null;
  return (
    <section className="shelf" data-reveal>
      <header className="shelf-h">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <Link to={to} className="shelf-all">{tx('See all')}<ArrowRight size={15} strokeWidth={2} aria-hidden="true" /></Link>
      </header>
      <div className="pgrid pgrid-4">
        {loading
          ? Array.from({ length: n }, (_, i) => <CardSkeleton key={i} />)
          : items.slice(0, n).map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </section>
  );
}

/* the hero's stack of the three most popular products; the front one changes by itself */
function PickStack({ products }) {
  const { i18n, t } = useTranslation();
  const { formatPrice } = useCurrency();
  const [front, setFront] = useState(0);
  const [hold, setHold] = useState(false);
  const n = products.length;
  useEffect(() => {
    if (n < 2 || hold || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => setFront((f) => (f + 1) % n), 4200);
    return () => clearInterval(id);
  }, [n, hold]);
  if (!n) return <div className="pick pick-empty" aria-hidden="true"><span className="pick-card sk" /></div>;
  const lang = (i18n.language || 'en').split('-')[0];

  return (
    <div className="pick" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      {products.map((p, i) => {
        const pos = (i - front + n) % n; // 0 = front
        const thumb = getThumbnailUrl(p);
        const title = getLocalizedString(p.title, lang);
        const now = Number(p.sale_price ?? p.salePrice ?? p.price) || 0;
        const by = p.creator_username || p.creatorName || MOCK_CREATORS.find((c) => c.id === (p.creator_id || p.seller_id))?.username;
        return (
          <Link
            key={p.id}
            to={`/product/${p.id}`}
            state={{ product: p }}
            className="pick-card"
            data-pos={pos}
            tabIndex={pos === 0 ? 0 : -1}
            aria-hidden={pos !== 0}
          >
            <span className="pick-media">
              {thumb ? <img src={thumb} alt="" /> : <Cover category={p.category} seed={String(p.id)} />}
            </span>
            <span className="pick-info">
              <small>{tx('Popular this week')} · {catLabel(t, p.category)}</small>
              <b>{title}</b>
              <span className="pick-row">
                <span>{by}</span>
                <strong>{now === 0 ? tx('Free') : formatPrice(now)}</strong>
              </span>
            </span>
          </Link>
        );
      })}
      <div className="pick-dots" role="tablist" aria-label={tx('Popular this week')}>
        {products.map((p, i) => (
          <button key={p.id} type="button" role="tab" aria-selected={i === front} aria-label={`${i + 1}`} onClick={() => setFront(i)} />
        ))}
      </div>
    </div>
  );
}

/**
 * Home: a short hero with the search, then the shop itself —
 * filters on the left (they open on demand), popular, new, open a shop, see everything.
 */
export default function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated, isMockMode, isLoading } = useAuth();
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');
  const [fOpen, setFOpen] = useState(false);
  const [, setPrefs] = useUiPrefs();

  useEffect(() => {
    if (isLoading) return undefined;
    let alive = true;
    const get = (opts) => queryPublicProducts(opts, isMockMode).then((r) => r.items || []);
    Promise.all([
      get({ sort: 'popular', limit: 11 }),
      get({ sort: 'newest', limit: 8 }),
      get({ free: true, sort: 'popular', limit: 4 }),
    ]).then(([popular, fresh, free]) => { if (alive) setData({ popular, fresh, free }); });
    return () => { alive = false; };
  }, [isMockMode, isLoading]);

  const loading = !data;
  const picks = data?.popular.slice(0, 3) || [];
  const popular = data ? (data.popular.length > 6 ? data.popular.slice(3) : data.popular) : [];

  const search = (e) => {
    e.preventDefault();
    const s = q.trim();
    navigate(s ? `/marketplace?q=${encodeURIComponent(s)}` : '/marketplace');
  };

  // a filter chosen here opens Explore with that filter (and the panel still open)
  const go = (key, value) => {
    setPrefs({ filters: true });
    const v = Array.isArray(value) ? value.join(',') : value;
    navigate(v ? `/marketplace?${key}=${encodeURIComponent(v)}` : '/marketplace');
  };

  return (
    <div className="mk-page home2">
      <section className="hero2">
        <div className="hero2-t">
          <h1>
            <span className="hl"><span>{tx('Assets for video editors,')}</span></span>
            <span className="hl"><span>{tx('made by video editors.')}</span></span>
          </h1>
          <p className="hero2-p">{tx('Transitions, LUTs, sound effects and templates for After Effects, Premiere Pro, DaVinci Resolve and more.')}</p>
          <form className="hero2-search" role="search" onSubmit={search}>
            <Search size={18} strokeWidth={1.9} aria-hidden="true" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tx('Search a preset, a LUT, a sound…')}
              aria-label={tx('Search')}
              enterKeyHint="search"
            />
            <button type="submit" className="btn btn-primary">{tx('Search')}</button>
          </form>
          <div className="hero2-try">
            <span>{tx('Try:')}</span>
            {['Transitions', 'LUT', 'Glitch', 'Whoosh'].map((w) => (
              <Link key={w} to={`/marketplace?q=${encodeURIComponent(w)}`}>{w}</Link>
            ))}
          </div>
        </div>
        <PickStack products={picks} />
      </section>

      <div className="xp-tools home2-tools">
        <button type="button" className={`fbtn${fOpen ? ' on' : ''}`} onClick={() => setFOpen((o) => !o)} aria-expanded={fOpen}>
          <SlidersHorizontal size={16} strokeWidth={1.9} aria-hidden="true" />
          <span>{tx('Filters')}</span>
        </button>
        <CatTabs active="" showMarker={false} hrefFor={(id) => (id ? `/marketplace?category=${id}` : '/marketplace')} />
      </div>

      <div className={`xp-body${fOpen ? ' fopen' : ''}`}>
        <aside className="xp-side" aria-label={tx('Filters')} inert={!fOpen || undefined}>
          <div className="xp-side-in">
            <FilterPanel
              value={{ software: [], style: [], price: PRICES[0], rating: 0 }}
              onToggle={(key, cur, v) => go(key, [v])}
              onSet={go}
              onClear={() => {}}
              onClose={() => setFOpen(false)}
            />
          </div>
        </aside>

        <div className="xp-main home2-main">
          <Shelf title={tx('Most popular')} sub={tx('What editors are buying this week.')} to="/marketplace?sort=popular" items={popular} loading={loading} />
          <Shelf title={tx('Newest')} sub={tx('Just published by the creators.')} to="/marketplace?sort=newest" items={data?.fresh} loading={loading} />

          <aside className="shopband" data-reveal>
            <span className="shopband-i"><Store size={22} strokeWidth={1.7} aria-hidden="true" /></span>
            <div>
              <h2>{tx('Open your shop in two minutes')}</h2>
              <p>{tx('Free to start. You keep 95% of each sale, and you withdraw whenever you want.')}</p>
            </div>
            <Link to={isAuthenticated ? '/dashboard/upload' : '/login'} className="btn btn-primary">
              {isAuthenticated ? tx('Publish a product') : tx('Open my shop')}
            </Link>
          </aside>

          <Shelf title={tx('Free to download')} sub={tx('Try a creator before you buy from them.')} to="/marketplace?price=free" items={data?.free} n={4} />

          <div className="home2-end" data-reveal>
            <Link to="/marketplace" className="btn btn-outline btn-lg">{tx('See the whole marketplace')}<ArrowRight size={17} strokeWidth={2} aria-hidden="true" /></Link>
          </div>
        </div>
      </div>
    </div>
  );
}
