import { Link, useLocation } from 'react-router';
import { m } from 'framer-motion';
import useS from '../../lib/useS';
import { HUBS, findHub } from './hubs';
import './HubTabs.css';

export default function HubTabs() {
  const { pathname, search } = useLocation();
  const s = useS();
  const hit = findHub(pathname, search);
  // the seller pages are each in the left menu (Sell side): no second row of tabs for them
  if (!hit || hit.id === 'dashboard' || hit.id === 'products') return null;
  const tabs = HUBS[hit.id];
  return (
    <nav className="hub-tabs" aria-label={s(`hub.title.${hit.id}`)}>
      {tabs.map((t) => {
        const on = t === hit.tab;
        return (
          <Link key={t.to + (t.role || '')} to={t.role ? `${t.to}?role=${t.role}` : t.to} className={`hub-tab${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined}>
            {on && <m.span layoutId={`hub-pill-${hit.id}`} className="hub-pill" transition={{ type: 'spring', stiffness: 420, damping: 38 }} />}
            {s(`hub.tab.${t.k}`)}
          </Link>
        );
      })}
    </nav>
  );
}
