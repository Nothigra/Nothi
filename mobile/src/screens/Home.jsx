import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Search, Sparkles, Wand2, Shuffle, Palette, AudioLines, Layers, LayoutTemplate, Film, Code2, Package, BadgeCheck, MessageCircle, ArrowRight, Puzzle, Blocks } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { fetchCreators, fetchMessages, fetchProducts, priceOf, thumbOf, toConversations, useQuery, worksWith } from '../lib/data';
import { tap } from '../lib/native';
import { Avatar, CapyMark, Chips, Empty, Img, Row, Price, Screen, SectionHead, Tile, TileSkeletons } from '../components/ui';
import { CartButton } from '../components/Cart';
import Cloth from '../components/Cloth';
import { useServices } from './V2';

export const CAT_ICONS = {
  packs: Package, effects: Wand2, transitions: Shuffle, luts: Palette, sfx: AudioLines,
  overlays: Layers, templates: LayoutTemplate, projects: Film, scripts: Code2, plugins: Puzzle, extensions: Blocks,
};
const by = {
  sales: (a, b) => (b.sales_count || 0) - (a.sales_count || 0),
  rating: (a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviews_count || 0) - (a.reviews_count || 0),
};

const Shelf = ({ items }) => <div className="shelf hscroll">{items.map((p) => <div key={p.id} className="shelf-item"><Tile p={p} /></div>)}</div>;

export function MessagesButton() {
  const nav = useNavigate();
  const { t } = useT();
  const { user } = useApp();
  const me = user?.id;
  const q = useQuery(`msgs:${me}`, () => fetchMessages(me), { enabled: !!me });
  const unread = q.data && me ? toConversations(q.data, me).reduce((n, c) => n + c.unread, 0) : 0;
  return (
    <button type="button" className="icon-btn cart-btn" aria-label={`${t('tab.inbox')} (${unread})`} onClick={() => { tap(); nav('/inbox'); }}>
      <MessageCircle size={21} />{unread > 0 && <i className="badge">{unread > 9 ? '9+' : unread}</i>}
    </button>
  );
}

export default function Home() {
  const nav = useNavigate();
  const { t } = useT();
  const { setup } = useApp();
  const q = useQuery('products', fetchProducts);
  const cq = useQuery('creators', fetchCreators);
  const services = useServices();
  const [cat, setCat] = useState('all');
  const [top, setTop] = useState('sales');
  // my software first, everything else after
  const all = useMemo(() => [...(q.data || [])].sort((a, b) => worksWith(b, setup) - worksWith(a, setup)), [q.data, setup]);

  const cats = useMemo(() => [{ id: 'all', label: t('cat.all') }, ...Object.keys(CAT_ICONS).filter((c) => all.some((p) => p.category === c)).map((c) => {
    const Icon = CAT_ICONS[c];
    return { id: c, label: t(`cat.${c}`), icon: <Icon size={16} strokeWidth={1.9} /> };
  })], [all, t]);
  const trending = useMemo(() => all.filter((p) => cat === 'all' || p.category === cat).sort((a, b) => (b.popular_score || 0) - (a.popular_score || 0)).slice(0, 10), [all, cat]);
  const ranked = useMemo(() => (top === 'free' ? all.filter((p) => priceOf(p) === 0) : all).slice().sort(by[top] || by.sales).slice(0, 5), [all, top]);
  const fresh = useMemo(() => [...(q.data || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 6), [q.data]);
  const makers = useMemo(() => (cq.data || []).map((c) => ({ ...c, packs: (q.data || []).filter((p) => p.seller_id === c.id) })).filter((c) => c.packs.length), [cq.data, q.data]);

  const refresh = () => Promise.all([q.reload(), cq.reload()]);
  const go = (path) => () => { tap(); nav(path); };

  return (
    <Screen title="Nothi" onRefresh={refresh} className="home"
      left={<span className="brand"><CapyMark size={27} stroke={3.1} /><b>Nothi</b></span>}
      right={<><MessagesButton /><CartButton /></>}>
      <section className="hero">
        <Cloth x={0.62} y={0.4} dim={0.9} force={1.15} />
        <h1>{t('hm.hero')}</h1>
        <p>{t('hm.heroSub')}</p>
        <button type="button" className="ring" onClick={go('/explore?focus=1')}>
          <span><Search size={19} />{t('home.search')}</span>
        </button>
      </section>

      {q.loading && !all.length ? <TileSkeletons n={6} />
        : q.error && !all.length ? <Empty title={t('p.err')} sub={t('common.offline')} action={t('common.retry')} onAction={q.reload} />
          : (
            <>
              <Chips items={cats} value={cat} onChange={setCat} />
              <SectionHead title={t('home.trending')} sub={t('hm.trendSub')} action={t('home.seeAll')} onAction={go(`/explore?sort=popular&cat=${cat}`)} />
              <Shelf items={trending} key={cat} />

              <button type="button" className="tease" onClick={go('/feed')}>
                <span className="fan">{all.slice(0, 3).map((p) => <Img key={p.id} src={thumbOf(p)} eager />)}</span>
                <span className="tease-t"><b>{t('hm.feed')}</b><small>{t('hm.feedSub')}</small></span>
                <span className="tease-go"><ArrowRight size={19} /></span>
              </button>

              {makers.length > 0 && (
                <>
                  <SectionHead title={t('home.creators')} sub={t('hm.makersSub')} />
                  <div className="makers hscroll">
                    {makers.map((c) => (
                      <button key={c.id} type="button" className="maker" onClick={go(`/u/${c.id}`)}>
                        <span className={`maker-w n${Math.min(3, c.packs.length)}`}>{c.packs.slice(0, 3).map((p) => <Img key={p.id} src={thumbOf(p)} />)}</span>
                        <span className="maker-b">
                          <Avatar src={c.avatar_url} name={c.username} size={40} />
                          <span className="grow"><b>{c.username}{c.is_pro && <BadgeCheck size={14} />}</b><small>{t(c.packs.length === 1 ? 'hm.pack1' : 'hm.packs', { n: c.packs.length })}</small></span>
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <SectionHead title={t('hm.top')} sub={t('hm.topSub')} />
              <div className="seg big">
                {['sales', 'rating', 'free'].map((k) => <button key={k} type="button" className={top === k ? 'on' : ''} aria-pressed={top === k} onClick={() => { tap(); setTop(k); }}>{t(`hm.top.${k}`)}</button>)}
              </div>
              <div className="ranks">
                {ranked.map((p, i) => <div key={p.id} className="rank"><i>{i + 1}</i><Row p={p} right={<Price p={p} />} /></div>)}
                {!ranked.length && <p className="muted small-c">{t('fd.none')}</p>}
              </div>

              <SectionHead title={t('home.new')} sub={t('hm.newSub')} action={t('home.seeAll')} onAction={go('/explore?sort=new')} />
              <div className="grid">{fresh.map((p) => <Tile key={p.id} p={p} />)}</div>

              {services.length > 0 && (
                <>
                  <SectionHead title={t('h.hire')} sub={t('hm.hireSub')} />
                  <div className="svc-rail hscroll">
                    {services.map((v) => (
                      <button key={v.id} type="button" className="svc-chip" onClick={go(`/s/${v.id}`)}>
                        <b className="clamp2">{v.title}</b>
                        <small>{v.seller_username}{v.reviews_count ? ` ★ ${Number(v.rating).toFixed(1)}` : ''}</small>
                        <span>{t('h.from')} {Number(v.from_price)} €</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <section className="sell">
                <Cloth x={0.8} y={0.5} dim={0.9} flip />
                <Sparkles size={22} />
                <h2>{t('hm.sell')}</h2>
                <p>{t('hm.sellSub')}</p>
                <button type="button" className="btn primary" onClick={go('/seller')}>{t('hm.sellGo')}</button>
              </section>
            </>
          )}
    </Screen>
  );
}
