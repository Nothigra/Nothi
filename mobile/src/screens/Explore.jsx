import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Search, X, SlidersHorizontal, ArrowUpDown, Check } from 'lucide-react';
import { useT } from '../lib/i18n';
import { CATEGORIES, SOFTWARE, fetchProducts, priceOf, text, useQuery } from '../lib/data';
import { tap } from '../lib/native';
import { Chips, Empty, Screen, Sheet, Tile, TileSkeletons } from '../components/ui';

const SORTS = ['popular', 'new', 'priceUp', 'priceDown', 'rating'];
const norm = (s) => (s || '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export default function Explore() {
  const { t } = useT();
  const loc = useLocation();
  const q = useQuery('products', fetchProducts);
  const input = useRef(null);
  const [term, setTerm] = useState('');
  const [cat, setCat] = useState('all');
  const [soft, setSoft] = useState([]);
  const [price, setPrice] = useState('any');
  const [sort, setSort] = useState('popular');
  const [sheet, setSheet] = useState(null); // 'sort' | 'filters'

  // links from Home: ?cat=…, ?sort=…, ?price=free, ?focus=1
  useEffect(() => {
    if (loc.pathname !== '/explore' || !loc.search) return;
    const sp = new URLSearchParams(loc.search);
    if (sp.get('cat')) setCat(sp.get('cat'));
    if (sp.get('sort')) setSort(sp.get('sort'));
    if (sp.get('price')) setPrice(sp.get('price'));
    if (sp.get('focus')) setTimeout(() => input.current?.focus(), 250);
  }, [loc.pathname, loc.search]);

  const list = useMemo(() => {
    const words = norm(term).split(/\s+/).filter(Boolean);
    let r = (q.data || []).filter((p) => {
      if (cat !== 'all' && p.category !== cat) return false;
      if (soft.length && !soft.some((s) => (p.software || []).includes(s))) return false;
      const v = priceOf(p);
      if (price === 'free' && v > 0) return false;
      if (price === 'paid' && v === 0) return false;
      if (!words.length) return true;
      const hay = norm([text(p.title, 'fr'), text(p.title, 'en'), text(p.title, 'es'), p.creator_username, p.category, t(`cat.${p.category}`), ...(p.software || [])].join(' '));
      return words.every((w) => hay.includes(w));
    });
    const by = {
      popular: (a, b) => (b.popular_score || 0) - (a.popular_score || 0) || (b.sales_count || 0) - (a.sales_count || 0),
      new: (a, b) => new Date(b.created_at) - new Date(a.created_at),
      priceUp: (a, b) => priceOf(a) - priceOf(b),
      priceDown: (a, b) => priceOf(b) - priceOf(a),
      rating: (a, b) => (b.rating || 0) - (a.rating || 0),
    }[sort];
    r = [...r].sort(by);
    return r;
  }, [q.data, term, cat, soft, price, sort, t]);

  const nFilters = soft.length + (price !== 'any' ? 1 : 0);
  const catItems = [{ id: 'all', label: t('cat.all') }, ...CATEGORIES.map((c) => ({ id: c, label: t(`cat.${c}`) }))];

  return (
    <Screen title={t('ex.title')} onRefresh={q.reload}>
      <div className="sticky-search">
        <label className="search-field">
          <Search size={19} />
          <input ref={input} value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t('home.search')}
            enterKeyHint="search" onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          {term && <button type="button" className="clear" onClick={() => setTerm('')} aria-label="clear"><X size={16} /></button>}
        </label>
        <Chips items={catItems} value={cat} onChange={setCat} />
      </div>

      <div className="ex-tools">
        <span className="muted">{list.length === 1 ? t('ex.result') : t('ex.results', { n: list.length })}</span>
        <div className="ex-btns">
          <button type="button" className="pill-btn" onClick={() => { tap(); setSheet('sort'); }}><ArrowUpDown size={15} />{t(`sort.${sort}`)}</button>
          <button type="button" className={`pill-btn ${nFilters ? 'on' : ''}`} onClick={() => { tap(); setSheet('filters'); }}>
            <SlidersHorizontal size={15} />{t('ex.filters')}{nFilters > 0 && <i>{nFilters}</i>}
          </button>
        </div>
      </div>

      {q.loading && !q.data ? <TileSkeletons n={6} />
        : list.length ? <div className="grid">{list.map((p) => <Tile key={p.id} p={p} />)}</div>
          : <Empty icon={<Search size={34} />} title={t('ex.none')} sub={t('ex.noneSub')}
            action={nFilters || cat !== 'all' || term ? t('ex.reset') : null}
            onAction={() => { setTerm(''); setCat('all'); setSoft([]); setPrice('any'); }} />}

      <Sheet open={sheet === 'sort'} onClose={() => setSheet(null)} title={t('ex.sort')}>
        <div className="opt-list">
          {SORTS.map((s) => (
            <button key={s} type="button" className={`opt ${sort === s ? 'on' : ''}`} onClick={() => { tap(); setSort(s); setSheet(null); }}>
              {t(`sort.${s}`)}{sort === s && <Check size={18} />}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === 'filters'} onClose={() => setSheet(null)} title={t('ex.filters')}
        footer={<>
          <button type="button" className="btn ghost" onClick={() => { setSoft([]); setPrice('any'); }}>{t('ex.reset')}</button>
          <button type="button" className="btn primary grow" onClick={() => setSheet(null)}>{t('ex.apply')} · {list.length}</button>
        </>}>
        <h4 className="sheet-h">{t('ex.price')}</h4>
        <div className="seg">
          {[['any', t('ex.anyPrice')], ['free', t('ex.freeOnly')], ['paid', t('ex.paidOnly')]].map(([id, l]) => (
            <button key={id} type="button" className={price === id ? 'on' : ''} onClick={() => { tap(); setPrice(id); }}>{l}</button>
          ))}
        </div>
        <h4 className="sheet-h">{t('ex.software')}</h4>
        <div className="wrap-chips">
          {SOFTWARE.map((s) => {
            const on = soft.includes(s);
            return (
              <button key={s} type="button" className={`chip ${on ? 'on' : ''}`}
                onClick={() => { tap(); setSoft(on ? soft.filter((x) => x !== s) : [...soft, s]); }}>
                {on && <Check size={14} />}{s}
              </button>
            );
          })}
        </div>
      </Sheet>
    </Screen>
  );
}
