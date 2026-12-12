import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Star, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { queryPublicProducts, getMarketStats } from '../api/productApi';
import ProductCard from '../components/product/ProductCard';
import { CardSkeleton } from '../components/market/ProductRail';
import { ServiceCard } from './v2/ServicesPages';
import { listServices } from '../api/v2Api';
import { getTopSellers } from '../api/leaderboardApi';
import tx from '../lib/tx';
import HeroScene from '../components/market/HeroScene';
import { NiSearch, NiProducts, NiCreators, NiWallet } from '../components/icons/NothiIcons';
import '../components/market/market.css';
import './MarketplacePage.css';
import './HomePage.css';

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

const products = (items, n = 8) => (
  <div className="pgrid">
    {items ? items.slice(0, n).map((p) => <ProductCard key={p.id} product={p} />) : Array.from({ length: n }, (_, i) => <CardSkeleton key={i} />)}
  </div>
);

/* a number that counts up once, when it comes on screen */
function CountUp({ to, decimals = 0, suffix = '', i = 0 }) {
  const ref = useRef(null);
  const [v, setV] = useState(0);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window);
  useEffect(() => {
    const el = ref.current;
    if (!el || !to || still) return undefined;
    let raf = 0; let timer = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const dur = 1500 + i * 80;
      timer = setTimeout(() => {
        const t0 = performance.now();
        const step = (now) => {
          const k = Math.min(1, (now - t0) / dur);
          setV(to * (1 - (1 - k) ** 3)); // ease out cubic
          if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      }, 480 + i * 90);
    }, { threshold: 0.25 });
    io.observe(el);
    return () => { io.disconnect(); clearTimeout(timer); cancelAnimationFrame(raf); };
  }, [to, i, still]);
  return <b ref={ref}>{(still ? to : v).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</b>;
}

/**
 * Home: one big box (title, two actions, search, the numbers),
 * then the shop — most popular products, most popular services, newest — and the way to all of it.
 */
export default function HomePage() {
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
    Promise.all([get({ sort: 'popular', limit: 8 }), get({ sort: 'newest', limit: 8 })])
      .then(([popular, fresh]) => { if (alive) setData({ popular, fresh }); });
    getTopSellers(false, isMockMode).then((l) => { if (alive) setCreators(l || []); }).catch(() => {});
    getMarketStats(isMockMode).then((st) => { if (alive) setStats(st); });
    listServices().then((l) => { if (alive) setServices(l || []); }).catch(() => { if (alive) setServices([]); });
    return () => { alive = false; };
  }, [isMockMode, isLoading]);

  // the hero's search replaces the one of the top bar while it is on screen
  useEffect(() => {
    const el = document.querySelector('.h5-search');
    const root = document.documentElement;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => root.classList.toggle('hero-search-on', e.isIntersecting), { rootMargin: '-70px 0px 0px 0px' });
    io.observe(el);
    return () => { io.disconnect(); root.classList.remove('hero-search-on'); };
  }, []);

  const search = (e) => {
    e.preventDefault();
    const s = q.trim();
    navigate(s ? `/marketplace?q=${encodeURIComponent(s)}` : '/marketplace');
  };

  const faces = creators.slice(0, 3);
  const nums = [
    { icon: NiProducts, to: stats?.products, label: tx('Products') },
    { icon: NiCreators, to: stats?.creators, label: tx('Creators') },
    { icon: Star, to: stats?.votes ? stats.rating : 0, decimals: 1, suffix: '/5', label: tx('Average rating') },
    { icon: NiWallet, to: 95, suffix: '%', label: tx('Of each sale goes to the creator') },
  ];

  return (
    <div className="mk-page home5">
      <section className="h5">
        <HeroScene />
        <div className="h5-in">
          {faces.length > 0 && stats?.creators > 0 && (
            <Link to="/best-sellers" className="h5-trust a-in" style={{ '--d': '0.05s' }}>
              {faces.map((c, i) => (
                <span key={c.id || c.username} className={`h5-ring r${i}`}>
                  <span>{c.avatar_url ? <img src={c.avatar_url} alt="" /> : (c.username || '?').charAt(0).toUpperCase()}</span>
                </span>
              ))}
              <span className="h5-trust-t">{tx(stats.creators === 1 ? '1 creator sells here' : '{{n}} creators sell here', { n: stats.creators.toLocaleString() })}</span>
            </Link>
          )}
          <h1>
            <span className="h5-l" style={{ '--d': '0.12s' }}>{tx('Assets for video editors,')}</span>
            <span className="h5-l" style={{ '--d': '0.3s' }}>{tx('made by video editors')}</span>
          </h1>
          <p className="h5-p a-in" style={{ '--d': '0.28s' }}>{tx('Transitions, LUTs, sound effects and templates for After Effects, Premiere Pro, DaVinci Resolve and more.')}</p>
          <div className="h5-cta a-in" style={{ '--d': '0.4s' }}>
            <Link to="/marketplace" className="btn btn-primary btn-lg">{tx('Browse the marketplace')}</Link>
            <Link to={isAuthenticated ? '/dashboard/upload' : '/login'} className="btn btn-night btn-lg">{isAuthenticated ? tx('Publish a product') : tx('Open my shop')}</Link>
          </div>
          <form className="h5-search a-in" style={{ '--d': '0.48s' }} role="search" onSubmit={search}>
            <NiSearch size={20} aria-hidden="true" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tx('Search a preset, a LUT, a sound…')}
              aria-label={tx('Search')}
              enterKeyHint="search"
            />
            <button type="submit">{tx('Search')}</button>
          </form>
        </div>
      </section>
      <ul className="h5-stats" aria-label={tx('Nothi in numbers')}>
        {nums.map(({ icon: Icon, to, decimals, suffix, label }, i) => (
          <li key={label} className="a-in" style={{ '--d': `${0.5 + i * 0.08}s` }}>
            <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
            {to ? <CountUp to={to} decimals={decimals} suffix={suffix} i={i} /> : <b>—</b>}
            <span>{label}</span>
          </li>
        ))}
      </ul>

      <Shelf title={tx('Most popular products')} sub={tx('What editors are buying this week.')} to="/marketplace?sort=popular">
        {products(data?.popular)}
      </Shelf>

      {services?.length !== 0 && (
        <Shelf className="svc-shelf" title={tx('Most popular services')} sub={tx('Editing, motion, colour or sound: creators do it for you. You pay once the job is delivered.')} to="/marketplace?tab=services" all={tx('See all services')}>
          <div className="svc-grid">
            {services ? services.slice(0, 4).map((svc) => <ServiceCard key={svc.id} svc={svc} />) : [0, 1, 2, 3].map((i) => <div key={i} className="svc-card skeleton" style={{ height: 280 }} />)}
          </div>
        </Shelf>
      )}

      <Shelf title={tx('Newest')} sub={tx('Just published by the creators.')} to="/marketplace?sort=newest">
        {products(data?.fresh)}
      </Shelf>

      <section className="h5-end" data-reveal>
        <h2>{tx('Everything else is in the marketplace')}</h2>
        <p><ShieldCheck size={16} strokeWidth={1.9} aria-hidden="true" />{tx('Secure payment by Stripe, instant download')}</p>
        <Link to="/marketplace" className="btn btn-primary btn-lg">{tx('See the whole marketplace')}<ArrowRight size={17} strokeWidth={2} aria-hidden="true" /></Link>
      </section>
    </div>
  );
}
