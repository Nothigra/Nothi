import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Search, X, Clock, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { queryPublicProducts } from '../../api/productApi';
import { getTopSellers } from '../../api/leaderboardApi';
import { supabase } from '../../lib/supabase';
import { getLocalizedString } from '../../utils/i18nHelpers';
import { getThumbnailUrl } from '../../utils/mediaHelpers';
import { useDebounce } from '../../hooks/useUnifiedSearch';
import Cover from './Cover';
import { CATS, catLabel } from './cats';
import { MOCK_CREATORS } from '../../lib/seed';
import tx from '../../lib/tx';
import { NiSearch } from '../icons/NothiIcons';
import './TopSearch.css';

const RECENT_KEY = 'nothi-recent-searches';
const readRecent = () => {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').slice(0, 6); } catch { return []; }
};
const writeRecent = (list) => {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 6))); } catch { /* private mode */ }
};

/**
 * The search bar at the top of every page.
 * Empty: recent searches and categories. Typing: products and creators live.
 * Enter: the full results with filters (Explore page).
 */
export default function TopSearch() {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || 'en').split('-')[0];
  const { isMockMode } = useAuth();
  const { formatPrice } = useCurrency();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const box = useRef(null);
  const input = useRef(null);

  const urlQ = pathname === '/marketplace' ? new URLSearchParams(search).get('q') || '' : '';
  const [q, setQ] = useState(urlQ);
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState(readRecent);
  const [res, setRes] = useState({ products: [], creators: [], for: '' });
  const [active, setActive] = useState(-1);
  const dq = useDebounce(q.trim(), 220);

  // the box shows what the results page is showing
  const [lastUrlQ, setLastUrlQ] = useState(urlQ);
  if (urlQ !== lastUrlQ) { setLastUrlQ(urlQ); setQ(urlQ); }

  // close on page change
  const [lastPath, setLastPath] = useState(pathname + search);
  if (pathname + search !== lastPath) { setLastPath(pathname + search); setOpen(false); }

  useEffect(() => {
    if (!dq) return undefined;
    let alive = true;
    const term = dq.toLowerCase();
    const creators = isMockMode
      ? getTopSellers(false, true).then((l) => (l || []).filter((c) => (c.username || '').toLowerCase().includes(term)).slice(0, 3))
      : supabase.from('public_profiles').select('id, username, avatar_url').ilike('username', `%${term.replace(/[%,()*\\]/g, ' ')}%`).limit(3).then((r) => r.data || []);
    Promise.all([
      queryPublicProducts({ search: dq, sort: 'popular', limit: 5 }, isMockMode).then((r) => r.items || []),
      creators.catch(() => []),
    ]).then(([products, cr]) => { if (alive) { setRes({ products, creators: cr, for: dq }); setActive(-1); } });
    return () => { alive = false; };
  }, [dq, isMockMode]);

  // click outside / Escape closes
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', down);
    return () => document.removeEventListener('pointerdown', down);
  }, [open]);

  // "/" jumps to the search, like most shops
  useEffect(() => {
    const key = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
      e.preventDefault();
      input.current?.focus();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  const go = (term) => {
    const s = (term ?? q).trim();
    setOpen(false);
    input.current?.blur();
    if (!s) { navigate('/marketplace'); return; }
    const next = [s, ...recent.filter((r) => r.toLowerCase() !== s.toLowerCase())];
    setRecent(next.slice(0, 6));
    writeRecent(next);
    navigate(`/marketplace?q=${encodeURIComponent(s)}`);
  };

  const typing = q.trim().length > 0;
  const fresh = typing && res.for === dq && dq === q.trim();

  // everything the arrow keys can reach, in order (plain data; acted on in runItem)
  const items = useMemo(() => {
    if (!typing) return recent.map((r) => ({ kind: 'recent', key: r }));
    const list = [{ kind: 'all', key: '__all' }];
    if (fresh) {
      res.products.forEach((p) => list.push({ kind: 'p', key: p.id, p }));
      res.creators.forEach((c) => list.push({ kind: 'c', key: c.username }));
    }
    return list;
  }, [typing, recent, fresh, res]);

  const runItem = (it) => {
    if (it.kind === 'recent') go(it.key);
    else if (it.kind === 'all') go();
    else if (it.kind === 'p') { setOpen(false); navigate(`/product/${it.key}`, { state: { product: it.p } }); }
    else if (it.kind === 'c') { setOpen(false); navigate(`/creator/${it.key}`); }
  };

  const onKey = (e) => {
    if (e.key === 'Escape') { setOpen(false); input.current?.blur(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(items.length - 1, a + 1)); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (active >= 0 && items[active]) runItem(items[active]);
      else go();
    }
  };

  const idx = (key) => items.findIndex((it) => it.key === key);
  const removeRecent = (r) => {
    const next = recent.filter((x) => x !== r);
    setRecent(next);
    writeRecent(next);
  };

  return (
    <div className={`tsearch${open ? ' open' : ''}`} ref={box}>
      <form role="search" className="tsearch-f glass" onSubmit={(e) => { e.preventDefault(); go(); }}>
        <NiSearch className="tsearch-i" size={18} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder={typeof window !== 'undefined' && window.innerWidth < 600 ? tx('Search') : tx('Search presets, LUTs, SFX, creators…')}
          aria-label={tx('Search')}
          aria-expanded={open}
          aria-controls="tsearch-list"
          aria-activedescendant={active >= 0 ? `ts-${active}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
        />
        {q ? (
          <button type="button" className="tsearch-x" onClick={() => { setQ(''); input.current?.focus(); }} aria-label={tx('Clear')}>
            <X size={15} />
          </button>
        ) : (
          <kbd className="tsearch-k" aria-hidden="true">/</kbd>
        )}
      </form>

      {open && (
        <div className="tsearch-pop" id="tsearch-list" role="listbox">
          {!typing && (
            <>
              {recent.length > 0 && (
                <div className="ts-sec">
                  <h6>{tx('Recent searches')}</h6>
                  {recent.map((r) => (
                    <div key={r} id={`ts-${idx(r)}`} className={`ts-row${active === idx(r) ? ' on' : ''}`} role="option" aria-selected={active === idx(r)}>
                      <button type="button" className="ts-main" onClick={() => go(r)}><Clock size={15} />{r}</button>
                      <button type="button" className="ts-del" onClick={() => removeRecent(r)} aria-label={tx('Remove')}><X size={13} /></button>
                    </div>
                  ))}
                </div>
              )}
              <div className="ts-sec">
                <h6>{tx('Browse a category')}</h6>
                <div className="ts-cats">
                  {CATS.map(({ id, icon: Icon }) => (
                    <Link key={id} to={`/marketplace?category=${id}`} onClick={() => setOpen(false)}>
                      <Icon size={15} strokeWidth={1.9} />{catLabel(t, id)}
                    </Link>
                  ))}
                </div>
              </div>
            </>
          )}

          {typing && (
            <>
              <div id={`ts-${idx('__all')}`} className={`ts-row${active === idx('__all') ? ' on' : ''}`} role="option" aria-selected={active === idx('__all')}>
                <button type="button" className="ts-main ts-all" onClick={() => go()}>
                  <Search size={15} />
                  <span>{tx('See all results for')} <b>{q.trim()}</b></span>
                  <ArrowUpRight size={15} className="ts-go" />
                </button>
              </div>

              {fresh && res.products.length > 0 && (
                <div className="ts-sec">
                  <h6>{tx('Products')}</h6>
                  {res.products.map((p) => {
                    const title = getLocalizedString(p.title, lang);
                    const thumb = getThumbnailUrl(p);
                    const price = Number(p.sale_price ?? p.salePrice ?? p.price) || 0;
                    const i = idx(p.id);
                    return (
                      <Link key={p.id} id={`ts-${i}`} to={`/product/${p.id}`} state={{ product: p }} role="option" aria-selected={active === i}
                        className={`ts-prod${active === i ? ' on' : ''}`} onClick={() => setOpen(false)}>
                        <span className="ts-th">{thumb ? <img src={thumb} alt="" /> : <Cover category={p.category} seed={String(p.id)} />}</span>
                        <span className="ts-pt">
                          <b>{title}</b>
                          <small>{[catLabel(t, p.category), p.creator_username || p.creatorName || MOCK_CREATORS.find((c) => c.id === (p.creator_id || p.seller_id))?.username].filter(Boolean).join(' · ')}</small>
                        </span>
                        <span className="ts-pp">{price === 0 ? tx('Free') : formatPrice(price)}</span>
                      </Link>
                    );
                  })}
                </div>
              )}

              {fresh && res.creators.length > 0 && (
                <div className="ts-sec">
                  <h6>{tx('Creators')}</h6>
                  {res.creators.map((c) => {
                    const i = idx(c.username);
                    return (
                      <Link key={c.username} id={`ts-${i}`} to={`/creator/${c.username}`} role="option" aria-selected={active === i}
                        className={`ts-prod${active === i ? ' on' : ''}`} onClick={() => setOpen(false)}>
                        <span className="ts-th ts-av">{c.avatar_url ? <img src={c.avatar_url} alt="" /> : c.username.charAt(0).toUpperCase()}</span>
                        <span className="ts-pt"><b>{c.username}</b><small>{tx('Creator')}</small></span>
                      </Link>
                    );
                  })}
                </div>
              )}

              {fresh && res.products.length === 0 && res.creators.length === 0 && (
                <div className="ts-none">
                  <p>{tx('Nothing matches yet. Try a software name, like “After Effects”, or look in:')}</p>
                  <div className="ts-cats">
                    {CATS.slice(0, 6).map(({ id, icon: Icon }) => (
                      <Link key={id} to={`/marketplace?category=${id}`} onClick={() => setOpen(false)}><Icon size={15} />{catLabel(t, id)}</Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
