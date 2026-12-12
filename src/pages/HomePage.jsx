import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Star, ShieldCheck, Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { queryPublicProducts, getMarketStats } from '../api/productApi';
import ProductCard from '../components/product/ProductCard';
import { CardSkeleton } from '../components/market/ProductRail';
import { CATS, catLabel } from '../components/market/cats';
import { ServiceCard } from './v2/ServicesPages';
import { listServices } from '../api/v2Api';
import { getTopSellers } from '../api/leaderboardApi';
import tx from '../lib/tx';
import { NiSearch } from '../components/icons/NothiIcons';
import '../components/market/market.css';
import './MarketplacePage.css';
import './HomePage.css';

// each category wears its After Effects label colour
const LABEL = {
  transitions: 'aqua', luts: 'peach', sfx: 'lavender', effects: 'pink', overlays: 'seafoam', templates: 'yellow',
  packs: 'sandstone', projects: 'orange', scripts: 'cyan', plugins: 'fuchsia', extensions: 'blue',
};
const POPULAR_SEARCHES = ['Glitch transitions', 'Cinematic LUTs', 'Whoosh SFX', 'Lower thirds', 'Film grain'];

/* a block of items with its title and a link to all of them */
function Shelf({ title, sub, to, all = tx('See all'), className = '', children }) {
  return (
    <section className={`shelf ${className}`} data-reveal>
      <header className="shelf-h">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <Link to={to} className="shelf-all">{all}<ArrowRight size={15} strokeWidth={2} aria-hidden="true" /></Link>
      </header>
      {children}
    </section>
  );
}

const grid = (items, n = 8) => (
  <div className="pgrid">
    {items ? items.slice(0, n).map((p) => <ProductCard key={p.id} product={p} />) : Array.from({ length: n }, (_, i) => <CardSkeleton key={i} />)}
  </div>
);

/**
 * Home: a short frosted hero (search, two actions, the week's top product),
 * the categories, then trending, services, newest, free, creators and selling on Nothi.
 */
export default function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAuthenticated, isMockMode, isLoading } = useAuth();
  const [data, setData] = useState(null);
  const [creators, setCreators] = useState([]);
  const [stats, setStats] = useState(null);
  const [services, setServices] = useState(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    if (isLoading) return undefined;
    let alive = true;
    const get = (opts) => queryPublicProducts(opts, isMockMode).then((r) => r.items || []);
    Promise.all([get({ sort: 'popular', limit: 9 }), get({ sort: 'newest', limit: 8 }), get({ free: true, sort: 'popular', limit: 4 })])
      .then(([popular, fresh, free]) => { if (alive) setData({ popular, fresh, free }); });
    getTopSellers(false, isMockMode).then((l) => { if (alive) setCreators(l || []); }).catch(() => {});
    getMarketStats(isMockMode).then((st) => { if (alive) setStats(st); });
    listServices().then((l) => { if (alive) setServices(l || []); }).catch(() => { if (alive) setServices([]); });
    return () => { alive = false; };
  }, [isMockMode, isLoading]);

  // the hero's search replaces the one of the top bar while it is on screen
  useEffect(() => {
    const el = document.querySelector('.hx-search');
    const root = document.documentElement;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => root.classList.toggle('hero-search-on', e.isIntersecting), { rootMargin: '-70px 0px 0px 0px' });
    io.observe(el);
    return () => { io.disconnect(); root.classList.remove('hero-search-on'); };
  }, []);

  const go = (s) => navigate(s ? `/marketplace?q=${encodeURIComponent(s)}` : '/marketplace');
  const top = data?.popular?.[0];

  return (
    <div className="mk-page home6">
      <section className="hx">
        <div className="hx-text">
          <h1 className="hx-in" style={{ '--d': '0.05s' }}>{tx('Assets for video editors, made by video editors')}</h1>
          <p className="hx-in" style={{ '--d': '0.12s' }}>{tx('Transitions, LUTs, sound effects and templates for After Effects, Premiere Pro, DaVinci Resolve and more.')}</p>
          <form className="hx-search hx-in" style={{ '--d': '0.18s' }} role="search" onSubmit={(e) => { e.preventDefault(); go(q.trim()); }}>
            <NiSearch size={20} aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx('Search a preset, a LUT, a sound…')} aria-label={tx('Search')} enterKeyHint="search" />
            <button type="submit" className="btn btn-primary">{tx('Search')}</button>
          </form>
          <div className="hx-pop hx-in" style={{ '--d': '0.24s' }}>
            <span>{tx('Popular:')}</span>
            {POPULAR_SEARCHES.map((s) => <button key={s} type="button" onClick={() => go(s)}>{s}</button>)}
          </div>
          <div className="hx-cta hx-in" style={{ '--d': '0.3s' }}>
            <Link to="/marketplace" className="btn btn-primary">{tx('Browse the marketplace')}</Link>
            <Link to={isAuthenticated ? '/dashboard/upload' : '/login'} className="btn btn-secondary">{isAuthenticated ? tx('Publish a product') : tx('Open my shop')}</Link>
          </div>
          {stats && (
            <ul className="hx-proof hx-in" style={{ '--d': '0.36s' }}>
              <li><b className="f-mono">{stats.products}</b> {tx('products')}</li>
              <li><b className="f-mono">{stats.creators}</b> {tx('creators')}</li>
              {stats.votes > 0 && <li><Star size={14} strokeWidth={2} aria-hidden="true" /><b className="f-mono">{stats.rating.toFixed(1)}</b>/5</li>}
              <li><ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />{tx('Stripe payment')}</li>
              <li><Download size={14} strokeWidth={2} aria-hidden="true" />{tx('Instant download')}</li>
            </ul>
          )}
        </div>
        <div className="hx-pick hx-in" style={{ '--d': '0.2s' }}>
          <span className="hx-pick-l">{tx('Most popular this week')}</span>
          {top ? <ProductCard product={top} /> : <CardSkeleton />}
        </div>
      </section>

      <nav className="cats6" aria-label={tx('Categories')} data-reveal>
        {CATS.map(({ id, icon: Icon }) => (
          <Link key={id} to={`/marketplace?category=${id}`} className="cat6" style={{ '--lbl': `var(--lbl-${LABEL[id]})` }}>
            <span className="cat6-i"><Icon size={20} aria-hidden="true" /></span>
            <span>{catLabel(t, id)}</span>
          </Link>
        ))}
        <Link to="/marketplace?tab=services" className="cat6" style={{ '--lbl': 'var(--lbl-green)' }}>
          <span className="cat6-i"><Star size={18} strokeWidth={1.8} aria-hidden="true" /></span>
          <span>{tx('Services')}</span>
        </Link>
      </nav>

      <Shelf title={tx('Trending this week')} sub={tx('What editors are buying right now.')} to="/marketplace?sort=popular">
        {grid(data?.popular?.slice(1))}
      </Shelf>

      {services?.length !== 0 && (
        <Shelf className="svc-shelf" title={tx('Hire a creator')} sub={tx('Editing, motion, colour or sound, done for you. You pay once the job is delivered.')} to="/marketplace?tab=services" all={tx('See all services')}>
          <div className="svc-grid">
            {services ? services.slice(0, 4).map((svc) => <ServiceCard key={svc.id} svc={svc} />) : [0, 1, 2, 3].map((i) => <div key={i} className="svc-card skeleton" style={{ height: 280 }} />)}
          </div>
        </Shelf>
      )}

      <Shelf title={tx('Newest')} sub={tx('Just published by the creators.')} to="/marketplace?sort=newest">
        {grid(data?.fresh)}
      </Shelf>

      {data?.free?.length > 0 && (
        <Shelf title={tx('Free to download')} sub={tx('Try a creator before you buy from them.')} to="/marketplace?price=free">
          {grid(data.free, 4)}
        </Shelf>
      )}

      {creators.length > 0 && (
        <Shelf title={tx('Top creators')} sub={tx('The shops editors buy from the most.')} to="/best-sellers">
          <div className="crs6">
            {creators.slice(0, 6).map((c, i) => (
              <Link key={c.id || c.username} to={`/creator/${c.username}`} className="cr6">
                <span className="cr6-av">{c.avatar_url ? <img src={c.avatar_url} alt="" /> : (c.username || '?').charAt(0).toUpperCase()}</span>
                <b>{c.username}</b>
                <small>{c.products_count ? tx('{{n}} products', { n: c.products_count }) : tx('Creator on Nothi')}</small>
                <span className="cr6-rank f-mono">#{c.rank || i + 1}</span>
              </Link>
            ))}
          </div>
        </Shelf>
      )}

      <section className="sell6" data-reveal>
        <div>
          <h2>{tx('Sell your presets on Nothi')}</h2>
          <p>{tx('Open a shop in a few minutes. You keep 95% of every sale, paid out with Stripe.')}</p>
        </div>
        <div className="sell6-cta">
          <Link to={isAuthenticated ? '/dashboard/upload' : '/login'} className="btn btn-primary">{tx('Open my shop')}</Link>
          <Link to="/marketplace" className="btn btn-secondary">{tx('See the whole marketplace')}</Link>
        </div>
      </section>
    </div>
  );
}
