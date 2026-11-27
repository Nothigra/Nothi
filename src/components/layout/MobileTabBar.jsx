import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Home, Compass, Plus, MessageSquare, ShoppingCart, Menu, Trophy } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useUnreadMessages } from '../../hooks/useUnreadMessages';
import './MobileTabBar.css';

function Tab({ to, icon: Icon, label, active, badge }) {
  return (
    <Link to={to} className="mtb-t" aria-current={active ? 'page' : undefined}>
      <span className="mtb-i">
        <Icon size={22} strokeWidth={active ? 2.1 : 1.7} />
        {badge > 0 && <b className="mtb-b">{badge > 99 ? '99+' : badge}</b>}
      </span>
      <span className="mtb-l">{label}</span>
    </Link>
  );
}

/**
 * Bottom tab bar of the phone app (hidden on computers).
 * Hides while scrolling down, comes back when scrolling up — like native apps.
 */
export default function MobileTabBar({ onMenu, menuOpen }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { isAuthenticated, profile } = useAuth();
  const { items: cartItems, openCart } = useCart();
  const unread = useUnreadMessages();
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const dy = y - lastY.current;
        if (y < 80 || dy < -6) setHidden(false);
        else if (dy > 8) setHidden(true);
        lastY.current = y;
        ticking = false;
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);

  // a new page always shows the bar
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setHidden(false);
  }

  const is = (to, exact) => (exact ? pathname === to : pathname === to || pathname.startsWith(to + '/'));
  const avatar = profile?.avatar_url || profile?.shop_settings?.profile_image_url;

  return (
    <nav className={`mtb${hidden && !menuOpen ? ' away' : ''}`} aria-label={t('sb.tabs', 'App tabs')}>
      <Tab to="/" active={is("/", true)} icon={Home} label={t('nav.home', 'Home')} />
      <Tab to="/marketplace" active={is("/marketplace")} icon={Compass} label={t('sb.explore', 'Explore')} />

      {isAuthenticated ? (
        <Link to="/dashboard/upload" className="mtb-t mtb-plus" aria-label={t('sb.publish', 'Publish a product')}>
          <span className="mtb-pl"><Plus size={24} strokeWidth={2.3} /></span>
        </Link>
      ) : (
        <Tab to="/best-sellers" active={is("/best-sellers")} icon={Trophy} label={t('sb.top', 'Top')} />
      )}

      {isAuthenticated ? (
        <Tab to="/dashboard/messages" active={is("/dashboard/messages")} icon={MessageSquare} label={t('nav.messages', 'Messages')} badge={unread} />
      ) : (
        <button type="button" className="mtb-t" onClick={openCart}>
          <span className="mtb-i">
            <ShoppingCart size={22} strokeWidth={1.7} />
            {cartItems.length > 0 && <b className="mtb-b">{cartItems.length}</b>}
          </span>
          <span className="mtb-l">{t('nav.cart', 'Cart')}</span>
        </button>
      )}

      <button type="button" className="mtb-t" onClick={onMenu} aria-expanded={menuOpen} aria-current={menuOpen ? 'page' : undefined}>
        <span className="mtb-i">
          {isAuthenticated ? (
            <span className="mtb-av">
              {avatar ? <img src={avatar} alt="" /> : (profile?.username || 'N').slice(0, 1).toUpperCase()}
            </span>
          ) : (
            <Menu size={22} strokeWidth={1.7} />
          )}
        </span>
        <span className="mtb-l">{isAuthenticated ? t('sb.you', 'My space') : t('sb.more', 'Menu')}</span>
      </button>
    </nav>
  );
}
