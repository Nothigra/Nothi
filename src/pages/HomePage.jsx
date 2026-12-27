import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Download, Plus, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { queryPublicProducts, getProductById, getMarketStats } from '../api/productApi';
import { getTopSellers } from '../api/leaderboardApi';
import { listServices } from '../api/v2Api';
import ProductCard from '../components/product/ProductCard';
import { CardSkeleton } from '../components/market/ProductRail';
import CatTabs from '../components/market/CatTabs';
import { CATS, catLabel } from '../components/market/cats';
import Cover from '../components/market/Cover';
import { swMark, swList } from '../components/market/software';
import Fabric from '../components/common/Fabric';
import CapyMark from '../components/ice/CapyMark';
import { NiSearch } from '../components/icons/NothiIcons';
import { ServiceCard } from './v2/ServicesPages';
import { getLocalizedString } from '../utils/i18nHelpers';
import { getThumbnailUrl } from '../utils/mediaHelpers';
import { MOCK_CREATORS } from '../lib/seed';
import { GIFT_PRODUCT_ID } from '../lib/featured';
import useHeroSearch from '../lib/useHeroSearch';
import tx from '../lib/tx';
import '../components/market/market.css';
import './MarketplacePage.css';
import './HomePage.css';

const creatorOf = (p) => p.creatorName || p.creator_username || MOCK_CREATORS.find((c) => c.id === p.creator_id)?.username || 'nothi';
const sellerOf = (p) => p.seller_id || p.creator_id;
const priceOf = (p) => Number(p.sale_price ?? p.salePrice ?? p.price) || 0;

const POPULAR = ['Glitch transitions', 'Cinematic LUTs', 'Whoosh SFX'];
const SOFTWARE = ['After Effects', 'Premiere Pro', 'DaVinci Resolve', 'CapCut'];
const GRID = [0, 1, 2, 3, 4, 5, 6, 7];

// the fold of light passes just behind the start of the title, and on the right of the "sell" panel
const heroFold = (t) => [t.x + t.w * 0.06, t.y + t.h * 0.3];
const sellFold = (t, W, H) => (W > 640 ? [W * 0.84, H * 0.26] : [W * 0.93, H * 0.2]);

function Thumb({ product }) {
  const [err, setErr] = useState(false);
  const src = getThumbnailUrl(product);
  return src && !err
    ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setErr(true)} />
    : <Cover category={product.category} seed={String(product.id)} />;
}

function Price({ p }) {
  const { formatPrice } = useCurrency();
  const n = priceOf(p);
  return n === 0 ? tx('Free') : formatPrice(n);
}

function Head({ title, sub, to, all = tx('See all') }) {
  return (
    <header className="hm-h">
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {to && <Link to={to} className="hm-all">{all}<ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true" /></Link>}
    </header>
  );
}

/* A wall of the real covers, tilted and drifting: what is on Nothi, at a glance.
   Before the catalogue arrives (or if it can't), the categories' own drawings. */
function Wall({ products }) {
  const tiles = products?.length ? products : CATS.map((c) => ({ id: c.id, category: c.id }));
  return (
    <div className="hm-wall" aria-hidden="true">
      {[0, 1, 2].map((col) => (
        <div key={col} className="hm-wall-c">
          {[0, 1, 2, 3, 4].map((k) => {
            const p = tiles[(col * 5 + k) % tiles.length];
            return <span key={k}><Thumb product={p} /></span>;
          })}
        </div>
      ))}
    </div>
  );
}

function Hero({ products }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const go = (s) => navigate(s ? `/marketplace?q=${encodeURIComponent(s)}` : '/marketplace');
  return (
    <section className="hm-hero">
      <Fabric className="wide" guard=".hm-hero-t" at={heroFold} force={1.35} intro />
      <div className="hm-hero-t">
        <h1>{tx('Find your next creative tool')}</h1>
        <p>{tx('Presets, LUTs, transitions and sounds, made by independent editors.')}</p>
        <form className="bb-search hx-search" role="search" onSubmit={(e) => { e.preventDefault(); go(q.trim()); }}>
          <NiSearch size={20} aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx('Search a preset, a LUT, a sound…')} aria-label={tx('Search')} enterKeyHint="search" />
          <button type="submit" className="btn btn-primary">{tx('Search')}</button>
        </form>
        <div className="hm-line">
          {POPULAR.map((s) => <button key={s} type="button" onClick={() => go(s)}>{s}</button>)}
          <span className="hm-sw">
            {SOFTWARE.map((s) => <Link key={s} to={`/marketplace?software=${encodeURIComponent(s)}`} title={s} aria-label={s}>{swMark(s)}</Link>)}
          </span>
        </div>
      </div>
      <Link to="/marketplace" className="hm-tour">
        <Wall products={products} />
        <span className="hm-tour-k"><i aria-hidden="true" />{tx('See the whole marketplace')}<ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true" /></span>
      </Link>
    </section>
  );
}

function CreatorCard({ c, product }) {
  const { t } = useTranslation();
  return (
    <Link to={`/creator/${c.username}`} className="hm-cr">
      <span className="hm-cr-m">{product ? <Thumb product={product} /> : <Cover category="packs" seed={c.username} />}</span>
      <span className="hm-cr-b">
        <span className="hm-av">{c.avatar_url ? <img src={c.avatar_url} alt="" /> : (c.username || '?').charAt(0).toUpperCase()}</span>
        <b>{c.username}</b>
        <small>{c.cats.length ? c.cats.map((id) => catLabel(t, id)).join(', ') : tx('Creator')}</small>
      </span>
      <span className="hm-cr-f">{tx('View shop')}<ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" /></span>
    </Link>
  );
}

function Lead({ p, gift }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split('-')[0] || 'en';
  const rating = Number(p.rating) || 0;
  const reviews = Number(p.reviews_count ?? p.reviews ?? 0);
  return (
    <Link to={`/product/${p.id}`} className="hm-lead">
      <span className="hm-lead-m"><Thumb product={p} /></span>
      <span className="hm-lead-t">
        {gift
          ? <span className="hm-gift"><CapyMark />{tx('Offered by Nothi')}</span>
          : <small>{catLabel(t, p.category)} · {tx('by {{name}}', { name: creatorOf(p) })}</small>}
        <h3>{getLocalizedString(p.title, lang)}</h3>
        <span className="hm-lead-d">{getLocalizedString(p.description, lang)}</span>
        <span className="hm-lead-f">
          <b><Price p={p} /></b>
          {rating > 0 && <span><Star size={13} strokeWidth={1.75} aria-hidden="true" />{rating.toFixed(1)} · {tx('{{n}} reviews', { n: reviews })}</span>}
          {swList(p).slice(0, 3).map((s) => <kbd key={s} title={s}>{swMark(s)}</kbd>)}
        </span>
      </span>
    </Link>
  );
}

/* The ranking: number one in big, the next four as a list. */
function Ranking({ lists }) {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState('best');
  const lang = i18n.language?.split('-')[0] || 'en';
  const tabs = [['best', tx('Best sellers'), 'sort=popular'], ['rated', tx('Top rated'), 'rating=4'], ['free', tx('Free'), 'price=free']].filter(([k]) => lists[k]?.length);
  const list = (lists[tab] || []).slice(0, 5);
  if (!list.length) return null;
  const [first, ...rest] = list;
  const name = (p) => getLocalizedString(p.title, lang);
  return (
    <section className="hm-rank" aria-labelledby="hm-rank-t">
      <header className="hm-h">
        <div>
          <h2 id="hm-rank-t">{tx('The ranking')}</h2>
          <p>{tx('The assets editors go for the most')}</p>
        </div>
        {tabs.length > 1 && (
          <div className="hm-seg" role="group" aria-label={tx('The ranking')}>
            {tabs.map(([k, label]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{label}</button>)}
          </div>
        )}
      </header>
      <div className="hm-rank-g" key={tab}>
        <Link to={`/product/${first.id}`} className="hm-first">
          <span className="hm-first-m"><Thumb product={first} /><i>1</i></span>
          <span className="hm-first-t">
            <b>{name(first)}</b>
            <small>{tx('by {{name}}', { name: creatorOf(first) })} · {catLabel(t, first.category)}</small>
            <span className="hm-first-f">
              <strong><Price p={first} /></strong>
              <span className="btn btn-primary">{priceOf(first) === 0 && <Download size={16} strokeWidth={1.75} aria-hidden="true" />}{priceOf(first) === 0 ? tx('Get it free') : tx('See the product')}</span>
            </span>
          </span>
        </Link>
        <ol className="hm-list" start={2}>
          {rest.map((p, k) => (
            <li key={p.id}>
              <Link to={`/product/${p.id}`}>
                <i>{k + 2}</i>
                <span className="hm-list-m"><Thumb product={p} /></span>
                <span className="hm-list-t"><b>{name(p)}</b><small>{tx('by {{name}}', { name: creatorOf(p) })} · {catLabel(t, p.category)}</small></span>
                <strong><Price p={p} /></strong>
              </Link>
            </li>
          ))}
          <li className="hm-list-all"><Link to={`/marketplace?${tabs.find(([k]) => k === tab)[2]}`}>{tx('See all')}<ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true" /></Link></li>
        </ol>
      </div>
    </section>
  );
}

const faq = () => [
  [tx('What is Nothi?'), tx('A marketplace for video editors. Creators sell the presets, LUTs, transitions, sounds and project files they made, and you use them in your own videos.')],
  [tx('Which software are the assets for?'), tx('After Effects, Premiere Pro, DaVinci Resolve, CapCut, Final Cut Pro and more. Every product page lists the software it works with, and you can filter by yours.')],
  [tx('How do I get my files after buying?'), tx('The download is ready right after the payment, and it stays in your library: you can download it again whenever you want.')],
  [tx('Can I use them for my clients?'), tx('Yes. One licence is included in the price and covers all your videos, client work included. You just can’t resell or share the files.')],
  [tx('Can I sell my own assets?'), tx('Yes. Open a shop, upload your pack with a preview and a price, and keep 95% of every sale, paid out with Stripe.')],
];

/**
 * Home: a search on the Nothi cloth, the trending assets by category, the creators,
 * the categories, the newest assets, the ranking, services, questions and selling.
 */
export default function HomePage() {
  const { t } = useTranslation();
  const { isAuthenticated, isMockMode, isLoading } = useAuth();
  const [data, setData] = useState(null);
  const [gift, setGift] = useState(null);
  const [sellers, setSellers] = useState([]);
  const [services, setServices] = useState([]);
  const [stats, setStats] = useState(null);
  const [cat, setCat] = useState('');
  const [byCat, setByCat] = useState({});

  useEffect(() => {
    if (isLoading) return undefined;
    let alive = true;
    const get = (opts) => queryPublicProducts(opts, isMockMode).then((r) => r.items || []);
    Promise.all([get({ sort: 'popular', limit: 24 }), get({ sort: 'newest', limit: 12 }), get({ free: true, sort: 'popular', limit: 5 })])
      .then(([popular, fresh, free]) => { if (alive) setData({ popular, fresh, free }); })
      .catch(() => { if (alive) setData({ popular: [], fresh: [], free: [], down: true }); });
    if (GIFT_PRODUCT_ID) getProductById(GIFT_PRODUCT_ID, isMockMode).then((p) => { if (alive && p) setGift(p); }).catch(() => {});
    getTopSellers(false, isMockMode).then((l) => { if (alive) setSellers(l || []); }).catch(() => {});
    listServices().then((l) => { if (alive) setServices(l || []); }).catch(() => {});
    getMarketStats(isMockMode).then((st) => { if (alive) setStats(st); });
    return () => { alive = false; };
  }, [isMockMode, isLoading]);

  // one category at a time, kept once loaded
  useEffect(() => {
    if (!cat || byCat[cat]) return undefined;
    let alive = true;
    queryPublicProducts({ category: cat, sort: 'popular', limit: 8 }, isMockMode)
      .then((r) => { if (alive) setByCat((m) => ({ ...m, [cat]: r.items || [] })); })
      .catch(() => { if (alive) setData((d) => d && { ...d, down: true }); });
    return () => { alive = false; };
  }, [cat, byCat, isMockMode]);

  // the big search replaces the one of the top bar while it is on screen
  useHeroSearch('.hx-search', data);

  // the shops with the most sales; while nobody has sold yet, the ones behind the popular assets
  const creators = useMemo(() => {
    const all = data ? [...data.popular, ...data.fresh] : [];
    const seen = new Set();
    const from = sellers.length ? sellers : all.map((p) => ({ id: sellerOf(p), username: creatorOf(p), avatar_url: p.creator_avatar }));
    return from
      .filter((c) => c.username && !seen.has(c.username) && seen.add(c.username))
      .slice(0, 4)
      .map((c) => {
        const own = all.filter((p) => sellerOf(p) === c.id || creatorOf(p) === c.username);
        return { c: { ...c, cats: [...new Set(own.map((p) => p.category))].slice(0, 3) }, product: own[0] };
      });
  }, [data, sellers]);

  const trending = cat ? byCat[cat] : data?.popular.slice(0, 8);
  const lead = gift || data?.fresh[0];
  const rated = useMemo(() => (data?.popular || []).filter((p) => Number(p.rating) > 0).sort((a, b) => b.rating - a.rating || (b.reviews_count ?? 0) - (a.reviews_count ?? 0)), [data]);
  const picks = (data?.fresh || []).filter((p) => p.id !== lead?.id).slice(0, 4);

  return (
    <div className="mk-page hm">
      <Hero products={data?.popular} />

      <div className="hm-tabs"><CatTabs active={cat} onSelect={setCat} /></div>

      <section className="hm-sec hm-first-sec">
        <Head
          title={cat ? tx('Trending in {{name}}', { name: catLabel(t, cat) }) : tx('Trending this week')}
          sub={tx('What editors are buying right now')}
          to={cat ? `/marketplace?category=${cat}` : '/marketplace?sort=popular'}
        />
        {data?.down ? <p className="hm-none">{tx('The catalogue can’t load right now. Try again in a moment.')}</p> : trending?.length === 0
          ? <p className="hm-none">{tx('Nothing here yet.')} <Link to={isAuthenticated ? '/dashboard/upload' : '/login'}>{tx('Be the first to publish')}</Link></p>
          : <div className="hm-grid" key={cat || 'all'}>{trending ? trending.map((p) => <ProductCard key={p.id} product={p} />) : GRID.map((k) => <CardSkeleton key={k} />)}</div>}
      </section>

      {creators.length > 0 && (
        <section className="hm-sec">
          <Head title={tx('Top creators')} sub={tx('The shops editors buy from the most')} to="/best-sellers" />
          <div className="hm-crs">{creators.map(({ c, product }) => <CreatorCard key={c.username} c={c} product={product} />)}</div>
        </section>
      )}

      <section className="hm-sec">
        <Head title={tx('Shop by category')} to="/marketplace" />
        <div className="hm-cats">
          {CATS.map(({ id }) => {
            const n = stats?.byCat?.[id] || 0;
            return (
              <Link key={id} to={`/marketplace?category=${id}`} className="hm-cat">
                <Cover category={id} seed="category" />
                <b>{catLabel(t, id)}</b>
                {n > 0 && <small>{n === 1 ? tx('1 asset') : tx('{{n}} assets', { n })}</small>}
              </Link>
            );
          })}
          <Link to="/marketplace?tab=services" className="hm-cat">
            <span className="hm-cat-capy"><CapyMark /></span>
            <b>{tx('Services')}</b>
            <small>{tx('Hire a creator')}</small>
          </Link>
        </div>
      </section>

      {lead && (
        <section className="hm-sec">
          <Head title={tx('Newest')} sub={tx('Just published by the creators')} to="/marketplace?sort=newest" />
          <div className="hm-picks">
            <Lead p={lead} gift={!!gift} />
            <div className="hm-picks-g">{picks.map((p) => <ProductCard key={p.id} product={p} />)}</div>
          </div>
        </section>
      )}

      {data && <Ranking lists={{ best: data.popular, rated, free: data.free }} />}

      {services.length > 0 && (
        <section className="hm-sec">
          <Head title={tx('Hire a creator')} sub={tx('Editing, motion, colour or sound, done for you. You pay once the job is delivered')} to="/marketplace?tab=services" all={tx('See all services')} />
          <div className="hm-grid hm-svc">{services.slice(0, 4).map((svc) => <ServiceCard key={svc.id} svc={svc} />)}</div>
        </section>
      )}

      <section className="hm-sec hm-faq">
        <Head title={tx('Questions')} />
        {faq().map(([q, a]) => (
          <details key={q} name="hm-faq">
            <summary>{q}<Plus size={18} strokeWidth={1.5} aria-hidden="true" /></summary>
            <p>{a}</p>
          </details>
        ))}
        <Link to="/contact" className="hm-all">{tx('Ask another question')}<ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true" /></Link>
      </section>

      <section className="hm-sell">
        <Fabric guard=".hm-sell-t" at={sellFold} flip full dim={0.35} force={1.2} />
        <div className="hm-sell-t">
          <h2>{tx('Sell your work on Nothi')}</h2>
          <p>{tx('Open a shop in a few minutes. You keep 95% of every sale, paid out with Stripe.')}</p>
          <Link to={isAuthenticated ? '/dashboard/upload' : '/login'} className="btn btn-primary">{tx('Open my shop')}</Link>
        </div>
      </section>
    </div>
  );
}
