import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Star, ShieldCheck, Download, BadgeCheck, Coins, ArrowUpRight, Check, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { useCurrency } from '../context/CurrencyContext';
import { useCart } from '../context/CartContext';
import { queryPublicProducts, getProductById } from '../api/productApi';
import ProductRail from '../components/market/ProductRail';
import { CATS, catLabel } from '../components/market/cats';
import Cover from '../components/market/Cover';
import { swMark, swList } from '../components/market/software';
import { ServiceCard } from './v2/ServicesPages';
import { listServices } from '../api/v2Api';
import { getTopSellers } from '../api/leaderboardApi';
import { getLocalizedString } from '../utils/i18nHelpers';
import { getThumbnailUrl } from '../utils/mediaHelpers';
import { MOCK_CREATORS } from '../lib/seed';
import { GIFT_PRODUCT_ID, FEATURED_COUNT, FEATURED_SECONDS } from '../lib/featured';
import tx from '../lib/tx';
import { NiServices } from '../components/icons/NothiIcons';
import CapyMark from '../components/ice/CapyMark';
import '../components/market/market.css';
import './MarketplacePage.css';
import './HomePage.css';

// each category wears its After Effects label colour
const LABEL = {
  transitions: 'aqua', luts: 'peach', sfx: 'lavender', effects: 'pink', overlays: 'seafoam', templates: 'yellow',
  packs: 'sandstone', projects: 'orange', scripts: 'cyan', plugins: 'fuchsia', extensions: 'blue',
};

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => 1 - (1 - t) ** 3;
const creatorOf = (p) => p.creatorName || p.creator_username || MOCK_CREATORS.find((c) => c.id === p.creator_id)?.username || 'nothi';
const priceOf = (p) => Number(p.sale_price ?? p.salePrice ?? p.price) || 0;

function Thumb({ product }) {
  const [err, setErr] = useState(false);
  const src = getThumbnailUrl(product);
  return src && !err
    ? <img src={src} alt="" decoding="async" onError={() => setErr(true)} />
    : <Cover category={product.category} seed={String(product.id)} />;
}

/* The billboard: one asset in big, like the top of a streaming app.
   The strip under it is a track of clips, one per slide; the lit clip fills
   like a render bar and the next slide comes when it is full.
   Pointer over the billboard or keyboard focus in it pauses it. */
function Billboard({ slides }) {
  const { i18n } = useTranslation();
  const { formatPrice } = useCurrency();
  const cart = useCart();
  const [i, setI] = useState(0);
  const lang = i18n.language?.split('-')[0] || 'en';
  if (!slides?.length) return <section className="bb bb-sk" aria-hidden="true" />;

  const { p, gift } = slides[Math.min(i, slides.length - 1)];
  const title = getLocalizedString(p.title, lang);
  const desc = getLocalizedString(p.description, lang);
  const price = priceOf(p);
  const free = price === 0;
  const inCart = cart?.isInCart?.(p.id);
  const rating = Number(p.rating) || 0;
  const reviews = Number(p.reviews_count ?? p.reviews ?? 0);
  const next = () => setI((k) => (k + 1) % slides.length);

  return (
    <section className="bb" aria-roledescription="carousel" aria-label={tx('Featured')} style={{ '--run': `${FEATURED_SECONDS}s` }}>
      <div className="bb-media" key={`m${p.id}`}><Thumb product={p} /></div>
      <div className="bb-flute" aria-hidden="true" />

      <div className="bb-text" key={`t${p.id}`}>
        <span className={`bb-tag${gift ? ' gift' : ''}`}>
          {gift ? <CapyMark /> : <i aria-hidden="true" />}
          {gift ? tx('Offered by Nothi') : tx('Trending this week')}
        </span>
        <h2>{title}</h2>
        {desc && <p>{desc}</p>}
        <div className="bb-meta">
          <Link to={`/creator/${creatorOf(p)}`} className="bb-by">
            <span className="bb-av">{creatorOf(p).charAt(0).toUpperCase()}</span>{creatorOf(p)}
          </Link>
          {swList(p).slice(0, 3).map((s) => <kbd key={s} title={s}>{swMark(s)}</kbd>)}
          {rating > 0 && <span className="bb-rate"><Star size={13} strokeWidth={1.75} aria-hidden="true" />{rating.toFixed(1)}<small>({reviews})</small></span>}
        </div>
        <div className="bb-cta">
          <Link to={`/product/${p.id}`} className="btn btn-primary">
            {free ? <><Download size={17} strokeWidth={1.75} aria-hidden="true" />{tx('Download for free')}</> : tx('See the product')}
          </Link>
          {!free && cart?.addItem && (
            <button type="button" className="btn btn-secondary" onClick={() => !inCart && cart.addItem(p)} aria-pressed={inCart}>
              {inCart ? <Check size={17} strokeWidth={1.75} aria-hidden="true" /> : <Plus size={17} strokeWidth={1.75} aria-hidden="true" />}
              {inCart ? tx('In your cart') : tx('Add to cart')}
              <span className="bb-price">{formatPrice(price)}</span>
            </button>
          )}
        </div>
      </div>

      <div className="bb-strip" role="tablist" aria-label={tx('Featured')}>
        {slides.map((s, k) => (
          <button
            key={s.p.id}
            type="button"
            role="tab"
            aria-selected={k === i}
            className={`bb-clip${k === i ? ' on' : ''}`}
            style={{ '--lbl': s.gift ? '#EDEDED' : `var(--lbl-${LABEL[s.p.category] || 'blue'})` }}
            onClick={() => setI(k)}
          >
            <b>{getLocalizedString(s.p.title, lang)}</b>
            <small>{s.gift ? tx('Offered by Nothi') : creatorOf(s.p)}</small>
            <span className="bb-run" onAnimationEnd={k === i ? next : undefined} aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
}

/* The "sell" visual: a pack uploading to Nothi. The bar fills once when it comes into view. */
function UploadCard() {
  const ref = useRef(null);
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (reduced() || !('IntersectionObserver' in window)) { setPct(100); return undefined; }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 2600);
        setPct(Math.round(ease(k) * 100));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  const done = pct >= 100;
  return (
    <div className="lp-up-stage" aria-hidden="true">
      <div className="lp-up" ref={ref}>
        <div className="lp-up-file">
          <span className="lp-up-ico"><CapyMark /></span>
          <div>
            <b>Glitch Transitions Vol. 2</b>
            <small>184.6 MB · .zip · .aep</small>
          </div>
        </div>
        <div className={`lp-up-bar${done ? ' done' : ''}`}>
          <div className="lp-up-row">
            <span className="lp-up-state">
              {done ? <Check size={15} strokeWidth={2} /> : <i className="lp-spin" />}
              {done ? tx('Published on Nothi') : tx('Uploading…')}
            </span>
            <span className="lp-up-pct">{pct}%</span>
          </div>
          <div className="lp-up-track"><div className="lp-up-fill" style={{ transform: `scaleX(${pct / 100})` }} /></div>
        </div>
      </div>
    </div>
  );
}

/* a row that scrolls sideways, for things that are not product cards */
function Row({ title, sub, to, all = tx('See all'), className = '', children }) {
  return (
    <section className={`lp-row ${className}`}>
      <header className="lp-h">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {to && <Link to={to} className="lp-all">{all}<ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true" /></Link>}
      </header>
      <div className="lp-track">{children}</div>
    </section>
  );
}

/**
 * Home: straight into the marketplace. A billboard with Nothi's gift and this
 * week's trending assets, the categories, then rows to browse (trending, newest,
 * free, creators, services), how buying works and selling on Nothi.
 */
export default function HomePage() {
  const { t } = useTranslation();
  const { isAuthenticated, isMockMode, isLoading } = useAuth();
  const [data, setData] = useState(null);
  const [gift, setGift] = useState(null);
  const [creators, setCreators] = useState([]);
  const [services, setServices] = useState(null);

  useEffect(() => {
    if (isLoading) return undefined;
    let alive = true;
    const get = (opts) => queryPublicProducts(opts, isMockMode).then((r) => r.items || []);
    Promise.all([get({ sort: 'popular', limit: 12 }), get({ sort: 'newest', limit: 12 }), get({ free: true, sort: 'popular', limit: 12 })])
      .then(([popular, fresh, free]) => { if (alive) setData({ popular, fresh, free }); });
    if (GIFT_PRODUCT_ID) getProductById(GIFT_PRODUCT_ID, isMockMode).then((p) => { if (alive && p) setGift(p); }).catch(() => {});
    getTopSellers(false, isMockMode).then((l) => { if (alive) setCreators(l || []); }).catch(() => {});
    listServices().then((l) => { if (alive) setServices(l || []); }).catch(() => { if (alive) setServices([]); });
    return () => { alive = false; };
  }, [isMockMode, isLoading]);

  const slides = data
    ? [...(gift ? [{ p: gift, gift: true }] : []), ...data.popular.filter((p) => p.id !== gift?.id).map((p) => ({ p }))].slice(0, FEATURED_COUNT)
    : null;
  const shopTo = isAuthenticated ? '/dashboard/upload' : '/login';

  return (
    <div className="mk-page lp">
      <h1 className="sr-only">{tx('Nothi, the marketplace for video editors')}</h1>

      <Billboard slides={slides} />

      {/* categories */}
      <nav className="lp-cats" aria-label={tx('Categories')}>
        {CATS.map(({ id, icon: Icon }) => (
          <Link key={id} to={`/marketplace?category=${id}`} className="lp-cat" style={{ '--lbl': `var(--lbl-${LABEL[id]})` }}>
            <Icon size={18} strokeWidth={1.6} aria-hidden="true" />{catLabel(t, id)}
          </Link>
        ))}
        <Link to="/marketplace?tab=services" className="lp-cat" style={{ '--lbl': 'var(--lbl-green)' }}>
          <NiServices size={18} strokeWidth={1.6} aria-hidden="true" />{tx('Services')}
        </Link>
      </nav>

      <div className="lp-rows">
        <ProductRail title={tx('Trending this week')} sub={tx('What editors are buying right now')} to="/marketplace?sort=popular" products={data?.popular} loading={!data} />
        <ProductRail title={tx('Newest')} sub={tx('Just published by the creators')} to="/marketplace?sort=newest" products={data?.fresh} loading={!data} />
        {data?.free?.length > 0 && (
          <ProductRail title={tx('Free to download')} sub={tx('Try a creator before you buy from them')} to="/marketplace?price=free" products={data.free} />
        )}

        {creators.length > 0 && (
          <Row title={tx('Top creators')} sub={tx('The shops editors buy from the most')} to="/best-sellers" className="lp-crs">
            {creators.slice(0, 10).map((c, k) => (
              <Link key={c.id || c.username} to={`/creator/${c.username}`} className={`lp-cr${k === 0 ? ' lp-cr-top' : ''}`}>
                <span className="lp-cr-n">{String(c.rank || k + 1).padStart(2, '0')}</span>
                <span className="lp-av">{c.avatar_url ? <img src={c.avatar_url} alt="" /> : (c.username || '?').charAt(0).toUpperCase()}</span>
                <b>{c.username}</b>
                <small>{c.products_count > 0 ? tx('{{n}} products', { n: c.products_count }) : ' '}</small>
              </Link>
            ))}
          </Row>
        )}

        {services?.length !== 0 && (
          <Row title={tx('Hire a creator')} sub={tx('Editing, motion, colour or sound, done for you. You pay once the job is delivered')} to="/marketplace?tab=services" all={tx('See all services')} className="lp-svc">
            {services ? services.slice(0, 10).map((svc) => <ServiceCard key={svc.id} svc={svc} />) : [0, 1, 2, 3].map((k) => <div key={k} className="svc-card skeleton" style={{ height: 240 }} />)}
          </Row>
        )}
      </div>

      {/* how buying works */}
      <section className="lp-facts" aria-label={tx('Buying on Nothi')}>
        <div><Download size={18} strokeWidth={1.5} aria-hidden="true" /><b>{tx('Instant download')}</b><small>{tx('Then anytime from your library')}</small></div>
        <div><BadgeCheck size={18} strokeWidth={1.5} aria-hidden="true" /><b>{tx('One licence included')}</b><small>{tx('Use it in all your videos, client work included')}</small></div>
        <div><ShieldCheck size={18} strokeWidth={1.5} aria-hidden="true" /><b>{tx('Secure payment')}</b><small>{tx('Paid with Stripe')}</small></div>
        <div><Coins size={18} strokeWidth={1.5} aria-hidden="true" /><b>{tx('95% to the creator')}</b><small>{tx('Of every sale, paid out with Stripe')}</small></div>
      </section>

      {/* sell on Nothi */}
      <section className="lp-sell">
        <div className="lp-sell-text">
          <h2>{tx('Sell your presets on Nothi')}</h2>
          <p>{tx('Open a shop in a few minutes. You keep 95% of every sale, paid out with Stripe.')}</p>
          <ol className="lp-steps">
            <li><b>{tx('Open your shop')}</b><small>{tx('A name, a picture, your socials')}</small></li>
            <li><b>{tx('Upload your pack')}</b><small>{tx('Files, a preview and a price')}</small></li>
            <li><b>{tx('Get paid with Stripe')}</b><small>{tx('7 days after each sale')}</small></li>
          </ol>
          <div className="lp-cta">
            <Link to={shopTo} className="btn btn-primary">{tx('Open my shop')}</Link>
            <Link to="/marketplace" className="btn btn-secondary">{tx('See the whole marketplace')}</Link>
          </div>
        </div>
        <UploadCard />
      </section>
    </div>
  );
}
