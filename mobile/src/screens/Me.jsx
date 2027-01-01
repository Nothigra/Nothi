import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Moon, Sun, SunMoon, MonitorPlay, Languages, Store, LifeBuoy, FileText, Shield, LogOut, ChevronRight, Heart, Library as LibIcon, MessageCircle, Pencil } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { DEMO, supabase, WEBSITE } from '../lib/supa';
import { fetchMessages, fetchPurchases, toConversations, useQuery } from '../lib/data';
import { openUrl, tap } from '../lib/native';
import { ArrowRight, TrendingUp, Briefcase, Lightbulb, Bell } from 'lucide-react';
import { Avatar, CapyMark, Screen } from '../components/ui';
import { TopLeft, TopRight } from '../components/TopBar';
import Cloth from '../components/Cloth';
import { SetupSheet } from './Feed';

function Item({ icon: Icon, label, sub, onClick, danger, right }) {
  return (
    <button type="button" className={`item ${danger ? 'danger' : ''}`} onClick={() => { tap(); onClick?.(); }}>
      <span className="item-ic"><Icon size={19} /></span>
      <span className="item-l"><b>{label}</b>{sub && <small>{sub}</small>}</span>
      {right ?? <ChevronRight size={18} className="muted" />}
    </button>
  );
}

export default function Me() {
  const nav = useNavigate();
  const { t, lang, setLang } = useT();
  const { user, profile, loadProfile, signOut, themePref, chooseTheme, setup, favs, say } = useApp();
  const me = user?.id;
  const buys = useQuery(`purchases:${me}`, () => fetchPurchases(me), { enabled: !!me });
  const msgs = useQuery(`msgs:${me}`, () => fetchMessages(me), { enabled: !!me });
  const unread = msgs.data && me ? toConversations(msgs.data, me).reduce((n, c) => n + c.unread, 0) : 0;
  const [name, setName] = useState('');
  const [edit, setEdit] = useState(false);
  const [pick, setPick] = useState(false);

  const saveName = async () => {
    const v = name.trim().toLowerCase().replace(/[^a-z0-9_.]/g, '');
    if (v.length < 3) return;
    const { error } = await supabase.from('profiles').update({ username: v }).eq('id', me);
    if (error) { say(error.code === '23505' ? t('me.taken') : t('p.err')); return; }
    tap('Heavy'); setEdit(false); loadProfile();
  };

  return (
    <Screen title={t('me.title')} left={<TopLeft />} right={<TopRight />}>
      {me ? (
        <div className="me-card">
          <Cloth x={0.85} y={0.3} dim={0.8} />
          <Avatar src={profile?.avatar_url} name={profile?.username || user.email} size={68} />
          <div className="grow">
            {profile?.username && !edit ? (
              <h2>{profile.username} <button type="button" className="icon-btn xs" aria-label={t('me.username')} onClick={() => { setName(profile.username); setEdit(true); }}><Pencil size={14} /></button></h2>
            ) : (
              <form className="name-form" onSubmit={(e) => { e.preventDefault(); saveName(); }}>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('me.username')} autoCapitalize="none" maxLength={24} />
                <button type="submit" className="btn primary sm">{t('me.save')}</button>
              </form>
            )}
            <small className="muted clamp1">{user.email}</small>
            {profile?.level ? <span className="cr-level">{t('me.level', { n: profile.level })}</span> : null}
          </div>
        </div>
      ) : (
        <div className="me-card guest">
          <span className="guest-mark"><CapyMark size={40} stroke={2.8} /></span>
          <div className="grow"><h2>{t('me.guest')}</h2><small className="muted">{t('me.guestSub')}</small></div>
          <button type="button" className="btn primary" onClick={() => nav('/auth')}>{t('auth.login')}<ArrowRight size={17} /></button>
        </div>
      )}

      {me && (
        <div className="me-stats">
          <button type="button" onClick={() => nav('/library')}><LibIcon size={18} /><b>{buys.data?.length ?? '–'}</b><small>{t('lib.bought')}</small></button>
          <button type="button" onClick={() => nav('/library?tab=saved')}><Heart size={18} /><b>{favs.length}</b><small>{t('lib.saved')}</small></button>
          <button type="button" onClick={() => nav('/inbox')}><MessageCircle size={18} /><b>{unread}</b><small>{t('in.unread')}</small></button>
        </div>
      )}

      {me && (<>
        <h4 className="group-h">{t('v2.mySpace')}</h4>
        <div className="group">
          <Item icon={TrendingUp} label={t('v2.seller')} sub={t('v2.sellerSub')} onClick={() => nav('/seller')} />
          <Item icon={Briefcase} label={t('v2.orders')} sub={t('v2.ordersSub')} onClick={() => nav('/orders')} />
          <Item icon={Lightbulb} label={t('v2.ideas')} sub={t('v2.ideasSub')} onClick={() => nav('/ideas')} />
          <Item icon={Bell} label={t('v2.notifs')} sub={t('v2.notifsSub')} onClick={() => nav('/notifs')} />
        </div>
      </>)}

      <h4 className="group-h">{t('fd.setup')}</h4>
      <div className="group">
        <Item icon={MonitorPlay} label={setup.length ? setup.join(', ') : t('me.anySoft')} sub={t('me.setupSub')} onClick={() => setPick(true)} />
      </div>
      <SetupSheet open={pick} onClose={() => setPick(false)} />

      <h4 className="group-h">{t('me.appearance')}</h4>
      <div className="group pad">
        <div className="seg themes">
          {[['dark', Moon, t('me.dark')], ['light', Sun, t('me.light')], ['system', SunMoon, t('me.system')]].map(([id, Ic, l]) => (
            <button key={id} type="button" className={themePref === id ? 'on' : ''} onClick={() => { tap(); chooseTheme(id); }}><Ic size={16} />{l}</button>
          ))}
        </div>
        <div className="seg-row"><Languages size={18} /><span className="grow">{t('me.language')}</span>
          <div className="seg mini">
            {[['fr', 'FR'], ['en', 'EN']].map(([id, l]) => <button key={id} type="button" className={lang === id ? 'on' : ''} onClick={() => { tap(); setLang(id); }}>{l}</button>)}
          </div>
        </div>
      </div>

      <h4 className="group-h">{t('me.account')}</h4>
      <div className="group">
        <Item icon={Store} label={t('me.sell')} sub={t('me.sellSub')} onClick={() => nav('/seller')} />
        <Item icon={LifeBuoy} label={t('me.help')} onClick={() => openUrl(`${WEBSITE}/contact`)} />
        <Item icon={FileText} label={t('me.terms')} onClick={() => openUrl(`${WEBSITE}/terms`)} />
        <Item icon={Shield} label={t('me.privacy')} onClick={() => openUrl(`${WEBSITE}/privacy`)} />
        {me && <Item icon={LogOut} label={t('me.logout')} danger right={<span />} onClick={signOut} />}
      </div>

      <p className="app-foot"><CapyMark size={18} stroke={3} /> Nothi 2.0{DEMO && `, ${t('common.demoTag').toLowerCase()}`}</p>
    </Screen>
  );
}
