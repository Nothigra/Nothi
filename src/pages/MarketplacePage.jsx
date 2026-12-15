import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { NiSearch } from '../components/icons/NothiIcons';
import ProductCard from '../components/product/ProductCard';
import { CardSkeleton } from '../components/market/ProductRail';
import { CATS, catLabel } from '../components/market/cats';
import FilterPanel, { FilterBar } from '../components/market/FilterPanel';
import CatTabs from '../components/market/CatTabs';
import { PRICES, SORTS, list } from '../components/market/filters';
import SortMenu from '../components/market/SortMenu';
import PortalWhen from '../components/common/PortalWhen';
import EmptyState from '../components/common/EmptyState';
import { ServicesBrowse } from './v2/ServicesPages';
import { useAuth } from '../context/AuthContext';
import { useScreenFocus } from '../lib/screenFocus';
import { useUiPrefs } from '../lib/uiPrefs';
import { queryPublicProducts } from '../api/productApi';
import tx from '../lib/tx';
import useHeroSearch from '../lib/useHeroSearch';
import { NiFilters } from '../components/icons/NothiIcons';
import emLast from '../components/market/emLast';
import '../components/market/market.css';
import './MarketplacePage.css';

const PAGE_SIZE = 24;


/**
 * Explore: every product, a big search on top, every filter choice in rows above the results.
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

  // ---------- filters: rows above the results (a sheet on phones) ----------
  const [prefs, setPrefs] = useUiPrefs();
  const fOpen = prefs.filters ?? true;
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
  const toggleFilters = () => (phone ? setSheet(true) : setPrefs({ filters: !fOpen }));

  // ---------- what is filtered right now (the removable pills) ----------
  const pills = [
    ...software.map((s) => ({ key: `sw-${s}`, label: s, off: () => toggleIn('software', software, s) })),
    ...(price.id ? [{ key: 'price', label: tx(price.label), off: () => setParam('price', '') }] : []),
    ...(rating ? [{ key: 'rating', label: tx('4 stars and up'), off: () => setParam('rating', '') }] : []),
    ...style.map((s) => ({ key: `st-${s}`, label: s, off: () => toggleIn('style', style, s) })),
  ];

  // a category tab keeps the other filters
  const hrefFor = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set('category', id); else next.delete('category');
    const qs = next.toString();
    return `/marketplace${qs ? `?${qs}` : ''}`;
  };

  const title = q
    ? tx('Results for “{{q}}”', { q })
    : category ? catLabel(t, category) : tx('All assets');

  const panel = (closable, title) => (
    <FilterPanel
      value={{ software, style, price, rating }}
      onToggle={toggleIn}
      onSet={setParam}
      onClear={clearAll}
      active={pills.length}
      onClose={closable}
      title={title}
    />
  );

  // the page's big search: typed words go to the address on submit
  const [words, setWords] = useState(q);
  const [seenQ, setSeenQ] = useState(q);
  if (seenQ !== q) { setSeenQ(q); setWords(q); } // the address changed (top search, back button)
  useHeroSearch('.xp-search', tab);
  const search = (e) => { e.preventDefault(); setParam('q', words.trim()); };

  // once the toolbar scrolls away, a slim bar keeps filters and sort at hand
  const toolsRef = useRef(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = toolsRef.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '-84px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [tab]);
  const backToFilters = () => {
    setPrefs({ filters: true });
    const el = toolsRef.current;
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 96, behavior: 'smooth' });
  };
  const sortMenu = (
    <SortMenu
      value={sort}
      onChange={(v) => setParam('sort', v === 'popular' ? '' : v)}
      options={SORTS.map((s) => ({ value: s.value, label: tx(s.label) }))}
    />
  );

  return (
    <div className="mk-page xp">
      <header className="xp-head">
        <div className="xp-title">
          <h1 key={title}>{emLast(title)}</h1>
          {tab === 'assets' && count != null && !loading && (
            <span className="xp-count" key={count}>{tx(count === 1 ? '1 result' : '{{n}} results', { n: count })}</span>
          )}
        </div>
        <form role="search" className="bb-search xp-search" onSubmit={search}>
          <NiSearch size={20} aria-hidden="true" />
          <input
            type="search"
            value={words}
            onChange={(e) => setWords(e.target.value)}
            placeholder={tx('Search presets, LUTs, SFX, creators…')}
            aria-label={tx('Search')}
            autoComplete="off"
            enterKeyHint="search"
          />
          {words && (
            <button type="button" className="xp-search-x" onClick={() => { setWords(''); if (q) setParam('q', ''); }} aria-label={tx('Clear')}>
              <X size={15} strokeWidth={2.2} />
            </button>
          )}
          <button type="submit" className="btn btn-primary">{tx('Search')}</button>
        </form>
      </header>

      {tab === 'services' ? (
        <>
          <ServicesBrowse query={q} />
        </>
      ) : (
        <>
          <div className="xp-tools" ref={toolsRef}>
            <button type="button" className={`fbtn${fOpen && !phone ? ' on' : ''}`} onClick={toggleFilters} aria-expanded={phone ? sheet : fOpen}>
              <NiFilters size={18} aria-hidden="true" />
              <span>{tx('Filters')}</span>
              {pills.length > 0 && <b key={pills.length}>{pills.length}</b>}
            </button>
            <CatTabs active={category} hrefFor={hrefFor} />
            {sortMenu}
          </div>

          {!phone && (
            <div className={`xp-stick${stuck ? ' on' : ''}`} aria-hidden={!stuck} inert={!stuck || undefined}>
              <div className="xp-stick-in">
                <b className="xp-stick-t">{title}</b>
                {count != null && !loading && <span className="xp-count">{tx(count === 1 ? '1 result' : '{{n}} results', { n: count })}</span>}
                <span className="xp-stick-sp" />
                <button type="button" className="fbtn" onClick={backToFilters}>
                  <NiFilters size={18} aria-hidden="true" />
                  <span>{tx('Filters')}</span>
                  {pills.length > 0 && <b>{pills.length}</b>}
                </button>
                {sortMenu}
              </div>
            </div>
          )}

          <div className={`xp-pills${pills.length && (phone || !fOpen) ? ' on' : ''}`}>
            <div>
              {pills.map((p) => (
                <button key={p.key} type="button" className="xp-pill" onClick={p.off} aria-label={tx('Remove filter {{f}}', { f: p.label })}>
                  {p.label}<X size={13} strokeWidth={2.4} />
                </button>
              ))}
              {pills.length > 1 && <button type="button" className="xp-clear" onClick={clearAll}>{tx('Clear all')}</button>}
            </div>
          </div>

          {!phone && (
            <div className={`xp-fbar${fOpen ? ' on' : ''}`} aria-label={tx('Filters')} role="group" inert={!fOpen || undefined}>
              <FilterBar value={{ software, style, price, rating }} onToggle={toggleIn} onSet={setParam} onClear={clearAll} active={pills.length} />
            </div>
          )}

          <div className="xp-body">
            <div className="xp-main">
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
                  text={pills.length || category ? tx('Remove a filter or two to see more.') : tx('Try another word, or browse a category.')}
                  action={pills.length || category ? tx('Clear filters') : tx('Browse everything')}
                  onClick={pills.length || category ? clearAll : undefined}
                  to={pills.length || category ? undefined : '/marketplace'}
                >
                  {/* never a dead end: a few places to look instead */}
                  <div className="xp-suggest">
                    <span>{tx('Or look in')}</span>
                    {CATS.filter((c) => c.id !== category).slice(0, 5).map(({ id, icon: Icon }) => (
                      <Link key={id} to={`/marketplace?category=${id}`}><Icon size={15} />{catLabel(t, id)}</Link>
                    ))}
                    <Link to="/marketplace?tab=services">{tx('Services')}</Link>
                  </div>
                </EmptyState>
              )}
            </div>
          </div>
        </>
      )}

      {phone && (
        <PortalWhen active>
          <div className={`xp-scrim${sheet ? ' on' : ''}`} onClick={() => setSheet(false)} aria-hidden="true" />
          <div className={`xp-sheet${sheet ? ' on' : ''}`} role="dialog" aria-modal="true" aria-label={tx('Filters')} aria-hidden={!sheet} inert={!sheet || undefined}>
            <i className="xp-grab" aria-hidden="true" />
            <div className="xp-sheet-b">{panel(() => setSheet(false))}</div>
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
