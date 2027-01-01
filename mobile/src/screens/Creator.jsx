import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { BadgeCheck, MessageCircle, Share2 } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import Cloth from '../components/Cloth';
import { WEBSITE } from '../lib/supa';
import { fetchCreator, isFollowing, setFollow, useQuery, thumbOf } from '../lib/data';
import { share, tap } from '../lib/native';
import { Avatar, Empty, Screen, Tile, TileSkeletons } from '../components/ui';

export default function Creator() {
  const { id } = useParams();
  const nav = useNavigate();
  const { t } = useT();
  const { user, say } = useApp();
  const me = user?.id;
  const q = useQuery(`creator:${id}`, () => fetchCreator(id));
  const [follow, setF] = useState(false);
  const [delta, setDelta] = useState(0);
  const c = q.data?.profile;
  const products = q.data?.products || [];
  const sales = products.reduce((n, p) => n + (p.sales_count || 0), 0);

  useEffect(() => { if (me && id !== me) isFollowing(me, id).then(setF).catch(() => {}); }, [me, id]);

  const toggle = async () => {
    if (!me) { say(t('common.loginFirst')); nav('/auth'); return; }
    tap('Medium');
    const next = !follow;
    setF(next); setDelta((d) => d + (next ? 1 : -1));
    try { await setFollow(me, id, next); } catch { setF(!next); setDelta((d) => d - (next ? 1 : -1)); say(t('p.err')); }
  };

  return (
    <Screen back title={c?.username || ''} onRefresh={q.reload} className="creator-screen"
      right={c && <button type="button" className="icon-btn" aria-label="share" onClick={() => share({ title: c.username, url: `${WEBSITE}/creator/${c.username}` }).then((r) => r === 'copied' && say(t('p.copied')))}><Share2 size={19} /></button>}>
      <div className="cr-head">
        <div className="cr-cloth" aria-hidden="true">{products[0] && <Cloth src={thumbOf(products[0])} x={0.07} y={0.3} dim={0.55} force={1.15} />}</div>
        {c ? (
          <>
            <span className="cr-avatar"><Avatar src={c.avatar_url} name={c.username} size={132} /></span>
            <h1 className="cr-name">{c.username}{c.is_pro && <BadgeCheck size={20} />}</h1>
            {c.level ? <span className="cr-level">{t('me.level', { n: c.level })}</span> : null}
            {c.bio && <p className="cr-bio">{c.bio}</p>}
            <div className="cr-stats">
              <div><b>{products.length}</b><small>{t('c.packs')}</small></div>
              <div><b>{(q.data?.followers || 0) + delta}</b><small>{t('c.followers')}</small></div>
              <div><b>{sales}</b><small>{t('c.sales')}</small></div>
            </div>
            {me !== id && (
              <div className="cr-actions">
                <button type="button" className={`btn ${follow ? 'ghost' : 'primary'} grow`} onClick={toggle}>{follow ? t('p.following') : t('p.follow')}</button>
                <button type="button" className="btn soft" onClick={() => { tap(); if (!me) { nav('/auth'); return; } nav(`/chat/${id}/general`); }}><MessageCircle size={18} />{t('p.message')}</button>
              </div>
            )}
            {c.software?.length > 0 && <div className="soft-list center">{c.software.slice(0, 6).map((s) => <span key={s}>{s}</span>)}</div>}
          </>
        ) : q.loading ? <><span className="cr-avatar sk round" /><div className="sk sk-line short center" /></> : <Empty title={t('p.notFound')} />}
      </div>

      {q.loading && !q.data ? <TileSkeletons n={4} />
        : products.length ? <><h2 className="cr-h">{t('ex.all')}</h2><div className="grid">{products.map((p) => <Tile key={p.id} p={p} />)}</div></>
          : c && <Empty title={t('c.none')} />}
    </Screen>
  );
}
