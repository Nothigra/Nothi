import { Smartphone, Briefcase } from 'lucide-react';
import { useServices } from './V2';
import { openUrl } from '../lib/native';
import { WEBSITE } from '../lib/supa';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { Search, Sparkles, Wand2, Shuffle, Palette, AudioLines, Layers, LayoutTemplate, Film, Code2, Package, BadgeCheck } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { fetchCreators, fetchProducts, priceOf, text, thumbOf, useQuery } from '../lib/data';
import { tap } from '../lib/native';
import { Avatar, CapyMark, Empty, FavButton, Img, Price, Screen, SectionHead, Tile, TileSkeletons } from '../components/ui';

export const CAT_ICONS = {
  packs: Package, effects: Wand2, transitions: Shuffle, luts: Palette, sfx: AudioLines,
  overlays: Layers, templates: LayoutTemplate, projects: Film, scripts: Code2,
};

function Featured({ items }) {
  const nav = useNavigate();
  const { lang } = useT();
  return (
    <div className="feat hscroll snap">
      {items.map((p, i) => (
        <article key={p.id} className="feat-card" onClick={() => { tap(); nav(`/p/${p.id}`); }}>
          <Img src={thumbOf(p)} eager={i < 2} />
          <div className="feat-shade" />
          <FavButton p={p} />
          <div className="feat-info">
            <span className="feat-kicker">{p.category}</span>
            <h3 className="clamp2">{text(p.title, lang)}</h3>
            <div className="feat-foot">
              <span className="feat-by"><Avatar src={p.creator_avatar} name={p.creator_username} size={22} />@{p.creator_username || 'nothi'}</span>
              <Price p={p} />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function Shelf({ items }) {
  return (
    <div className="shelf hscroll">
      {items.map((p) => <div key={p.id} className="shelf-item"><Tile p={p} /></div>)}
    </div>
  );
}

export default function Home() {
  const nav = useNavigate();
  const { t } = useT();
  const { profile, user } = useApp();
  const q = useQuery('products', fetchProducts);
  const cq = useQuery('creators', fetchCreators);
  const all = useMemo(() => q.data || [], [q.data]);

  const featured = useMemo(() => [...all].sort((a, b) => (b.is_boosted - a.is_boosted) || ((b.popular_score || 0) - (a.popular_score || 0))).slice(0, 6), [all]);
  const trending = useMemo(() => [...all].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0) || (b.rating || 0) - (a.rating || 0)).slice(0, 10), [all]);
  const free = useMemo(() => all.filter((p) => priceOf(p) === 0).slice(0, 10), [all]);
  const MOBILE_APPS = ['CapCut', 'Alight Motion', 'VN', 'Blurrr', 'iMovie', 'InShot', 'KineMaster'];
  const phone = useMemo(() => all.filter((p) => (p.software || []).some((s) => MOBILE_APPS.includes(s))).slice(0, 10), [all]); // eslint-disable-line react-hooks/exhaustive-deps
  const services = useServices();
  const cats = useMemo(() => {
    const present = new Set(all.map((p) => p.category));
    return Object.keys(CAT_ICONS).sort((a, b) => present.has(b) - present.has(a));
  }, [all]);

  const name = profile?.username || user?.email?.split('@')[0];
  const refresh = () => Promise.all([q.reload(), cq.reload()]);

  return (
    <Screen title={t('tab.home')} onRefresh={refresh} className="home"
      right={<button type="button" className="icon-btn me-btn" onClick={() => nav('/me')} aria-label={t('tab.me')}><Avatar src={profile?.avatar_url} name={name || 'N'} size={32} /></button>}>
      <div className="hero-greet">
        <span className="brand-row"><CapyMark size={22} stroke={3.2} /> nothi</span>
        <span className="eyebrow">{t('home.eyebrow')}</span>
        <h1>{name ? <>{t('home.hi')} <em>{name}</em></> : <>{t('home.hiGuest')} <em>Nothi</em></>}</h1>
      </div>

      <button type="button" className="search-pill" onClick={() => { tap(); nav('/explore?focus=1'); }}>
        <Search size={19} /> <span>{t('home.search')}</span>
      </button>

      <div className="cat-grid hscroll">
        {cats.map((c) => {
          const Icon = CAT_ICONS[c];
          return (
            <button key={c} type="button" className="cat" onClick={() => { tap(); nav(`/explore?cat=${c}`); }}>
              <span className="cat-ic"><Icon size={22} strokeWidth={1.9} /></span>
              <span>{t(`cat.${c}`)}</span>
            </button>
          );
        })}
      </div>

      {q.loading && !all.length ? (
        <><div className="sk feat-sk" /><TileSkeletons n={4} /></>
      ) : q.error && !all.length ? (
        <Empty title={t('p.err')} sub={t('common.offline')} action={t('common.retry')} onAction={q.reload} />
      ) : (
        <>
          <SectionHead title={<><Sparkles size={17} /> {t('home.featured')}</>} />
          <Featured items={featured} />

          {trending.length > 2 && <><SectionHead title={t('home.trending')} action={t('home.seeAll')} onAction={() => nav('/explore?sort=popular')} /><Shelf items={trending} /></>}

          {phone.length > 0 && <><SectionHead title={<><Smartphone size={17} /> {t('h.phone')}</>} action={t('home.seeAll')} onAction={() => nav('/explore?software=CapCut')} /><Shelf items={phone} /></>}

          {services.length > 0 && (
            <>
              <SectionHead title={<><Briefcase size={17} /> {t('h.hire')}</>} />
              <div className="svc-rail hscroll">
                {services.map((v) => (
                  <button key={v.id} type="button" className="svc-chip" onClick={() => { tap(); openUrl(`${WEBSITE}/services/${v.id}`); }}>
                    <b className="clamp2">{v.title}</b>
                    <small>@{v.seller_username}{v.reviews_count ? ` · ★ ${Number(v.rating).toFixed(1)}` : ''}</small>
                    <span>{t('h.from')} {Number(v.from_price)} €</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {free.length > 0 && <><SectionHead title={t('home.free')} action={t('home.seeAll')} onAction={() => nav('/explore?price=free')} /><Shelf items={free} /></>}

          {cq.data?.length > 0 && (
            <>
              <SectionHead title={t('home.creators')} />
              <div className="creators hscroll">
                {cq.data.map((c) => (
                  <button key={c.id} type="button" className="creator" onClick={() => { tap(); nav(`/u/${c.id}`); }}>
                    <span className="creator-ring"><Avatar src={c.avatar_url} name={c.username} size={62} /></span>
                    <span className="clamp1">{c.username}{c.is_pro && <BadgeCheck size={12} />}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          <SectionHead title={t('home.new')} action={t('home.seeAll')} onAction={() => nav('/explore?sort=new')} />
          <div className="grid">{all.slice(0, 12).map((p) => <Tile key={p.id} p={p} />)}</div>
        </>
      )}
    </Screen>
  );
}
