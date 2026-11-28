import { Link, useLocation } from 'react-router';
import useS from '../../lib/useS';
import { HUBS, findHub } from './hubs';
import './HubTabs.css';

export default function HubTabs() {
  const { pathname, search } = useLocation();
  const s = useS();
  const hit = findHub(pathname, search);
  if (!hit) return null;
  const tabs = HUBS[hit.id];
  return (
    <nav className="hub-tabs" aria-label={s(`hub.title.${hit.id}`)}>
      {tabs.map((t) => {
        const on = t === hit.tab;
        return (
          <Link key={t.to + (t.role || '')} to={t.role ? `${t.to}?role=${t.role}` : t.to} className={`hub-tab${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined}>
            {s(`hub.tab.${t.k}`)}
          </Link>
        );
      })}
    </nav>
  );
}
