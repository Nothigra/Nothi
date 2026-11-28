import { useEffect, useMemo, useRef, useState } from 'react';
import { Routes, Route, useLocation, useNavigate, matchPath } from 'react-router';
import { App as CapApp } from '@capacitor/app';
import { House, Compass, Library as LibIcon, MessageCircle, UserRound } from 'lucide-react';
import { useApp } from './lib/app';
import { useT } from './lib/i18n';
import { getPref } from './lib/prefs';
import { isNative, tap } from './lib/native';
import { supabase } from './lib/supa';
import { fetchMessages, prime, toConversations, useQuery } from './lib/data';
import { EagerImages, Toast } from './components/ui';
import Home from './screens/Home';
import Explore from './screens/Explore';
import Library from './screens/Library';
import Inbox from './screens/Inbox';
import Me from './screens/Me';
import Product from './screens/Product';
import Creator from './screens/Creator';
import Chat from './screens/Chat';
import Auth from './screens/Auth';
import Onboarding from './screens/Onboarding';
import { NotifAsk, NotifSettings, Seller, Ideas, useNeedsNotifAsk } from './screens/V2';
import { MyAssets, AssetEdit, MyServices, ServiceEdit, Promo, Payouts, ShopEdit, OrdersList, Order, ServiceView } from './screens/Sell';

const TABS = [
  { path: '/', icon: House, label: 'tab.home', el: <Home /> },
  { path: '/explore', icon: Compass, label: 'tab.explore', el: <Explore /> },
  { path: '/library', icon: LibIcon, label: 'tab.library', el: <Library /> },
  { path: '/inbox', icon: MessageCircle, label: 'tab.inbox', el: <Inbox /> },
  { path: '/me', icon: UserRound, label: 'tab.me', el: <Me /> },
];
const isTab = (p) => TABS.some((t) => t.path === p);

/** The website's smoke, behind the whole app. Goes still by itself on a slow phone. */
function IceSmoke() {
  const { fx } = useApp();
  const ref = useRef(null);
  const [slow, setSlow] = useState(false);
  const still = !fx || slow;
  useEffect(() => {
    let scene = null; let obs = null; let cancelled = false;
    import('./lib/iceScene').then(({ startIce }) => {
      if (cancelled || !ref.current) return;
      try { scene = startIce({ smoke: ref.current, still, auto: !still, onSlow: () => setSlow(true) }); } catch { return; }
      obs = new MutationObserver(() => scene.setTheme());
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    });
    return () => { cancelled = true; if (obs) obs.disconnect(); if (scene) scene.stop(); };
  }, [still]);
  return <canvas key={still ? 'still' : 'live'} ref={ref} className="ice-smoke" aria-hidden="true" />;
}

/** Unread messages + live updates while the app is open. */
function useInbox() {
  const { user } = useApp();
  const me = user?.id;
  const q = useQuery(`msgs:${me}`, () => fetchMessages(me), { enabled: !!me });
  useEffect(() => {
    if (!me) return undefined;
    const ch = supabase.channel(`app-msgs-${me}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `receiver_id=eq.${me}` },
        () => fetchMessages(me).then((d) => prime(`msgs:${me}`, d)).catch(() => {}))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [me]);
  return useMemo(() => (q.data && me ? toConversations(q.data, me).reduce((n, c) => n + c.unread, 0) : 0), [q.data, me]);
}

function TabBar({ active, hidden }) {
  const nav = useNavigate();
  const { t } = useT();
  const unread = useInbox();
  return (
    <nav className={`tabbar ${hidden ? 'is-hidden' : ''}`} aria-label="tabs">
      {TABS.map(({ path, icon: Icon, label }) => {
        const on = active === path;
        return (
          <button key={path} type="button" className={`tab ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}
            onClick={() => {
              tap();
              if (on) document.querySelector(`[data-tab="${path}"] .scroll`)?.scrollTo({ top: 0, behavior: 'smooth' });
              else nav(path);
            }}>
            <span className="tab-ic">
              <Icon size={23} strokeWidth={on ? 2.4 : 1.9} />
              {path === '/inbox' && unread > 0 && <i className="badge">{unread > 9 ? '9+' : unread}</i>}
            </span>
            <span className="tab-l">{t(label)}</span>
          </button>
        );
      })}
    </nav>
  );
}

export default function App() {
  const loc = useLocation();
  const nav = useNavigate();
  const { backStack } = useApp();
  const path = loc.pathname;
  const [onboarded, setOnboarded] = useState(() => getPref('onboarded', false));
  const [settled, setSettled] = useState(null); // the slide-in of a pushed screen has finished
  const [lastTab, setLastTab] = useState(isTab(path) ? path : '/');
  const [visited, setVisited] = useState(() => new Set([isTab(path) ? path : '/']));
  const [needAsk, doneAsk] = useNeedsNotifAsk();
  // tapping a phone notification opens the right screen (website paths → app screens)
  useEffect(() => {
    const h = (e) => {
      const p = String(e.detail || '');
      const m = p.match(/^\/product\/(.+)/);
      if (m) nav(`/p/${m[1]}`);
      else if (p.startsWith('/dashboard/messages')) nav('/inbox');
      else if (p.match(/^\/dashboard\/orders\/(.+)/)) nav(`/order/${p.split('/').pop()}`);
      else if (p.startsWith('/dashboard/orders')) nav('/orders');
      else if (p.match(/^\/services\/(.+)/)) nav(`/s/${p.split('/').pop()}`);
      else if (p.startsWith('/dashboard/payouts')) nav('/seller/payouts');
      else if (p.startsWith('/dashboard/products')) nav('/seller/assets');
      else if (p.startsWith('/dashboard/purchases')) nav('/library');
      else if (p.startsWith('/ideas')) nav('/ideas');
      else if (p.startsWith('/dashboard')) nav('/seller');
    };
    window.addEventListener('nothi:open', h);
    return () => window.removeEventListener('nothi:open', h);
  }, [nav]);

  useEffect(() => {
    if (isTab(path)) {
      setLastTab(path);
      setVisited((v) => (v.has(path) ? v : new Set(v).add(path)));
    }
  }, [path]);

  // Android back button
  useEffect(() => {
    if (!isNative) return undefined;
    const h = CapApp.addListener('backButton', () => {
      const bs = backStack.current;
      if (bs.length) { bs[bs.length - 1](); return; }
      if (!isTab(path)) nav(-1);
      else if (path !== '/') nav('/');
      else CapApp.exitApp();
    });
    return () => { h.then((x) => x.remove()); };
  }, [path, nav, backStack]);

  if (!onboarded) return <div className="app"><IceSmoke /><Onboarding onDone={() => setOnboarded(true)} /></div>;

  if (needAsk && !path.startsWith('/auth')) return <div className="app"><IceSmoke /><NotifAsk onDone={doneAsk} /></div>;

  const stacked = !isTab(path);
  const activeTab = stacked ? lastTab : path;
  const full = matchPath('/auth', path);

  return (
    <div className={`app ${stacked && settled === path ? 'covered' : ''}`}>
      <IceSmoke />
      <div className="tabs-layer" aria-hidden={stacked}>
        {TABS.map((tb) => visited.has(tb.path) && (
          <section key={tb.path} data-tab={tb.path} className="tab-page" hidden={tb.path !== activeTab}>{tb.el}</section>
        ))}
      </div>
      {stacked && (
        <div className={`stack ${full ? 'from-bottom' : ''} ${settled === path ? 'settled' : ''}`} key={path}
          onAnimationEnd={(e) => { if (e.target === e.currentTarget) setSettled(path); }}>
          <EagerImages.Provider value>
          <Routes location={loc}>
            <Route path="/p/:id" element={<Product />} />
            <Route path="/u/:id" element={<Creator />} />
            <Route path="/chat/:partner/:product" element={<Chat />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/seller" element={<Seller />} />
            <Route path="/orders" element={<OrdersList />} />
            <Route path="/order/:id" element={<Order />} />
            <Route path="/s/:id" element={<ServiceView />} />
            <Route path="/seller/assets" element={<MyAssets />} />
            <Route path="/seller/asset/:id" element={<AssetEdit />} />
            <Route path="/seller/services" element={<MyServices />} />
            <Route path="/seller/service/:id" element={<ServiceEdit />} />
            <Route path="/seller/promo" element={<Promo />} />
            <Route path="/seller/payouts" element={<Payouts />} />
            <Route path="/seller/shop" element={<ShopEdit />} />
            <Route path="/ideas" element={<Ideas />} />
            <Route path="/notifs" element={<NotifSettings />} />
            <Route path="*" element={<Home />} />
          </Routes>
          </EagerImages.Provider>
        </div>
      )}
      <TabBar active={activeTab} hidden={stacked} />
      <Toast />
    </div>
  );
}
