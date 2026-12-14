import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  Plus, Settings, LogOut, X, ChevronsUpDown, ChevronDown, Crown, Wallet,
  BarChart3, ArrowUpRight,
} from 'lucide-react';
import tx from '../../lib/tx';
import { useTheme } from '../../context/ThemeContext';
import { useGamification } from '../../context/GamificationContext';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useAuth } from '../../context/AuthContext';
import { useUnreadMessages } from '../../hooks/useUnreadMessages';
import CapyMark from '../ice/CapyMark';
import { useUiPrefs } from '../../lib/uiPrefs';
import MobileTabBar from './MobileTabBar';
import InstallApp, { IosInstallSheet } from './InstallApp';
import { useInstallApp } from '../../lib/installApp';
import './SideNav.css';
import { Lightbulb } from 'lucide-react';
import {
  NiHome, NiExplore, NiServices, NiCreators, NiLibrary, NiHeart, NiMessages, NiRewards, NiDashboard, NiAnalytics,
  NiProducts, NiOrders, NiPromo, NiWallet, NiPlan, NiShop, NiBadges, NiInvite, NiAdmin, NiBuy, NiSell, NiPublish, NiCart,
} from '../icons/NothiIcons';
import { findHub } from '../hub/hubs';
import TopSearch from '../market/TopSearch';
import useS from '../../lib/useS';
import { amIAdmin } from '../../api/v2Api';


/* one menu line (a "hub" entry stays lit on every tab of its merged page) */
function Item({ to, icon: Icon, label, count, dot, exact, state, onClick, pathname, search, hub, on }) {
  const inHub = hub ? findHub(pathname, search)?.id === hub : false;
  const active = on !== undefined ? on : inHub || (exact ? pathname === to : pathname === to || pathname.startsWith(to + '/'));
  return (
    <Link
      to={to}
      state={state}
      className="nv"
      aria-current={active ? 'page' : undefined}
      title={label}
      data-label={label}
      onClick={onClick}
    >
      <Icon className="i" size={17} strokeWidth={1.7} aria-hidden="true" />
      <span className="lb">{label}</span>
      {count > 0 && <span className="ct">{count > 99 ? '99+' : count}</span>}
      {!count && dot && <span className="dt" aria-hidden="true" />}
    </Link>
  );
}

/* a menu group whose title folds it (open by default, remembered on this device) */
function Group({ id, title, shut, onToggle, toggleLabel, children }) {
  return (
    <div className={`grp grp-${id}${shut ? ' shut' : ''}`}>
      <button type="button" className="grp-h" onClick={() => onToggle(id)} aria-expanded={!shut} title={toggleLabel}>
        <h6>{title}</h6>
        <ChevronDown className="grp-c" size={13} strokeWidth={2} aria-hidden="true" />
      </button>
      <div className="grp-b"><div>{children}</div></div>
    </div>
  );
}

/* Theme switch: three paint swatches — light, dark (ice), black & white */
function ThemeSwitch({ vertical }) {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const cur = theme === 'light' || theme === 'mono' ? theme : 'dark';
  const opts = [
    { id: 'light', cls: 'tsw-l', label: t('appearance.light', 'Light') },
    { id: 'dark', cls: 'tsw-d', label: t('appearance.dark', 'Dark') },
    { id: 'mono', cls: 'tsw-m', label: t('appearance.mono', 'Black & white') },
  ];
  return (
    <div className={`ice-tog${vertical ? ' v' : ''}`} role="radiogroup" aria-label="Theme" data-t={cur}>
      <i className="ice-tog-k" />
      {opts.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={cur === o.id} aria-label={o.label} title={o.label} onClick={() => toggleTheme(o.id)}>
          <i className={`tsw ${o.cls}`} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

/**
 * The left menu (Nothi Labs marketplace design).
 * Desktop: fixed on the left, can be folded into a thin rail of icons.
 * Phone / tablet: hidden, opened from the menu button of the top bar.
 */
export default function SideNav({ top = false }) {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { items: cartItems, openCart } = useCart();
  const { items: wishlistItems } = useWishlist();
  const { gamificationState, hasUnclaimedReward } = useGamification();
  const { isAuthenticated, profile, logout } = useAuth();
  const sv = useS();
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => { if (isAuthenticated) amIAdmin().then(setIsAdmin); else setIsAdmin(false); }, [isAuthenticated]);
  const unread = useUnreadMessages();

  // closed by default (a rail of icons); it opens over the page while the mouse is on it,
  // or stays open when pinned. Side (left / right) and pin come from the settings.
  const [prefs, setPrefs] = useUiPrefs();
  // open by default on wide screens (names next to the icons), a thin rail elsewhere
  const pinned = prefs.pinned ?? (typeof window !== 'undefined' && window.innerWidth >= 1280);
  const right = prefs.side === 'right';
  const [hover, setHover] = useState(false);
  const app = useInstallApp();
  const [iosSheet, setIosSheet] = useState(false);
  const hoverT = useRef(null);
  const [open, setOpen] = useState(false);
  const [meOpen, setMeOpen] = useState(false);
  // the cart button gives a little jump when something is added
  const [bump, setBump] = useState(false);
  const [lastCount, setLastCount] = useState(cartItems.length);
  if (cartItems.length !== lastCount) {
    if (cartItems.length > lastCount) setBump(true);
    setLastCount(cartItems.length);
  }
  useEffect(() => {
    if (!bump) return undefined;
    const id = setTimeout(() => setBump(false), 700);
    return () => clearTimeout(id);
  }, [bump]);
  // the top bar gets its own frosted band once the page scrolls under it
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 8);
    on();
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  const meRef = useRef(null);
  // the account menu of the top bar (pages with the menu on top)
  const [topMe, setTopMe] = useState(false);
  const topMeRef = useRef(null);
  useEffect(() => {
    if (!topMe) return undefined;
    const onDown = (e) => { if (topMeRef.current && !topMeRef.current.contains(e.target)) setTopMe(false); };
    const onKey = (e) => e.key === 'Escape' && setTopMe(false);
    document.addEventListener('pointerdown', onDown);
    addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); removeEventListener('keydown', onKey); };
  }, [topMe]);

  const hasNewXp = gamificationState && gamificationState.xp > (gamificationState.lastSeenXp || 0);
  const hasNewBadges =
    gamificationState && gamificationState.unlockedBadges.length > (gamificationState.lastSeenBadgesCount || 0);
  const isPremium = profile?.plan === 'premium';

  // the page column follows the width of the menu
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('has-sb');
    root.classList.toggle('nav-top', top);
    root.classList.toggle('sb-col', !pinned);
    root.classList.toggle('sb-right', right);
  }, [pinned, right, top]);
  useEffect(() => () => {
    document.documentElement.classList.remove('has-sb', 'sb-col', 'sb-right', 'nav-top');
    clearTimeout(hoverT.current);
  }, []);

  // close the phone menu and the little popovers when the page changes
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
    setMeOpen(false);
    setTopMe(false);
  }

  // no page scroll behind the open phone menu; Escape closes it
  useEffect(() => {
    document.body.classList.toggle('sb-lock', open);
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  // click outside closes the account popover
  useEffect(() => {
    if (!meOpen) return undefined;
    const onDown = (e) => {
      if (meRef.current && !meRef.current.contains(e.target)) setMeOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [meOpen]);

  // "[" folds / unfolds the menu, like in the original design
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '[' || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
      setPrefs({ pinned: !pinned });
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [pinned, setPrefs]);

  const pending = useRef(null);
  // after folding with the button, the menu stays folded until the mouse leaves it
  const justFolded = useRef(false);
  const enter = () => {
    if (justFolded.current || pending.current === 'in') return;
    clearTimeout(hoverT.current);
    pending.current = 'in';
    hoverT.current = setTimeout(() => { pending.current = null; setHover(true); }, 90);
  };
  const leave = () => {
    justFolded.current = false;
    clearTimeout(hoverT.current);
    pending.current = 'out';
    hoverT.current = setTimeout(() => { pending.current = null; setHover(false); }, 220);
  };
  // the rail opens while hovered, focused with the keyboard, or while a little menu is open
  const peek = !pinned && (hover || meOpen);

  const p = { pathname, search };
  const sp = new URLSearchParams(search);
  const tab = sp.get('tab') || '';
  // Buy / Sell: the switch only changes the links below (you stay on the page you are on).
  // Landing on a seller page lights Sell, landing on a buyer page lights Buy.
  const role = sp.get('role');
  const sellPage =
    /^\/dashboard(\/(analytics|payouts|products|services|promo|badges|referral|upload|admin|subscription|shop))?\/?$/.test(pathname) ||
    (pathname.startsWith('/dashboard/orders') && role === 'selling');
  const sellHub = sellPage;
  const mode = prefs.mode === 'sell' ? 'sell' : 'buy';
  const shown = mode;
  useEffect(() => {
    if (!isAuthenticated) return;
    const buyPage = ['purchases', 'favorites'].includes(findHub(pathname, search)?.id);
    if (sellPage && mode !== 'sell') setPrefs({ mode: 'sell' });
    else if (buyPage && mode !== 'buy') setPrefs({ mode: 'buy' });
  }, [pathname, search]); // eslint-disable-line react-hooks/exhaustive-deps
  const collapsed = prefs.collapsed || {};
  const toggleGroup = (id) => setPrefs({ collapsed: { ...collapsed, [id]: !collapsed[id] } });
  const g = { onToggle: toggleGroup, toggleLabel: sv('sb2.toggle') };
  const avatar =
    profile?.avatar_url ||
    profile?.shop_settings?.profile_image_url ||
    null;
  const name = profile?.username || profile?.full_name || t('nav.profile', 'Profile');

  const signOut = () => {
    if (window.confirm(t('nav.confirmSignOut', 'Are you sure you want to sign out?'))) {
      setMeOpen(false);
      logout();
      navigate('/');
    }
  };

  return (
    <>
      <aside
        className={`sb${open ? ' open' : ''}${peek ? ' peek' : ''}`}
        aria-label={t('sb.menu', 'Main menu')}
        onMouseEnter={enter}
        onMouseMove={hover ? undefined : enter}
        onMouseLeave={leave}
        onFocus={(e) => { if (!justFolded.current && e.target.matches(':focus-visible')) setHover(true); }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHover(false); }}
      >
        <div className="sbh">
          <Link to="/" className="brand" aria-label="Nothi Marketplace">
            <CapyMark className="mark" />
            <span className="bw">Nothi</span>
            <em>Marketplace</em>
          </Link>
          <button
            type="button"
            className="colb"
            onClick={(e) => {
              if (pinned) { justFolded.current = true; e.currentTarget.blur(); }
              clearTimeout(hoverT.current);
              pending.current = null;
              setPrefs({ pinned: !pinned });
              setHover(false);
            }}
            aria-label={pinned ? t('sb.unpin', 'Close the menu') : t('sb.pin', 'Keep the menu open')}
            aria-pressed={pinned}
            title={`${pinned ? t('sb.unpin', 'Close the menu') : t('sb.pin', 'Keep the menu open')}  [`}
          >
            <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
              <path d="M9.5 4.5v15" />
              <path className="chev" d="m15.5 10-2 2 2 2" />
            </svg>
          </button>
          <button type="button" className="colb sb-x" onClick={() => setOpen(false)} aria-label={t('common.close', 'Close')}>
            <X size={18} />
          </button>
        </div>

        <div className="sb-mode" role="radiogroup" aria-label={sv('sb2.mode')} data-m={mode}>
          <i className="sb-mode-k" aria-hidden="true" />
          <button type="button" role="radio" aria-checked={mode === 'buy'} title={sv('sb2.buy')} onClick={() => setPrefs({ mode: 'buy' })}>
            <NiBuy size={16} aria-hidden="true" /><span>{sv('sb2.buy')}</span>
          </button>
          <button type="button" role="radio" aria-checked={mode === 'sell'} title={sv('sb2.sell')} onClick={() => setPrefs({ mode: 'sell' })}>
            <NiSell size={16} aria-hidden="true" /><span>{sv('sb2.sell')}</span>
          </button>
        </div>

        <nav className="sb-nav">
          {/* the links slide in from the side of the switch you pressed */}
          <div key={shown} className={`sb-swap sb-swap-${shown}`}>
          {shown === 'buy' ? (
            <>
              <Group id="market" title={t('nav.marketplace', 'Marketplace')} shut={collapsed.market} {...g}>
                <Item {...p} to="/" exact icon={NiHome} label={t('nav.home', 'Home')} />
                <Item {...p} to="/marketplace" icon={NiExplore} label={t('sb.explore', 'Explore')} on={pathname === '/marketplace' && tab !== 'services'} />
                <Item {...p} to="/marketplace?tab=services" icon={NiServices} label={tx('Services')} on={pathname === '/marketplace' && tab === 'services'} />
                <Item {...p} to="/best-sellers" icon={NiCreators} label={tx('Top creators')} />
              </Group>

              {isAuthenticated && (
                <Group id="me" title={t('sb.you', 'My space')} shut={collapsed.me} {...g}>
                  <Item {...p} to="/dashboard/purchases" hub="purchases" icon={NiLibrary} label={tx('Library')} />
                  <Item {...p} to="/dashboard/wishlist" hub="favorites" icon={NiHeart} label={sv('hub.title.favorites')} count={wishlistItems.length} />
                  <Item {...p} to="/dashboard/messages" icon={NiMessages} label={t('nav.messages', 'Messages')} count={unread} />
                  <Item {...p} to="/rewards" hub="rewards" icon={NiRewards} label={sv('hub.title.rewards')} dot={hasUnclaimedReward || hasNewXp || hasNewBadges} />
                </Group>
              )}
            </>
          ) : isAuthenticated ? (
            <>
              <Link to="/dashboard/upload" className="sb-pub" title={tx('Publish a product')}>
                <NiPublish size={17} strokeWidth={2} aria-hidden="true" />
                <span className="lb">{tx('Publish a product')}</span>
              </Link>
              <Group id="sov" title={tx('Overview')} shut={collapsed.sov} {...g}>
                <Item {...p} to="/dashboard" exact icon={NiDashboard} label={sv('hub.title.dashboard')} />
                <Item {...p} to="/dashboard/analytics" icon={NiAnalytics} label={tx('Analytics')} />
              </Group>
              <Group id="ssell" title={tx('Sales')} shut={collapsed.ssell} {...g}>
                <Item {...p} to="/dashboard/products" icon={NiProducts} label={tx('My products')} on={pathname === '/dashboard/products'} />
                <Item {...p} to="/dashboard/services" icon={NiServices} label={tx('My services')} />
                <Item {...p} to="/dashboard/orders?role=selling" icon={NiOrders} label={tx('Orders')} on={pathname.startsWith('/dashboard/orders') && role === 'selling'} />
                <Item {...p} to="/dashboard/promo" icon={NiPromo} label={tx('Promotions')} />
                <Item {...p} to="/dashboard/messages" icon={NiMessages} label={t('nav.messages', 'Messages')} count={unread} />
              </Group>
              <Group id="smoney" title={tx('Money')} shut={collapsed.smoney} {...g}>
                <Item {...p} to="/dashboard/payouts" icon={NiWallet} label={tx('Withdraw money')} />
                <Item {...p} to="/dashboard/subscription" icon={NiPlan} label={tx('My plan')} />
              </Group>
              <Group id="sshop" title={tx('My shop')} shut={collapsed.sshop} {...g}>
                {profile?.username && (
                  <Item {...p} to={`/creator/${profile.username}`} icon={NiShop} label={tx('See my shop')} />
                )}
                <Item {...p} to="/dashboard/badges" icon={NiBadges} label={tx('Badges')} dot={hasNewBadges} />
                <Item {...p} to="/dashboard/referral" icon={NiInvite} label={tx('Invite creators')} />
                {isAdmin && <Item {...p} to="/dashboard/admin" icon={NiAdmin} label={sv('nav.admin')} />}
              </Group>
            </>
          ) : (
            <div className="sb-guest">
              <CapyMark className="sb-guest-mark" />
              <b>{tx('Open your shop')}</b>
              <p>{tx('Sell your presets, LUTs and templates. Free to start, you keep 95% of each sale.')}</p>
              <ul>
                <li><Plus size={14} aria-hidden="true" />{tx('Publish in two minutes')}</li>
                <li><BarChart3 size={14} aria-hidden="true" />{tx('See your sales live')}</li>
                <li><Wallet size={14} aria-hidden="true" />{tx('Withdraw whenever you want')}</li>
              </ul>
              <Link to="/login" className="btn btn-primary sb-guest-cta">{tx('Open my shop')}</Link>
              <Link to="/sell" className="sb-guest-more">{tx('How it works')}<ArrowUpRight size={14} aria-hidden="true" /></Link>
            </div>
          )}
          </div>
        </nav>

        <div className="sb-foot">
          {app.canInstall && (
            <button
              type="button"
              className="sb-install"
              onClick={async () => { const r = await app.install(); if (r === 'ios') { setOpen(false); setIosSheet(true); } }}
            >
              <img src="/app/icon-192.png" alt="" />
              {t('app.installTitle', 'Install the Nothi app')}
            </button>
          )}
          {isAuthenticated ? (
            <div className="me-wrap" ref={meRef}>
              <div className="me">
                <Link to="/dashboard/subscription" className="me-main" title={isPremium ? t('sb.planCreator', 'Creator plan') : t('sb.planFree', 'Free plan')}>
                  <span className="av">
                    {avatar ? <img src={avatar} alt="" /> : name.slice(0, 1).toUpperCase()}
                    {(hasNewBadges || unread > 0) && <i className="av-dot" aria-hidden="true" />}
                  </span>
                  <span className="me-t">
                    <b>{name}</b>
                    <small>{isPremium ? t('sb.planCreator', 'Creator plan') : t('sb.planFree', 'Free plan')}</small>
                  </span>
                </Link>
                <button
                  type="button"
                  className="me-more"
                  onClick={() => setMeOpen((o) => !o)}
                  aria-haspopup="menu"
                  aria-expanded={meOpen}
                  aria-label={sv('sb2.account')}
                  title={sv('sb2.account')}
                >
                  <ChevronsUpDown className="me-c" size={15} aria-hidden="true" />
                </button>
              </div>
              {meOpen && (
                <div className="sb-pop me-pop" role="menu">
                  <Link role="menuitem" to="/dashboard/settings"><Settings size={15} />{t('nav.settings', 'Settings')}</Link>
                  <Link role="menuitem" to="/dashboard/subscription"><Crown size={15} />{t('sb.pro', 'Nothi Pro')}</Link>
                  <Link role="menuitem" to="/ideas"><Lightbulb size={15} />{sv('sb2.ideas')}</Link>
                  <hr />
                  <button role="menuitem" type="button" className="danger" onClick={signOut}>
                    <LogOut size={15} />{t('nav.signOut', 'Sign Out')}
                  </button>
                </div>
              )}
            </div>
          ) : null}

          <div className="sb-prefs">
            <ThemeSwitch />
            <Link to="/dashboard/settings" className="sb-ic sb-gear" aria-label={sv('sb2.settings')} title={sv('sb2.settings')} aria-current={pathname === '/dashboard/settings' ? 'page' : undefined}>
              <Settings size={15} />
            </Link>
          </div>
        </div>
      </aside>

      <div className={`scrim${open ? ' on' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />

      {/* top bar: menu button (phones), then cart and the main action on the right */}
      <div className={`top${solid ? ' solid' : ''}`}>
        {/* phones: the app's brand on the left (the menu is in the tab bar) */}
        <Link to="/" className="top-brand glass" aria-label="Nothi">
          <CapyMark className="mark" />
          <span>Nothi</span>
        </Link>
        {top && (
          <>
            <Link to="/" className="tn-brand" aria-label="Nothi Marketplace">
              <CapyMark className="mark" />
              <span>Nothi</span>
            </Link>
            <nav className="tn glass" aria-label={t('sb.menu', 'Main menu')}>
              {[
                { to: '/', label: t('nav.home', 'Home'), on: pathname === '/' },
                { to: '/marketplace', label: t('sb.explore', 'Explore'), on: pathname === '/marketplace' && tab !== 'services' },
                { to: '/marketplace?tab=services', label: tx('Services'), on: pathname === '/marketplace' && tab === 'services' },
                { to: '/best-sellers', label: tx('Top creators'), on: pathname === '/best-sellers' },
              ].map((l) => (
                <Link key={l.to} to={l.to} className="tn-i" aria-current={l.on ? 'page' : undefined}>{l.label}</Link>
              ))}
            </nav>
          </>
        )}
        {!/^\/(login|onboarding|sell|auth\/|parent\/)/.test(pathname) && !(sellHub && pathname.startsWith('/dashboard')) && <TopSearch />}
        <span className="sp" />
        <div className="tgrp glass">
          <button type="button" className={`tbtn tbtn-cart${bump ? ' bump' : ''}`} onClick={openCart} aria-label={t('nav.cart', 'Cart')} title={t('nav.cart', 'Cart')}>
            <NiCart size={19} />
            {cartItems.length > 0 && <b className="tct" key={cartItems.length}>{cartItems.length}</b>}
          </button>
          {isAuthenticated && (
            <Link to="/notifications" className="tbtn" aria-label={t('nav.notifications', 'Notifications')} title={t('nav.notifications', 'Notifications')}>
              <Bell size={17} strokeWidth={1.8} />
            </Link>
          )}
          {top && !isAuthenticated && <Link to="/sell" className="tn-sell">{sv('sb2.sell')}</Link>}
          {top && isAuthenticated && (
            <div className="tn-me" ref={topMeRef}>
              <button type="button" className="tn-av" onClick={() => setTopMe((o) => !o)} aria-haspopup="menu" aria-expanded={topMe} aria-label={sv('sb2.account')} title={name}>
                {avatar ? <img src={avatar} alt="" /> : name.slice(0, 1).toUpperCase()}
                {(hasNewBadges || unread > 0) && <i className="av-dot" aria-hidden="true" />}
              </button>
              {topMe && (
                <div className="sb-pop tn-pop" role="menu">
                  <div className="tn-pop-h"><b>{name}</b><small>{isPremium ? t('sb.planCreator', 'Creator plan') : t('sb.planFree', 'Free plan')}</small></div>
                  <Link role="menuitem" to="/dashboard/purchases"><NiLibrary size={15} />{tx('Library')}</Link>
                  <Link role="menuitem" to="/dashboard/wishlist"><NiHeart size={15} />{sv('hub.title.favorites')}{wishlistItems.length > 0 && <em>{wishlistItems.length}</em>}</Link>
                  <Link role="menuitem" to="/dashboard/messages"><NiMessages size={15} />{t('nav.messages', 'Messages')}{unread > 0 && <em>{unread}</em>}</Link>
                  <Link role="menuitem" to="/rewards"><NiRewards size={15} />{sv('hub.title.rewards')}</Link>
                  <hr />
                  <Link role="menuitem" to="/dashboard"><NiDashboard size={15} />{sv('hub.title.dashboard')}</Link>
                  <Link role="menuitem" to="/dashboard/upload"><NiPublish size={15} />{tx('Publish a product')}</Link>
                  {profile?.username && <Link role="menuitem" to={`/creator/${profile.username}`}><NiShop size={15} />{tx('See my shop')}</Link>}
                  <hr />
                  <Link role="menuitem" to="/dashboard/settings"><Settings size={15} />{t('nav.settings', 'Settings')}</Link>
                  <Link role="menuitem" to="/ideas"><Lightbulb size={15} />{sv('sb2.ideas')}</Link>
                  <div className="tn-pop-theme"><ThemeSwitch /></div>
                  <button role="menuitem" type="button" className="danger" onClick={signOut}>
                    <LogOut size={15} />{t('nav.signOut', 'Sign Out')}
                  </button>
                </div>
              )}
            </div>
          )}
          {isAuthenticated ? (shown === 'sell' ? null :
            <Link to="/dashboard/upload" className="btn btn-primary btn-sm tcta tcta-pub">
              <Plus size={15} strokeWidth={2.2} />
              <span>{t('sb.publishShort', 'Publish')}</span>
            </Link>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm tcta">
              {t('nav.signIn', 'Sign in')}
            </Link>
          )}
        </div>
      </div>

      <MobileTabBar onMenu={() => setOpen((o) => !o)} menuOpen={open} />
      <InstallApp />
      {iosSheet && <IosInstallSheet onClose={() => setIosSheet(false)} />}
    </>
  );
}
