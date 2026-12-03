import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Store, Download, ShieldCheck, Users, Star, X, Plus, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { queryPublicProducts, getMarketStats } from '../api/productApi';
import ProductCard from '../components/product/ProductCard';
import { CardSkeleton } from '../components/market/ProductRail';
import FilterPanel from '../components/market/FilterPanel';
import CatTabs from '../components/market/CatTabs';
import KindSwitch from '../components/market/KindSwitch';
import SoftwareMarquee from '../components/market/SoftwareMarquee';
import { ServiceCard } from './v2/ServicesPages';
import { listServices } from '../api/v2Api';
import Cover from '../components/market/Cover';
import { PRICES } from '../components/market/filters';
import { swMark, swList } from '../components/market/software';
import { getTopSellers } from '../api/leaderboardApi';
import { useCart } from '../context/CartContext';
import { getLocalizedString } from '../utils/i18nHelpers';
import { getThumbnailUrl } from '../utils/mediaHelpers';
import { MOCK_CREATORS } from '../lib/seed';
import tx from '../lib/tx';
import { NiFilters, NiSearch } from '../components/icons/NothiIcons';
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
      <div className="pgrid">
        {loading
          ? Array.from({ length: n }, (_, i) => <CardSkeleton key={i} />)
          : items.slice(0, n).map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </section>
  );
}

/* the big "pick of the week" banner */
function Featured({ p }) {
  const { i18n } = useTranslation();
  const { formatPrice } = useCurrency();
  const cart = useCart();
  const lang = (i18n.language || 'en').split('-')[0];
  const title = getLocalizedString(p.title, lang);
  const desc = getLocalizedString(p.description, lang);
  const thumb = getThumbnailUrl(p);
  const price = Number(p.price) || 0;
  const now = Number(p.sale_price ?? p.salePrice ?? p.price) || 0;
  const by = p.creator_username || p.creatorName || MOCK_CREATORS.find((c) => c.id === (p.creator_id || p.seller_id))?.username;
  const inCart = cart?.isInCart?.(p.id);
  const sw = swList(p);
  return (
    <section className="feat" data-reveal>
      <Link to={`/product/${p.id}`} state={{ product: p }} className="feat-media" tabIndex={-1} aria-hidden="true">
        {thumb ? <img src={thumb} alt="" /> : <Cover category={p.category} seed={`${p.id}-f`} />}
      </Link>
      <div className="feat-t">
        <small className="feat-k">{tx('Pick of the week')}</small>
        <h2><Link to={`/product/${p.id}`} state={{ product: p }}>{title}</Link></h2>
        {desc && <p>{desc}</p>}
        {sw.length > 0 && (
          <ul className="feat-sw" aria-label={tx('Works with')}>
            {sw.map((s) => <li key={s}><i>{swMark(s)}</i>{s}</li>)}
          </ul>
        )}
        <div className="feat-buy">
          <span className="feat-price">
            <b>{now === 0 ? tx('Free') : formatPrice(now)}</b>
            {now < price && <s>{formatPrice(price)}</s>}
          </span>
          <span className="feat-by">{tx('by')} <Link to={`/creator/${by}`}>{by}</Link></span>
        </div>
        <div className="feat-cta">
          <Link to={`/product/${p.id}`} state={{ product: p }} className="btn btn-primary">{tx('See the product')}</Link>
          {now > 0 && (
            <button type="button" className="btn btn-outline" onClick={() => (inCart ? cart.openCart() : cart.addItem(p))}>
              {inCart ? <Check size={16} /> : <Plus size={16} />}{inCart ? tx('In your cart') : tx('Add to cart')}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

/* collections: products grouped by editing style */
const COLLECTIONS = [
  { style: 'YouTube', title: 'For YouTube', sub: 'Intros, lower thirds, end screens' },
  { style: 'Movie', title: 'Cinema look', sub: 'Grades and film textures' },
  { style: 'Transitions', title: 'Transitions that hit', sub: 'Smooth, fast, seamless' },
  { style: 'Motion Design', title: 'Motion design', sub: 'Titles, shapes, callouts' },
  { style: 'Typography', title: 'Typography', sub: 'Animated text and titles' },
  { style: 'Shorts', title: 'Shorts & trends', sub: 'Vertical edits that move' },
];
function Collections({ pool }) {
  const list = COLLECTIONS
    .map((c) => ({ ...c, items: pool.filter((p) => (p.style || []).includes(c.style)) }))
    .filter((c) => c.items.length > 0)
    .slice(0, 4);
  if (list.length < 2) return null;
  return (
    <section className="shelf" data-reveal>
      <header className="shelf-h">
        <div><h2>{tx('Collections')}</h2><p>{tx('Picked by style, to find a whole look at once.')}</p></div>
      </header>
      <div className="colls">
        {list.map((c) => (
          <Link key={c.style} to={`/marketplace?style=${encodeURIComponent(c.style)}`} className="coll">
            <span className={`coll-m n${Math.min(c.items.length, 3)}`}>
              {c.items.slice(0, 3).map((p, i) => {
                const th = getThumbnailUrl(p);
                return <span key={p.id} className={`coll-c c${i}`}>{th ? <img src={th} alt="" /> : <Cover category={p.category} seed={`${p.id}-c`} />}</span>;
              })}
            </span>
            <span className="coll-t">
              <b>{tx(c.title)}</b>
              <small>{tx(c.items.length === 1 ? '1 product' : '{{n}} products', { n: c.items.length })}</small>
            </span>
            <ArrowRight className="coll-go" size={17} strokeWidth={2} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}

/* creators worth following */
function Creators({ list }) {
  if (!list.length) return null;
  return (
    <section className="shelf" data-reveal>
      <header className="shelf-h">
        <div><h2>{tx('Creators to follow')}</h2><p>{tx('The shops editors buy from the most.')}</p></div>
        <Link to="/best-sellers" className="shelf-all">{tx('See all')}<ArrowRight size={15} strokeWidth={2} aria-hidden="true" /></Link>
      </header>
      <div className="crs">
        {list.slice(0, 6).map((c, i) => (
          <Link key={c.id || c.username} to={`/creator/${c.username}`} className="cr">
            <span className="cr-av">{c.avatar_url ? <img src={c.avatar_url} alt="" /> : (c.username || '?').charAt(0).toUpperCase()}</span>
            <b>{c.username}</b>
            <small>{c.products_count ? tx('{{n}} products', { n: c.products_count }) : tx('Creator on Nothi')}</small>
            <span className="cr-rank">#{c.rank || i + 1}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

const NO_FILTERS = { category: '', software: [], style: [], price: '', rating: 0 };

/**
 * Home: a short hero with the search, what makes Nothi safe, then the shop —
 * pick of the week, popular, collections, new, creators, open a shop, free, everything.
 * The filters work right here: the shelves give way to the results.
 */
export default function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated, isMockMode, isLoading } = useAuth();
  const [data, setData] = useState(null);
  const [creators, setCreators] = useState([]);
  const [stats, setStats] = useState(null);
  const [services, setServices] = useState([]);
  const [q, setQ] = useState('');
  const [fOpen, setFOpen] = useState(false);
  const [f, setF] = useState(NO_FILTERS);
  const [res, setRes] = useState(null);

  useEffect(() => {
    if (isLoading) return undefined;
    let alive = true;
    const get = (opts) => queryPublicProducts(opts, isMockMode).then((r) => r.items || []);
    Promise.all([
      get({ sort: 'popular', limit: 60 }),
      get({ sort: 'newest', limit: 8 }),
      get({ free: true, sort: 'popular', limit: 4 }),
    ]).then(([pool, fresh, free]) => { if (alive) setData({ pool, fresh, free }); });
    getTopSellers(false, isMockMode).then((l) => { if (alive) setCreators(l || []); }).catch(() => {});
    getMarketStats(isMockMode).then((st) => { if (alive) setStats(st); });
    listServices().then((l) => { if (alive) setServices(l || []); }).catch(() => {});
    return () => { alive = false; };
  }, [isMockMode, isLoading]);

  // the hero's search replaces the one of the top bar while it is on screen
  useEffect(() => {
    const el = document.querySelector('.hero2-search');
    const root = document.documentElement;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => root.classList.toggle('hero-search-on', e.isIntersecting), { rootMargin: '-70px 0px 0px 0px' });
    io.observe(el);
    return () => { io.disconnect(); root.classList.remove('hero-search-on'); };
  }, []);

  // ---------- filters, in place ----------
  const price = PRICES.find((x) => x.id === f.price) || PRICES[0];
  const nActive = (f.category ? 1 : 0) + f.software.length + f.style.length + (f.price ? 1 : 0) + (f.rating ? 1 : 0);
  const fKey = JSON.stringify(f);
  useEffect(() => {
    if (!nActive || isLoading) return undefined;
    let alive = true;
    const cur = JSON.parse(fKey);
    const pr = PRICES.find((x) => x.id === cur.price) || PRICES[0];
    queryPublicProducts({
      category: cur.category || 'all', software: cur.software, style: cur.style,
      free: pr.free ? true : undefined, priceMin: pr.min, priceMax: pr.max,
      minRating: cur.rating || undefined, sort: 'popular', limit: 24,
    }, isMockMode).then((r) => { if (alive) setRes({ key: fKey, items: r.items || [], count: r.count ?? (r.items || []).length }); });
    return () => { alive = false; };
  }, [fKey, nActive, isMockMode, isLoading]);
  const toggleIn = (key, cur, v) => setF((o) => ({ ...o, [key]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] }));
  const setOne = (key, v) => setF((o) => ({ ...o, [key]: key === 'rating' ? (v ? Number(v) : 0) : v }));
  const exploreHref = useMemo(() => {
    const sp = new URLSearchParams();
    if (f.category) sp.set('category', f.category);
    if (f.software.length) sp.set('software', f.software.join(','));
    if (f.style.length) sp.set('style', f.style.join(','));
    if (f.price) sp.set('price', f.price);
    if (f.rating) sp.set('rating', String(f.rating));
    const s = sp.toString();
    return `/marketplace${s ? `?${s}` : ''}`;
  }, [f]);

  const loading = !data;
  const pool = data?.pool || [];
  const popular = pool.slice(0, 8);
  const featured = pool.length > 12 ? pool[8] : null;
  const resLoading = nActive > 0 && res?.key !== fKey;

  const search = (e) => {
    e.preventDefault();
    const s = q.trim();
    navigate(s ? `/marketplace?q=${encodeURIComponent(s)}` : '/marketplace');
  };

  return (
    <div className="mk-page home2">
      <section className="hero2">
        <h1>
          <span className="hl"><span>{tx('Assets for video editors,')}</span></span>
          <span className="hl"><span className="f-em">{tx('made by video editors.')}</span></span>
        </h1>
        <p className="hero2-p">{tx('Transitions, LUTs, sound effects and templates for After Effects, Premiere Pro, DaVinci Resolve and more.')}</p>
        <form className="hero2-search" role="search" onSubmit={search}>
          <NiSearch size={22} aria-hidden="true" />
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
        <div className="hero2-under">
          <div className="hero2-try">
            <span>{tx('Try:')}</span>
            {['Transitions', 'LUT', 'Glitch', 'Whoosh'].map((w) => (
              <Link key={w} to={`/marketplace?q=${encodeURIComponent(w)}`}>{w}</Link>
            ))}
          </div>
          <Link to="/marketplace" className="hero2-browse">
            {tx('Browse the whole marketplace')}<ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
        <ul className="proof" aria-label={tx('Why buy on Nothi')}>
          <li><ShieldCheck size={16} strokeWidth={1.9} aria-hidden="true" />{tx('Secure payment by Stripe')}</li>
          {stats?.creators > 0 && (
            <li><Users size={16} strokeWidth={1.9} aria-hidden="true" /><b>{stats.creators.toLocaleString()}</b> {tx(stats.creators === 1 ? 'creator' : 'creators')}</li>
          )}
          {stats?.votes > 0 && (
            <li><Star size={15} fill="currentColor" strokeWidth={0} aria-hidden="true" className="proof-star" />{tx('Rated')} <b>{stats.rating.toFixed(1)}/5</b> <span>({tx('{{n}} reviews', { n: stats.votes.toLocaleString() })})</span></li>
          )}
          <li><Download size={16} strokeWidth={1.9} aria-hidden="true" />{tx('Instant download')}</li>
        </ul>
      </section>

      <div className="xp-tools home2-tools">
        <KindSwitch active="assets" hrefFor={(id) => (id === 'services' ? '/marketplace?tab=services' : '/marketplace')} />
        <button type="button" className={`fbtn${fOpen ? ' on' : ''}`} onClick={() => setFOpen((o) => !o)} aria-expanded={fOpen}>
          <NiFilters size={18} aria-hidden="true" />
          <span>{tx('Filters')}</span>
          {nActive > 0 && <b key={nActive}>{nActive}</b>}
        </button>
        <CatTabs active={f.category} onSelect={(id) => setOne('category', id)} showMarker={!!f.category} />
      </div>

      <div className={`xp-body${fOpen ? ' fopen' : ''}`}>
        <aside className="xp-side" aria-label={tx('Filters')} inert={!fOpen || undefined}>
          <div className="xp-side-in">
            <FilterPanel
              value={{ software: f.software, style: f.style, price, rating: f.rating }}
              onToggle={toggleIn}
              onSet={setOne}
              onClear={() => setF(NO_FILTERS)}
              active={nActive}
              onClose={() => setFOpen(false)}
              title={nActive ? tx(nActive === 1 ? '1 filter on' : '{{n}} filters on', { n: nActive }) : tx('Refine the results')}
            />
          </div>
        </aside>

        <div className="xp-main home2-main">
          {nActive > 0 ? (
            <section className="shelf home2-res" key="res">
              <header className="shelf-h">
                <div>
                  <h2>{tx('Results')}</h2>
                  <p>{resLoading ? tx('Loading…') : tx(res.count === 1 ? '1 result' : '{{n}} results', { n: res.count })}</p>
                </div>
                <div className="home2-res-a">
                  <button type="button" className="shelf-all" onClick={() => setF(NO_FILTERS)}><X size={15} strokeWidth={2} aria-hidden="true" />{tx('Clear filters')}</button>
                  <Link to={exploreHref} className="shelf-all">{tx('Open in Explore')}<ArrowRight size={15} strokeWidth={2} aria-hidden="true" /></Link>
                </div>
              </header>
              <div className="pgrid">
                {resLoading
                  ? Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)
                  : res.items.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
              {!resLoading && res.items.length === 0 && (
                <p className="home2-none">{tx('No products match these filters')} — <button type="button" onClick={() => setF(NO_FILTERS)}>{tx('Clear filters')}</button></p>
              )}
            </section>
          ) : (
            <div key="shelves">
              {featured && <Featured p={featured} />}
              <Shelf title={tx('Most popular')} sub={tx('What editors are buying this week.')} to="/marketplace?sort=popular" items={popular} loading={loading} />
              <Collections pool={pool} />
              <Shelf title={tx('Newest')} sub={tx('Just published by the creators.')} to="/marketplace?sort=newest" items={data?.fresh} loading={loading} />
              <Creators list={creators} />

              <SoftwareMarquee />

              {services.length > 0 && (
                <section className="shelf svc-shelf" data-reveal>
                  <header className="shelf-h">
                    <div>
                      <h2>{tx('Hire an editor')}</h2>
                      <p>{tx('Editing, motion, colour or sound: creators do it for you. You pay once the job is delivered.')}</p>
                    </div>
                    <Link to="/marketplace?tab=services" className="shelf-all">{tx('See all services')}<ArrowRight size={15} strokeWidth={2} aria-hidden="true" /></Link>
                  </header>
                  <div className="svc-grid">
                    {services.slice(0, 4).map((svc) => <ServiceCard key={svc.id} svc={svc} />)}
                  </div>
                </section>
              )}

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
          )}
        </div>
      </div>
    </div>
  );
}
