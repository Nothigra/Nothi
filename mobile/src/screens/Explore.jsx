import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Search, ArrowUpDown, Check, ChevronDown } from 'lucide-react';
import { NiFilters } from '../../../src/components/icons/NothiIcons';
import { useT } from '../lib/i18n';
import { SOFTWARE, fetchProducts, priceOf, text, useQuery } from '../lib/data';
import { tap } from '../lib/native';
import { CatTabs, SearchBar } from '../components/Market';
import { TopLeft, TopRight } from '../components/TopBar';
import { Empty, Screen, Sheet, Tile, TileSkeletons } from '../components/ui';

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
  const scroller = useRef(null);
  const line = useRef(null);
  const [far, setFar] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setFar(!e.isIntersecting && e.boundingClientRect.height > 0), { rootMargin: '-70px 0px 0px' });
    io.observe(line.current);
    return () => io.disconnect();
  }, []);
  const [sheet, setSheet] = useState(null); // 'sort' | 'filters'

  // links from Home: ?cat=…, ?sort=…, ?price=free, ?focus=1
  useEffect(() => {
    if (loc.pathname !== '/explore' || !loc.search) return;
    const sp = new URLSearchParams(loc.search);
    if (sp.get('cat')) setCat(sp.get('cat'));
    if (sp.get('sort')) setSort(sp.get('sort'));
    if (sp.get('price')) setPrice(sp.get('price'));
    if (sp.get('soft')) setSoft([sp.get('soft')]);
    if (sp.has('q')) setTerm(sp.get('q'));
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
  const toSearch = () => { scroller.current.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => input.current?.focus({ preventScroll: true }), 300); };

  return (
    <Screen onRefresh={q.reload} className="explore" scrollRef={scroller} left={<TopLeft search={far} onSearch={toSearch} />} right={<TopRight />}>
      <h1 className="big-title">{cat === 'all' ? t('ex.all') : t(`cat.${cat}`)}<small>{list.length === 1 ? t('ex.result') : t('ex.results', { n: list.length })}</small></h1>
      <div className="ex-search" ref={line}><SearchBar value={term} onChange={setTerm} inputRef={input} /></div>
      <div className="ex-tools">
        <button type="button" className={`pill-btn ${nFilters ? 'on' : ''}`} onClick={() => { tap(); setSheet('filters'); }}><NiFilters size={17} />{t('ex.filters')}{nFilters > 0 && <i>{nFilters}</i>}</button>
        <button type="button" className="pill-btn sort" onClick={() => { tap(); setSheet('sort'); }}><ArrowUpDown size={15} />{t(`sort.${sort}`)}<ChevronDown size={15} /></button>
      </div>
      <div className="ex-cats"><CatTabs value={cat} onChange={(c) => { setCat(c); if (far) scroller.current.scrollTo({ top: line.current.offsetTop - 40 }); }} /></div>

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
          <button type="button" className="btn primary grow" onClick={() => setSheet(null)}>{t('ex.apply')} ({list.length})</button>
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
