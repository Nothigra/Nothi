import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Home, Compass, Trophy, Gift, Tag, ShoppingBag, Heart, MessageSquare, Bell, Users, Shield,
  LayoutDashboard, Plus, Package, Wallet, Store, Settings, LogOut, ShoppingCart, Search,
  X, ChevronsUpDown, Palette, Globe, BarChart3, Crown,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useGamification } from '../../context/GamificationContext';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useAuth } from '../../context/AuthContext';
import { useUnreadMessages } from '../../hooks/useUnreadMessages';
import { languages } from '../../config/i18n';
import CapyMark from '../ice/CapyMark';
import { useUiPrefs } from '../../lib/uiPrefs';
import MobileTabBar from './MobileTabBar';
import InstallApp, { IosInstallSheet } from './InstallApp';
import { useInstallApp } from '../../lib/installApp';
import './SideNav.css';
import { Lightbulb, Briefcase, Ticket, ShieldAlert } from 'lucide-react';
import useS from '../../lib/useS';
import { amIAdmin } from '../../api/v2Api';


/* one menu line */
function Item({ to, icon: Icon, label, count, dot, exact, state, onClick, pathname }) {
  const active = exact ? pathname === to : pathname === to || pathname.startsWith(to + '/');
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
export default function SideNav() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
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
  const pinned = !!prefs.pinned;
  const right = prefs.side === 'right';
  const [hover, setHover] = useState(false);
  const app = useInstallApp();
  const [iosSheet, setIosSheet] = useState(false);
  const hoverT = useRef(null);
  const [open, setOpen] = useState(false);
  const [meOpen, setMeOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const meRef = useRef(null);
  const langRef = useRef(null);

  const hasNewXp = gamificationState && gamificationState.xp > (gamificationState.lastSeenXp || 0);
  const hasNewBadges =
    gamificationState && gamificationState.unlockedBadges.length > (gamificationState.lastSeenBadgesCount || 0);
  const isPremium = profile?.plan === 'premium';
  const lang = (i18n.language || 'en').split('-')[0];

  // the page column follows the width of the menu
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('has-sb');
    root.classList.toggle('sb-col', !pinned);
    root.classList.toggle('sb-right', right);
  }, [pinned, right]);
  useEffect(() => () => {
    document.documentElement.classList.remove('has-sb', 'sb-col', 'sb-right');
    clearTimeout(hoverT.current);
  }, []);

  // close the phone menu and the little popovers when the page changes
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
    setMeOpen(false);
    setLangOpen(false);
  }

  // no page scroll behind the open phone menu; Escape closes it
  useEffect(() => {
    document.body.classList.toggle('sb-lock', open);
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  // click outside closes the account / language popovers
  useEffect(() => {
    if (!meOpen && !langOpen) return undefined;
    const onDown = (e) => {
      if (meRef.current && !meRef.current.contains(e.target)) setMeOpen(false);
      if (langRef.current && !langRef.current.contains(e.target)) setLangOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [meOpen, langOpen]);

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
  const enter = () => {
    if (pending.current === 'in') return;
    clearTimeout(hoverT.current);
    pending.current = 'in';
    hoverT.current = setTimeout(() => { pending.current = null; setHover(true); }, 90);
  };
  const leave = () => {
    clearTimeout(hoverT.current);
    pending.current = 'out';
    hoverT.current = setTimeout(() => { pending.current = null; setHover(false); }, 220);
  };
  // the rail opens while hovered, focused with the keyboard, or while a little menu is open
  const peek = !pinned && (hover || meOpen || langOpen);

  const p = { pathname };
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
        onFocus={() => setHover(true)}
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
            onClick={() => { setPrefs({ pinned: !pinned }); setHover(false); }}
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

        <nav className="sb-nav">
          <div className="grp">
            <h6>{t('nav.marketplace', 'Marketplace')}</h6>
            <Item {...p} to="/" exact icon={Home} label={t('nav.home', 'Home')} />
            <Item {...p} to="/marketplace" icon={Compass} label={t('sb.explore', 'Explore')} />
            <Item {...p} to="/best-sellers" icon={Trophy} label={t('nav.bestSellers', 'Best Sellers')} />
            <Item {...p} to="/rewards" icon={Gift} label={t('nav.rewards', 'Rewards')} dot={isAuthenticated && (hasUnclaimedReward || hasNewXp || hasNewBadges)} />
            <Item {...p} to="/ideas" icon={Lightbulb} label={sv('nav.ideas')} />
            {!isAuthenticated && <Item {...p} to="/pricing" icon={Tag} label={t('nav.pricing', 'Pricing')} />}
          </div>

          {isAuthenticated && (
            <div className="grp">
              <h6>{t('sb.you', 'My space')}</h6>
              <Item {...p} to="/dashboard/purchases" icon={ShoppingBag} label={t('sb.purchases', 'Purchases')} />
              <Item {...p} to="/dashboard/wishlist" icon={Heart} label={t('sb.wishlist', 'Wishlist')} count={wishlistItems.length} />
              <Item {...p} to="/dashboard/messages" icon={MessageSquare} label={t('nav.messages', 'Messages')} count={unread} />
              <Item {...p} to="/dashboard/orders" icon={Briefcase} label={sv('nav.orders')} />
              <Item {...p} to="/dashboard/following" icon={Users} label={t('sb.following', 'Following')} />
            </div>
          )}

          {isAuthenticated && (
            <div className="grp">
              <h6>{t('sb.creator', 'Creator')}</h6>
              <Item {...p} to="/dashboard" exact icon={LayoutDashboard} label={t('nav.dashboard', 'Dashboard')} />
              <Item {...p} to="/dashboard/upload" icon={Plus} label={t('sb.publish', 'Publish a product')} />
              <Item {...p} to="/dashboard/products" icon={Package} label={t('sb.products', 'My products')} />
              <Item {...p} to="/dashboard/services" icon={Briefcase} label={sv('nav.myServices')} />
              <Item {...p} to="/dashboard/analytics" icon={BarChart3} label={t('sb.analytics', 'Analytics')} />
              <Item {...p} to="/dashboard/promo" icon={Ticket} label={sv('nav.promo')} />
              <Item {...p} to="/dashboard/payouts" icon={Wallet} label={t('sb.payouts', 'Payouts')} />
              <Item {...p} to="/dashboard/subscription" icon={Crown} label={profile?.plan === 'pro' || profile?.plan === 'premium' ? t('sb.pro', 'Nothi Pro') : t('sb.goPro', 'Go Pro')} />
              {profile?.username && (
                <Item {...p} to={`/creator/${profile.username}`} icon={Store} label={t('sb.shop', 'My shop')} />
              )}
              {isAdmin && <Item {...p} to="/dashboard/admin" icon={ShieldAlert} label={sv('nav.admin')} />}
            </div>
          )}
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
          {/* one small card: sell (guests) or the Creator plan (free accounts) */}
          {!isAuthenticated ? (
            <div className="team-card">
              <b><CapyMark />{t('sb.sellTitle', 'Sell on Nothi')}</b>
              <p>{t('sb.sellText', 'Open your shop in a minute and sell your presets, LUTs and templates.')}</p>
              <Link className="tlink" to="/login">{t('sb.sellLink', 'Start selling')} →</Link>
            </div>
          ) : !isPremium ? (
            <div className="team-card is-plan">
              <b><CapyMark />{t('sb.planTitle', 'Creator plan')}</b>
              <p>{t('sb.planText', 'Unlimited products, 500 MB files and a better spot in the ranking.')}</p>
              <Link className="tlink" to="/pricing">{t('sb.planLink', 'See the plans')} →</Link>
            </div>
          ) : null}

          {isAuthenticated ? (
            <div className="me-wrap" ref={meRef}>
              <button
                type="button"
                className="me"
                onClick={() => setMeOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={meOpen}
                title={name}
              >
                <span className="av">
                  {avatar ? <img src={avatar} alt="" /> : name.slice(0, 1).toUpperCase()}
                  {(hasNewBadges || unread > 0) && <i className="av-dot" aria-hidden="true" />}
                </span>
                <span className="me-t">
                  <b>{name}</b>
                  <small>{isPremium ? t('sb.planCreator', 'Creator plan') : t('sb.planFree', 'Free plan')}</small>
                </span>
                <ChevronsUpDown className="me-c" size={15} aria-hidden="true" />
              </button>
              {meOpen && (
                <div className="sb-pop me-pop" role="menu">
                  <Link role="menuitem" to="/dashboard/settings"><Settings size={15} />{t('nav.settings', 'Settings')}</Link>
                  {profile?.username && (
                    <Link role="menuitem" to={`/creator/${profile.username}`}><Store size={15} />{t('sb.shop', 'My shop')}</Link>
                  )}
                  <Link role="menuitem" to="/dashboard/badges">
                    <Shield size={15} />{t('sb.badges', 'Badges')}
                    {hasNewBadges && <i className="pop-dot" aria-hidden="true" />}
                  </Link>
                  <Link role="menuitem" to="/pricing"><Tag size={15} />{t('nav.pricing', 'Pricing')}</Link>
                  <hr />
                  <button role="menuitem" type="button" className="danger" onClick={signOut}>
                    <LogOut size={15} />{t('nav.signOut', 'Sign Out')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="btn btn-primary sb-signin" title={t('nav.signIn', 'Sign In')}>
              <span className="lb">{t('nav.signIn', 'Sign In')}</span>
              <LogOut className="sb-signin-i" size={16} style={{ transform: 'scaleX(-1)' }} aria-hidden="true" />
            </Link>
          )}

          <div className="sb-prefs">
            <ThemeSwitch />
            {profile?.custom_theme && (
              <button
                type="button"
                className={`sb-ic${theme === 'custom' ? ' on' : ''}`}
                onClick={() => toggleTheme(theme === 'custom' ? 'dark' : 'custom')}
                aria-label="Custom theme"
                title="Custom theme"
              >
                <Palette size={15} />
              </button>
            )}
            <div className="sb-lang" ref={langRef}>
              <button
                type="button"
                className="sb-ic sb-lang-b"
                onClick={() => setLangOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={langOpen}
                title={t('sb.language', 'Language')}
              >
                <Globe size={15} />
                <span>{lang.toUpperCase()}</span>
              </button>
              {langOpen && (
                <div className="sb-pop lang-pop" role="menu">
                  {languages.map((l) => (
                    <button
                      key={l.code}
                      role="menuitemradio"
                      aria-checked={lang === l.code}
                      type="button"
                      onClick={() => { i18n.changeLanguage(l.code); setLangOpen(false); }}
                    >
                      <span>{l.flag}</span>{l.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      <div className={`scrim${open ? ' on' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />

      {/* top bar: menu button (phones), then cart and the main action on the right */}
      <div className="top">
        {/* phones: the app's brand on the left (the menu is in the tab bar) */}
        <Link to="/" className="top-brand glass" aria-label="Nothi">
          <CapyMark className="mark" />
          <span>Nothi</span>
        </Link>
        <span className="sp" />
        <div className="tgrp glass">
          <Link to="/marketplace" state={{ focusSearch: true }} className="tbtn" aria-label={t('sb.search', 'Search')} title={t('sb.search', 'Search')}>
            <Search size={17} strokeWidth={1.8} />
          </Link>
          <button type="button" className="tbtn" onClick={openCart} aria-label={t('nav.cart', 'Cart')} title={t('nav.cart', 'Cart')}>
            <ShoppingCart size={17} strokeWidth={1.8} />
            {cartItems.length > 0 && <b className="tct">{cartItems.length}</b>}
          </button>
          {isAuthenticated && (
            <Link to="/notifications" className="tbtn" aria-label={t('nav.notifications', 'Notifications')} title={t('nav.notifications', 'Notifications')}>
              <Bell size={17} strokeWidth={1.8} />
            </Link>
          )}
          {isAuthenticated ? (
            <Link to="/dashboard/upload" className="btn btn-primary btn-sm tcta tcta-pub">
              <Plus size={15} strokeWidth={2.2} />
              <span>{t('sb.publishShort', 'Publish')}</span>
            </Link>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm tcta">
              {t('nav.signIn', 'Sign In')}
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
