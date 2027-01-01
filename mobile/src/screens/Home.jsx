/* The home of the website (src/pages/HomePage.jsx + HomePage.css, used as is), in the app. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowUpRight, Star } from 'lucide-react';
import { CATS } from '../../../src/components/market/cats';
import Cover from '../../../src/components/market/Cover';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { fetchCreators, fetchProducts, money, priceOf, swMark, text, thumbOf, useQuery, worksWith } from '../lib/data';
import { tap } from '../lib/native';
import { Avatar, CapyMark, Empty, Img, Screen, Tile, TileSkeletons } from '../components/ui';
import { CatTabs, Head, SearchBar } from '../components/Market';
import { TopLeft, TopRight } from '../components/TopBar';
import Cloth from '../components/Cloth';
import { useServices } from './V2';

const POPULAR = ['Glitch', 'LUT', 'SFX', 'Transition'];
const MARKED = ['After Effects', 'Premiere Pro', 'DaVinci Resolve', 'CapCut'];
const bySales = (a, b) => (b.sales_count || 0) - (a.sales_count || 0);
const byRating = (a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviews_count || 0) - (a.reviews_count || 0);

const Thumb = ({ p, eager }) => (thumbOf(p) ? <Img src={thumbOf(p)} eager={eager} /> : <Cover category={p.category} seed={String(p.id)} />);

/** The wall of real covers, tilted and drifting. */
function Wall({ products }) {
  const tiles = products.length ? products : CATS.map((c) => ({ id: c.id, category: c.id }));
  return (
    <div className="hm-wall" aria-hidden="true">
      {[0, 1, 2].map((c) => (
        <div key={c} className="hm-wall-c">{[0, 1, 2, 3, 4].map((k) => <span key={k}><Thumb p={tiles[(c * 5 + k) % tiles.length]} eager /></span>)}</div>
      ))}
    </div>
  );
}

function Ranking({ all }) {
  const nav = useNavigate();
  const { t, lang } = useT();
  const [tab, setTab] = useState('sales');
  const list = useMemo(() => (tab === 'free' ? all.filter((p) => priceOf(p) === 0) : [...all]).sort(tab === 'rating' ? byRating : bySales).slice(0, 5), [all, tab]);
  const [first, ...rest] = list;
  const cost = (p) => (priceOf(p) ? money(priceOf(p), lang) : t('p.free'));
  const line = (p) => `${t('hm.by', { name: p.creator_username || 'nothi' })} · ${t(`cat.${p.category}`)}`;
  return (
    <section className="hm-rank">
      <header className="hm-h">
        <div><h2>{t('hm.rank')}</h2></div>
        <div className="hm-seg" role="group" aria-label={t('hm.rank')}>
          {['sales', 'rating', 'free'].map((k) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => { tap(); setTab(k); }}>{t(`hm.top.${k}`)}</button>)}
        </div>
      </header>
      {first ? (
        <div className="hm-rank-g" key={tab}>
          <Link to={`/p/${first.id}`} className="hm-first" onClick={() => tap()}>
            <span className="hm-first-m"><Thumb p={first} /><i>1</i></span>
            <span className="hm-first-t">
              <b>{text(first.title, lang)}</b><small>{line(first)}</small>
              <span className="hm-first-f"><strong>{cost(first)}</strong><span className="btn primary">{t('fd.open')}</span></span>
            </span>
          </Link>
          <ol className="hm-list" start={2}>
            {rest.map((p, k) => (
              <li key={p.id}>
                <Link to={`/p/${p.id}`} onClick={() => tap()}>
                  <i>{k + 2}</i><span className="hm-list-m"><Thumb p={p} /></span>
                  <span className="hm-list-t"><b>{text(p.title, lang)}</b><small>{line(p)}</small></span><strong>{cost(p)}</strong>
                </Link>
              </li>
            ))}
            <li className="hm-list-all"><button type="button" className="hm-all" onClick={() => { tap(); nav(`/explore?${{ sales: 'sort=popular', rating: 'sort=rating', free: 'price=free' }[tab]}`); }}>{t('home.seeAll')}<ArrowUpRight size={15} strokeWidth={1.75} /></button></li>
          </ol>
        </div>
      ) : <p className="muted">{t('fd.none')}</p>}
    </section>
  );
}

export default function Home() {
  const nav = useNavigate();
  const { t, lang } = useT();
  const { setup } = useApp();
  const q = useQuery('products', fetchProducts);
  const cq = useQuery('creators', fetchCreators);
  const services = useServices();
  const [term, setTerm] = useState('');
  const [cat, setCat] = useState('all');
  const [far, setFar] = useState(false); // the big search is out of sight: the top bar gets a small one
  const input = useRef(null);
  const line = useRef(null);
  const hire = useRef(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setFar(!e.isIntersecting && e.boundingClientRect.height > 0), { rootMargin: '-70px 0px 0px' });
    io.observe(line.current);
    return () => io.disconnect();
  }, []);

  // my software first, everything else after
  const all = useMemo(() => [...(q.data || [])].sort((a, b) => worksWith(b, setup) - worksWith(a, setup) || (b.popular_score || 0) - (a.popular_score || 0)), [q.data, setup]);
  const fresh = useMemo(() => [...(q.data || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)), [q.data]);
  const trending = (cat === 'all' ? all : all.filter((p) => p.category === cat)).slice(0, 8);
  const makers = useMemo(() => (cq.data || []).map((c) => ({ ...c, packs: all.filter((p) => p.seller_id === c.id) })).filter((c) => c.packs.length).slice(0, 6), [cq.data, all]);
  const [lead, ...picks] = fresh;

  const refresh = () => Promise.all([q.reload(), cq.reload()]);
  const go = (path) => nav(path);
  const search = (s) => go(s ? `/explore?q=${encodeURIComponent(s)}` : '/explore?focus=1');

  return (
    <Screen onRefresh={refresh} className="home" left={<TopLeft search={far} onSearch={() => go('/explore?focus=1')} />} right={<TopRight />}>
      <div className="hm">
        <section className="hm-hero">
          <Cloth x={0.06} y={0.2} dim={0.3} force={1.35} />
          <div className="hm-hero-t">
            <h1>{t('hm.hero')}</h1>
            <p>{t('hm.heroSub')}</p>
            <div ref={line}><SearchBar value={term} onChange={setTerm} inputRef={input} onSubmit={() => search(term.trim())} /></div>
            <div className="hm-line">
              {POPULAR.map((s) => <button key={s} type="button" onClick={() => { tap(); search(s); }}>{s}</button>)}
              <span className="hm-sw">{MARKED.map((s) => <Link key={s} to={`/explore?soft=${encodeURIComponent(s)}`} title={s} aria-label={s} onClick={() => tap()}>{swMark(s)}</Link>)}</span>
            </div>
          </div>
          <Link to="/feed" className="hm-tour" onClick={() => tap()}>
            <Wall products={all} />
            <span className="hm-tour-k"><i />{t('hm.tour')}<ArrowUpRight size={15} strokeWidth={1.75} /></span>
          </Link>
        </section>

        <div className="hm-tabs"><CatTabs value={cat} onChange={setCat} /></div>

        {q.loading && !all.length ? <div className="hm-first-sec"><TileSkeletons n={6} /></div>
          : q.error && !all.length ? <Empty title={t('p.err')} sub={t('common.offline')} action={t('common.retry')} onAction={q.reload} />
            : (
              <>
                <section className="hm-sec hm-first-sec">
                  <Head title={cat === 'all' ? t('home.trending') : t('hm.trendIn', { name: t(`cat.${cat}`) })} onAll={() => go(`/explore?sort=popular&cat=${cat}`)} />
                  {trending.length ? <div className="grid" key={cat}>{trending.map((p) => <Tile key={p.id} p={p} />)}</div> : <p className="hm-none">{t('fd.none')}</p>}
                </section>

                {makers.length > 0 && (
                  <section className="hm-sec">
                    <Head title={t('hm.makers')} />
                    <div className="hm-crs">
                      {makers.map((c) => (
                        <Link key={c.id} to={`/u/${c.id}`} className="hm-cr" onClick={() => tap()}>
                          <span className="hm-cr-m"><Thumb p={c.packs[0]} /></span>
                          <span className="hm-cr-b"><span className="hm-av"><Avatar src={c.avatar_url} name={c.username} size={56} /></span><b>{c.username}</b><small>{[...new Set(c.packs.map((p) => t(`cat.${p.category}`)))].slice(0, 3).join(', ')}</small></span>
                          <span className="hm-cr-f">{t('hm.shop')}<ArrowUpRight size={14} strokeWidth={1.75} /></span>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                <section className="hm-sec">
                  <Head title={t('hm.cats')} onAll={() => go('/explore?cat=all')} />
                  <div className="hm-cats">
                    {CATS.map((c) => <Link key={c.id} to={`/explore?cat=${c.id}`} className="hm-cat" onClick={() => tap()}><Cover category={c.id} seed="home" /><b>{t(`cat.${c.id}`)}</b></Link>)}
                    {services.length > 0 && <button type="button" className="hm-cat" onClick={() => { tap(); hire.current.scrollIntoView({ behavior: 'smooth' }); }}><span className="hm-cat-capy"><CapyMark size={60} stroke={2.6} /></span><b>{t('hm.services')}</b></button>}
                  </div>
                </section>

                {lead && (
                  <section className="hm-sec">
                    <Head title={t('home.new')} onAll={() => go('/explore?sort=new')} />
                    <div className="hm-picks">
                      <Link to={`/p/${lead.id}`} className="hm-lead" onClick={() => tap()}>
                        <span className="hm-lead-m"><Thumb p={lead} /></span>
                        <span className="hm-lead-t">
                          <small>{t(`cat.${lead.category}`)} · {t('hm.by', { name: lead.creator_username || 'nothi' })}</small>
                          <h3>{text(lead.title, lang)}</h3>
                          <span className="hm-lead-d">{text(lead.description, lang)}</span>
                          <span className="hm-lead-f">
                            <b>{priceOf(lead) ? money(priceOf(lead), lang) : t('p.free')}</b>
                            {Number(lead.rating) > 0 && <span><Star size={13} strokeWidth={1.75} />{Number(lead.rating).toFixed(1)} ({lead.reviews_count || 0})</span>}
                            {(lead.software || []).filter((s) => s !== 'All').slice(0, 3).map((s) => <kbd key={s} title={s}>{swMark(s)}</kbd>)}
                          </span>
                        </span>
                      </Link>
                      <div className="grid">{picks.slice(0, 4).map((p) => <Tile key={p.id} p={p} />)}</div>
                    </div>
                  </section>
                )}

                <Ranking all={all} />

                {services.length > 0 && (
                  <section className="hm-sec" ref={hire}>
                    <Head title={t('h.hire')} />
                    <div className="svc-rail hscroll">
                      {services.map((v) => (
                        <button key={v.id} type="button" className="svc-chip" onClick={() => { tap(); go(`/s/${v.id}`); }}>
                          <b className="clamp2">{v.title}</b><small>{v.seller_username}{v.reviews_count ? ` ★ ${Number(v.rating).toFixed(1)}` : ''}</small><span>{t('h.from')} {money(v.from_price, lang)}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                <section className="hm-sell">
                  <Cloth x={0.93} y={0.2} dim={0.35} force={1.2} flip />
                  <div className="hm-sell-t"><h2>{t('hm.sell')}</h2><p>{t('hm.sellSub')}</p><button type="button" className="btn primary" onClick={() => { tap(); go('/seller'); }}>{t('hm.sellGo')}</button></div>
                </section>
              </>
            )}
      </div>
    </Screen>
  );
}
