import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { App as CapApp } from '@capacitor/app';
import { ChevronLeft, Share2, Star, Download, MessageCircle, BadgeCheck, ShoppingBag, Check, Package, HardDrive, FileType2, Loader2 } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { callFn, WEBSITE } from '../lib/supa';
import { checkout, waiveAndDownload } from '../lib/v2';
import { goBack } from '../lib/back';
import { ago, claimFree, fetchProduct, fetchProducts, fetchPurchases, fetchReviews, invalidate, isFollowing, mediaOf, onSale, previewOf, priceOf, setFollow, text, thumbOf, useQuery } from '../lib/data';
import { isNative, openUrl, share, tap } from '../lib/native';
import { Avatar, Empty, FavButton, Img, Price, Sheet, Tile } from '../components/ui';
import { CartButton, Waive } from '../components/Cart';
import { Try } from '../components/Preview';
import Cloth from '../components/Cloth';
import { CAT_ICONS } from './Home';

function Gallery({ p, media, title }) {
  const [i, setI] = useState(0);
  const onScroll = (e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth));
  if (!media.length) return <div className="gal"><Img src="" /></div>;
  return (
    <div className="gal shots">
      <Cloth src={thumbOf(p)} x={0.5} y={0.2} dim={1} force={1.25} />
      <div className="gal-track hscroll snap" onScroll={onScroll}>
        {media.map((m, k) => (
          <div className="gal-slide" key={k}>
            {m.type === 'video'
              ? <video src={m.src} poster={m.poster} muted playsInline loop autoPlay={k === 0} controls={false} preload="metadata" />
              : <Img src={m.src} alt={title} eager={k === 0} />}
          </div>
        ))}
      </div>
      {media.length > 1 && (
        <div className="gal-dots">{media.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
      )}
    </div>
  );
}

export default function Product() {
  const { id } = useParams();
  const nav = useNavigate();
  const { t, lang } = useT();
  const { user, say, inCart, toggleCart, cartOpen } = useApp();
  const me = user?.id;
  const pq = useQuery(`product:${id}`, () => fetchProduct(id));
  const rq = useQuery(`reviews:${id}`, () => fetchReviews(id));
  const all = useQuery('products', fetchProducts);
  const buys = useQuery(`purchases:${me}`, () => fetchPurchases(me), { enabled: !!me });
  const [busy, setBusy] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [waive, setWaive] = useState(true);
  const [pending, setPending] = useState(null); // purchase kept with withdrawal right
  const [more, setMore] = useState(false);
  const [solid, setSolid] = useState(false);
  const [follow, setFollowState] = useState(false);
  const scroller = useRef(null);

  const p = pq.data || (all.data || []).find((x) => x.id === id);
  const owned = !!(me && p && (p.seller_id === me || (buys.data || []).some((b) => b.product_id === id)));
  const mine = me && p?.seller_id === me;
  const price = priceOf(p);
  const media = useMemo(() => mediaOf(p), [p]);
  const others = useMemo(() => (all.data || []).filter((x) => x.seller_id === p?.seller_id && x.id !== id).slice(0, 8), [all.data, p, id]);

  useEffect(() => {
    if (me && p?.seller_id && !mine) isFollowing(me, p.seller_id).then(setFollowState).catch(() => {});
  }, [me, p?.seller_id, mine]);

  // coming back from the payment page → refresh what you own
  useEffect(() => {
    if (!me) return undefined;
    const refresh = () => { invalidate(`purchases:${me}`); buys.reload(); };
    if (isNative) {
      const h = CapApp.addListener('resume', refresh);
      return () => { h.then((x) => x.remove()); };
    }
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p && pq.loading) {
    return (
      <div className="screen product">
        <div className="gal sk" />
        <div className="p-body"><div className="sk sk-line" /><div className="sk sk-line short" /></div>
      </div>
    );
  }
  if (!p) {
    return (
      <div className="screen product">
        <header className="bar is-scrolled"><div className="bar-side"><button type="button" className="icon-btn" onClick={() => goBack(nav)}><ChevronLeft size={24} /></button></div></header>
        <Empty title={t('p.notFound')} action={t('common.back')} onAction={() => goBack(nav)} />
      </div>
    );
  }

  const title = text(p.title, lang);
  const desc = text(p.description, lang);
  const CatIcon = CAT_ICONS[p.category] || Package;

  const needLogin = () => { say(t('common.loginFirst')); nav('/auth'); };

  const act = async () => {
    if (!me) return needLogin();
    tap('Medium');
    setBusy(true);
    try {
      if (owned) {
        try {
          const { downloadUrl } = await callFn('generate-download-url', { productId: p.id });
          await openUrl(downloadUrl);
        } catch (err) {
          if (err.message !== 'withdrawal_pending') throw err;
          setPending((buys.data || []).find((b) => b.product_id === p.id) || null);
        }
      } else if (price === 0) {
        await claimFree(me, p);
        invalidate(`purchases:${me}`);
        await buys.reload();
        tap('Heavy');
        say(t('p.added'));
      } else {
        setPayOpen(true); // choose: download now, or keep the right to cancel
      }
    } catch (e) {
      if (e.message === 'auth') needLogin(); else say(e.message === 'demo' ? t('common.demo') : t('p.err'));
    } finally { setBusy(false); }
  };

  const toggleFollow = async () => {
    if (!me) return needLogin();
    tap();
    const next = !follow;
    setFollowState(next);
    try { await setFollow(me, p.seller_id, next); invalidate(`creator:${p.seller_id}`); } catch { setFollowState(!next); say(t('p.err')); }
  };

  const doShare = async () => {
    tap();
    const r = await share({ title, url: `${WEBSITE}/product/${p.id}` });
    if (r === 'copied') say(t('p.copied'));
  };

  const ctaLabel = owned ? t('p.download') : price === 0 ? t('p.get') : t('p.buy');
  const CtaIcon = busy ? Loader2 : owned ? Download : null;

  return (
    <div className="screen product">
      <header className={`bar float ${solid ? 'is-scrolled' : ''}`}>
        <div className="bar-side"><button type="button" className="icon-btn glass" aria-label={t('common.back')} onClick={() => { tap(); goBack(nav); }}><ChevronLeft size={24} /></button></div>
        <div className={`bar-title ${solid ? 'show' : ''}`}>{title}</div>
        <div className="bar-side right">
          <button type="button" className="icon-btn glass" aria-label="share" onClick={doShare}><Share2 size={19} /></button>
          <FavButton p={p} className="icon-btn glass" />
          <CartButton />
        </div>
      </header>

      <div className="scroll" ref={scroller} onScroll={(e) => setSolid(e.currentTarget.scrollTop > e.currentTarget.clientWidth * 0.85)}>
        {previewOf(p).kind === 'cover' ? <Gallery p={p} media={media} title={title} /> : <div className="gal try"><Try p={p} active={!solid && !payOpen && !cartOpen} auto={false} /></div>}

        <div className="p-body">
          <div className="p-tags">
            <span className="tag"><CatIcon size={14} />{t(`cat.${p.category}`)}</span>
            {onSale(p) && <span className="tag sale">{t('p.sale')} −{Math.round((1 - priceOf(p) / p.price) * 100)}%</span>}
            {owned && <span className="tag ok"><Check size={14} />{mine ? t('p.own') : t('p.owned')}</span>}
          </div>
          <h1 className="p-title">{title}</h1>

          <div className="p-stats">
            {Number(p.rating) > 0 && <span><Star size={15} fill="currentColor" className="star" /><b>{Number(p.rating).toFixed(1)}</b> ({p.reviews_count || 0})</span>}
            {p.sales_count > 0 && <span><b>{p.sales_count}</b> {t('p.sales')}</span>}
            <span>{ago(p.created_at, lang)}</span>
          </div>

          {p.seller_id && (
            <div className="p-creator">
              <button type="button" className="p-creator-main" onClick={() => { tap(); nav(`/u/${p.seller_id}`); }}>
                <Avatar src={p.creator_avatar} name={p.creator_username} size={44} />
                <span><b>{p.creator_username}{p.creator_is_pro && <BadgeCheck size={14} />}</b><small>{p.creator_level ? t('me.level', { n: p.creator_level }) : t('home.creators')}</small></span>
              </button>
              {!mine && (
                <button type="button" className="icon-btn soft" aria-label={t('p.message')}
                  onClick={() => { tap(); if (!me) return needLogin(); nav(`/chat/${p.seller_id}/${p.id}`); }}><MessageCircle size={19} /></button>
              )}
              {!mine && <button type="button" className={`btn sm ${follow ? 'ghost' : 'soft'}`} onClick={toggleFollow}>{follow ? t('p.following') : t('p.follow')}</button>}
            </div>
          )}

          {desc && (
            <section className="p-sec">
              <h2>{t('p.about')}</h2>
              <p className={`p-desc ${more ? '' : 'clamp4'}`}>{desc}</p>
              {desc.length > 220 && <button type="button" className="link" onClick={() => setMore(!more)}>{more ? t('p.readLess') : t('p.readMore')}</button>}
            </section>
          )}

          <section className="p-sec">
            <h2>{t('p.details')}</h2>
            <div className="facts">
              {p.software?.length > 0 && <div className="fact wide"><small>{t('p.software')}</small><div className="soft-list">{p.software.map((s) => <span key={s}>{s}</span>)}</div></div>}
              {p.file_size && <div className="fact"><HardDrive size={17} /><small>{t('p.size')}</small><b>{p.file_size}</b></div>}
              {p.format && <div className="fact"><FileType2 size={17} /><small>{t('p.format')}</small><b>{p.format}</b></div>}
            </div>
          </section>

          <section className="p-sec">
            <h2>{t('p.reviews')} {rq.data?.length ? <span className="muted">{rq.data.length}</span> : null}</h2>
            {rq.data?.length ? (
              <div className="reviews hscroll">
                {rq.data.map((r) => (
                  <div key={r.id} className="review">
                    <div className="review-top"><Avatar src={r.buyer?.avatar_url} name={r.buyer?.username} size={28} /><b>{r.buyer?.username || '—'}</b>
                      <span className="stars">{Array.from({ length: 5 }, (_, k) => <Star key={k} size={12} fill={k < r.rating ? 'currentColor' : 'none'} />)}</span></div>
                    {r.comment && <p className="clamp4">{r.comment}</p>}
                    <small className="muted">{ago(r.created_at, lang)}</small>
                  </div>
                ))}
              </div>
            ) : <p className="muted">{t('p.noReviews')}</p>}
          </section>

          {others.length > 0 && (
            <section className="p-sec">
              <h2>{t('p.more')}</h2>
              <div className="shelf hscroll flush">{others.map((o) => <div key={o.id} className="shelf-item"><Tile p={o} /></div>)}</div>
            </section>
          )}
          <div style={{ height: 120 }} />
        </div>
      </div>

      <Sheet open={payOpen} onClose={() => setPayOpen(false)} title={t('w.title')}
        footer={<button type="button" className="btn primary block" disabled={busy} onClick={async () => {
          setBusy(true);
          try { say(t('p.paying')); const { url } = await checkout([p.id], waive); setPayOpen(false); await openUrl(url); setTimeout(() => say(t('p.payBack')), 1500); }
          catch (e) { say(e.message === 'demo' ? t('common.demo') : t('p.err')); } finally { setBusy(false); }
        }}>{t('w.pay')} <Price p={p} /></button>}>
        <Waive value={waive} onChange={setWaive} />
      </Sheet>
      <Sheet open={!!pending} onClose={() => setPending(null)} title={t('p.download')}
        footer={<button type="button" className="btn primary block" onClick={async () => {
          try { const { downloadUrl } = await waiveAndDownload(pending.id, p.id); setPending(null); await openUrl(downloadUrl); } catch { say(t('p.err')); }
        }}>{t('w.now')}</button>}>
        <p className="muted">{t('w.pending')}</p>
      </Sheet>

      <div className="buybar">
        <div className="buybar-price">
          {owned
            ? <><small>{t('p.owned')}</small><b className="owned-l"><Check size={16} /> {t('lib.bought')}</b></>
            : <><small>{onSale(p) ? `−${Math.round((1 - price / p.price) * 100)}%` : t(`cat.${p.category}`)}</small><Price p={p} big /></>}
        </div>
        {!owned && price > 0 && (
          <button type="button" className={`icon-btn soft lg ${inCart(p.id) ? 'on' : ''}`} aria-pressed={inCart(p.id)} aria-label={inCart(p.id) ? t('cart.remove') : t('cart.add')}
            onClick={() => { tap('Medium'); say(toggleCart(p) ? t('cart.added') : t('cart.removed')); }}>
            {inCart(p.id) ? <Check size={21} /> : <ShoppingBag size={20} />}
          </button>
        )}
        <button type="button" className="btn primary cta" disabled={busy} onClick={act}>
          {CtaIcon && <CtaIcon size={18} className={busy ? 'spin' : ''} />}{ctaLabel}
        </button>
      </div>
    </div>
  );
}
