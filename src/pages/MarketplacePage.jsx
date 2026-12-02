import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { SlidersHorizontal, X, Check, Star, ChevronDown, LayoutGrid } from 'lucide-react';
import ProductCard from '../components/product/ProductCard';
import { CardSkeleton } from '../components/market/ProductRail';
import { CATS, catLabel } from '../components/market/cats';
import Select from '../components/ui/Select';
import PortalWhen from '../components/common/PortalWhen';
import EmptyState from '../components/common/EmptyState';
import { ServicesBrowse } from './v2/ServicesPages';
import { useAuth } from '../context/AuthContext';
import { useScreenFocus } from '../lib/screenFocus';
import { queryPublicProducts } from '../api/productApi';
import { SOFTWARE_LIST, STYLE_LIST } from '../lib/seed';
import tx from '../lib/tx';
import '../components/market/market.css';
import './MarketplacePage.css';

const PAGE_SIZE = 24;
const SOFTWARE = SOFTWARE_LIST.filter((s) => s !== 'Other');

// price filter: one choice, kept in the address (?price=)
const PRICES = [
  { id: '', label: 'Any price' },
  { id: 'free', label: 'Free', free: true },
  { id: 'u10', label: 'Under €10', max: 9.99 },
  { id: 'u25', label: 'Under €25', max: 24.99 },
  { id: 'u50', label: 'Under €50', max: 49.99 },
  { id: 'o50', label: '€50 and more', min: 50 },
];

const SORTS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'priceLow', label: 'Price: low to high' },
  { value: 'priceHigh', label: 'Price: high to low' },
];

const list = (v) => (v ? v.split(',').filter(Boolean) : []);

/**
 * Explore: every product, with the filters always on the left.
 * The address holds the filters, so a search can be shared or bookmarked.
 */
export default function MarketplacePage() {
  const { t } = useTranslation();
  const { isMockMode, isLoading: authLoading } = useAuth();
  const [params, setParams] = useSearchParams();

  const tab = params.get('tab') === 'services' ? 'services' : 'assets';
  const category = CATS.some((c) => c.id === params.get('category')) ? params.get('category') : '';
  const q = (params.get('q') || '').trim();
  const sort = SORTS.some((s) => s.value === params.get('sort')) ? params.get('sort') : 'popular';
  const price = PRICES.find((p) => p.id === (params.get('price') || '')) || PRICES[0];
  const software = list(params.get('software'));
  const style = list(params.get('style'));
  const rating = params.get('rating') === '4' ? 4 : 0;

  const setParam = useCallback((key, value) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value == null || value === '' || (Array.isArray(value) && value.length === 0)) next.delete(key);
      else next.set(key, Array.isArray(value) ? value.join(',') : String(value));
      return next;
    }, { replace: true });
  }, [setParams]);

  const toggleIn = (key, current, value) => setParam(key, current.includes(value) ? current.filter((x) => x !== value) : [...current, value]);

  const clearAll = () => setParams(q ? { q } : {}, { replace: true });

  // ---------- products, page by page ----------
  const priceId = price.id;
  const swKey = software.join(',');
  const stKey = style.join(',');
  const query = useMemo(() => ({
    category: category || 'all',
    software: list(swKey),
    style: list(stKey),
    free: PRICES.find((x) => x.id === priceId).free ? true : undefined,
    priceMin: PRICES.find((x) => x.id === priceId).min,
    priceMax: PRICES.find((x) => x.id === priceId).max,
    minRating: rating || undefined,
    search: q,
    sort,
  }), [category, swKey, stKey, priceId, rating, q, sort]);

  const [items, setItems] = useState([]);
  const [count, setCount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinel = useRef(null);

  useEffect(() => {
    if (authLoading || tab !== 'assets') return undefined;
    let alive = true;
    setLoading(true);
    queryPublicProducts({ ...query, limit: PAGE_SIZE, offset: 0 }, isMockMode).then(({ items: rows, count: n }) => {
      if (!alive) return;
      setItems(rows);
      setCount(n ?? rows.length);
      setMore(rows.length === PAGE_SIZE);
      setLoading(false);
    });
    return () => { alive = false; };
  }, [query, isMockMode, authLoading, tab]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !more) return;
    setLoadingMore(true);
    const { items: rows } = await queryPublicProducts({ ...query, limit: PAGE_SIZE, offset: items.length }, isMockMode);
    setItems((prev) => {
      const seen = new Set(prev.map((p) => p.id));
      return [...prev, ...rows.filter((p) => !seen.has(p.id))];
    });
    setMore(rows.length === PAGE_SIZE);
    setLoadingMore(false);
  }, [loadingMore, more, query, items.length, isMockMode]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return undefined;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) loadMore(); }, { rootMargin: '700px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [more, loadMore]);

  // ---------- phone: filters in a sheet ----------
  const [sheet, setSheet] = useState(false);
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 960);
  useEffect(() => {
    const onResize = () => setPhone(window.innerWidth <= 960);
    addEventListener('resize', onResize);
    return () => removeEventListener('resize', onResize);
  }, []);
  const { active: screenActive } = useScreenFocus();
  useEffect(() => { if (!screenActive) setSheet(false); }, [screenActive]);
  useEffect(() => {
    if (!sheet) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && setSheet(false);
    addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; removeEventListener('keydown', onKey); };
  }, [sheet]);

  // ---------- what is filtered right now (the removable pills) ----------
  const pills = [
    ...(category ? [{ key: 'category', label: catLabel(t, category), off: () => setParam('category', '') }] : []),
    ...software.map((s) => ({ key: `sw-${s}`, label: s, off: () => toggleIn('software', software, s) })),
    ...(price.id ? [{ key: 'price', label: tx(price.label), off: () => setParam('price', '') }] : []),
    ...(rating ? [{ key: 'rating', label: tx('4 stars and up'), off: () => setParam('rating', '') }] : []),
    ...style.map((s) => ({ key: `st-${s}`, label: s, off: () => toggleIn('style', style, s) })),
  ];

  const title = q
    ? tx('Results for “{{q}}”', { q })
    : category ? catLabel(t, category) : tx('All assets');

  const panel = (
    <FilterPanel
      t={t}
      category={category}
      software={software}
      style={style}
      price={price}
      rating={rating}
      setParam={setParam}
      toggleIn={toggleIn}
      clearAll={clearAll}
      active={pills.length}
    />
  );

  return (
    <div className="mk-page xp">
      <header className="xp-head">
        <div className="xp-title">
          <h1>{title}</h1>
          {tab === 'assets' && count != null && !loading && (
            <span className="xp-count">{tx(count === 1 ? '1 result' : '{{n}} results', { n: count })}</span>
          )}
        </div>
        <div className="xp-tabs" role="tablist" aria-label={tx('What to browse')}>
          {[['assets', tx('Assets')], ['services', tx('Services')]].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''}
              onClick={() => setParam('tab', id === 'services' ? 'services' : '')}>{label}</button>
          ))}
        </div>
      </header>

      {tab === 'services' ? (
        <ServicesBrowse query={q} />
      ) : (
        <div className="xp-body">
          {!phone && <aside className="xp-side" aria-label={tx('Filters')}>{panel}</aside>}

          <div className="xp-main">
            <div className="xp-bar">
              {phone && (
                <button type="button" className="xp-fbtn" onClick={() => setSheet(true)}>
                  <SlidersHorizontal size={16} /> {tx('Filters')}
                  {pills.length > 0 && <b>{pills.length}</b>}
                </button>
              )}
              <div className="xp-pills">
                {pills.map((p) => (
                  <button key={p.key} type="button" className="xp-pill" onClick={p.off} aria-label={tx('Remove filter {{f}}', { f: p.label })}>
                    {p.label}<X size={13} strokeWidth={2.4} />
                  </button>
                ))}
                {pills.length > 1 && <button type="button" className="xp-clear" onClick={clearAll}>{tx('Clear all')}</button>}
              </div>
              <div className="xp-sort">
                <Select
                  value={sort}
                  onChange={(v) => setParam('sort', v === 'popular' ? '' : v)}
                  options={SORTS.map((s) => ({ value: s.value, label: tx(s.label) }))}
                  aria-label={tx('Sort')}
                />
              </div>
            </div>

            {loading ? (
              <div className="pgrid">{Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)}</div>
            ) : items.length > 0 ? (
              <>
                <div className="pgrid">
                  {items.map((p) => <ProductCard key={p.id} product={p} />)}
                </div>
                {more && (
                  <div ref={sentinel} className="xp-more">
                    <button type="button" className="btn btn-outline" onClick={loadMore} disabled={loadingMore}>
                      {loadingMore ? tx('Loading…') : tx('Show more')}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <EmptyState
                mood="idle"
                title={q ? tx('Nothing for “{{q}}” yet', { q }) : tx('No products match these filters')}
                text={pills.length ? tx('Remove a filter or two to see more.') : tx('Try another word, or browse a category.')}
                action={pills.length ? tx('Clear filters') : tx('Browse everything')}
                onClick={pills.length ? clearAll : undefined}
                to={pills.length ? undefined : '/marketplace'}
              />
            )}
          </div>
        </div>
      )}

      {phone && (
        <PortalWhen active>
          <div className={`xp-scrim${sheet ? ' on' : ''}`} onClick={() => setSheet(false)} aria-hidden="true" />
          <div className={`xp-sheet${sheet ? ' on' : ''}`} role="dialog" aria-modal="true" aria-label={tx('Filters')} aria-hidden={!sheet}>
            <div className="xp-sheet-h">
              <b>{tx('Filters')}</b>
              <button type="button" className="xp-x" onClick={() => setSheet(false)} aria-label={tx('Close')}><X size={18} /></button>
            </div>
            <div className="xp-sheet-b">{panel}</div>
            <div className="xp-sheet-f">
              <button type="button" className="btn btn-primary" onClick={() => setSheet(false)}>
                {loading ? tx('Show results') : tx(count === 1 ? 'Show 1 result' : 'Show {{n}} results', { n: count ?? 0 })}
              </button>
            </div>
          </div>
        </PortalWhen>
      )}
    </div>
  );
}

/* the filters: categories, software, price, rating, style */
function FilterPanel({ t, category, software, style, price, rating, setParam, toggleIn, clearAll, active }) {
  const [allSw, setAllSw] = useState(false);
  const [styleOpen, setStyleOpen] = useState(style.length > 0);
  const swShown = allSw ? SOFTWARE : SOFTWARE.slice(0, 7);

  return (
    <div className="fp">
      <section className="fp-g fp-g-cat">
        <h3>{tx('Category')}</h3>
        <div className="fp-cats">
          <button type="button" className={!category ? 'on' : ''} onClick={() => setParam('category', '')}>
            <LayoutGrid size={16} strokeWidth={1.9} />{tx('All assets')}
          </button>
          {CATS.map(({ id, icon: Icon }) => (
            <button key={id} type="button" className={category === id ? 'on' : ''} onClick={() => setParam('category', category === id ? '' : id)}>
              <Icon size={16} strokeWidth={1.9} />{catLabel(t, id)}
            </button>
          ))}
        </div>
      </section>

      <section className="fp-g">
        <h3>{tx('Works with')}</h3>
        <div className="fp-checks">
          {swShown.map((s) => (
            <label key={s} className="fp-check">
              <input type="checkbox" checked={software.includes(s)} onChange={() => toggleIn('software', software, s)} />
              <span className="fp-box"><Check size={12} strokeWidth={3} /></span>
              {s}
            </label>
          ))}
        </div>
        {SOFTWARE.length > 7 && (
          <button type="button" className="fp-more" onClick={() => setAllSw((v) => !v)}>
            {allSw ? tx('Show less') : tx('Show all ({{n}})', { n: SOFTWARE.length })}
          </button>
        )}
      </section>

      <section className="fp-g">
        <h3>{tx('Price')}</h3>
        <div className="fp-chips">
          {PRICES.map((p) => (
            <button key={p.id || 'any'} type="button" className={price.id === p.id ? 'on' : ''} onClick={() => setParam('price', p.id)}>
              {tx(p.label)}
            </button>
          ))}
        </div>
      </section>

      <section className="fp-g">
        <h3>{tx('Rating')}</h3>
        <label className="fp-check">
          <input type="checkbox" checked={rating === 4} onChange={() => setParam('rating', rating === 4 ? '' : '4')} />
          <span className="fp-box"><Check size={12} strokeWidth={3} /></span>
          <span className="fp-stars"><Star size={13} fill="currentColor" strokeWidth={0} /> {tx('4 stars and up')}</span>
        </label>
      </section>

      <section className="fp-g">
        <button type="button" className="fp-fold" aria-expanded={styleOpen} onClick={() => setStyleOpen((v) => !v)}>
          <h3>{tx('Editing style')}{style.length > 0 && <b>{style.length}</b>}</h3>
          <ChevronDown size={16} />
        </button>
        {styleOpen && (
          <div className="fp-chips">
            {STYLE_LIST.map((s) => (
              <button key={s} type="button" className={style.includes(s) ? 'on' : ''} onClick={() => toggleIn('style', style, s)}>{s}</button>
            ))}
          </div>
        )}
      </section>

      {active > 0 && <button type="button" className="fp-reset" onClick={clearAll}>{tx('Clear all filters')}</button>}
      <p className="fp-note">
        {tx('Selling your own assets?')} <Link to="/sell">{tx('Open a shop')}</Link>
      </p>
    </div>
  );
}
