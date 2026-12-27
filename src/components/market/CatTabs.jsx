import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { NiAll } from '../icons/NothiIcons';
import { CATS, catLabel } from './cats';
import tx from '../../lib/tx';

/**
 * The categories as one row of tabs; a marker slides under the current one.
 *   active: category id ('' = everything) · hrefFor(id) → address of a tab
 */
export default function CatTabs({ active = '', hrefFor, onSelect, showMarker = true }) {
  const { t } = useTranslation();
  const row = useRef(null);
  const [mk, setMk] = useState(null);

  useLayoutEffect(() => {
    const el = row.current?.querySelector('[aria-current="page"]');
    if (!el || !showMarker) { setMk(null); return undefined; }
    const place = () => setMk({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth });
    place();
    // keep the current tab in view on narrow screens
    const r = row.current;
    if (r.scrollWidth > r.clientWidth) r.scrollTo({ left: el.offsetLeft - 24, behavior: 'smooth' });
    // the tabs too: their width changes when the web font arrives
    const ro = new ResizeObserver(place);
    for (const n of [r, ...r.children]) ro.observe(n);
    return () => ro.disconnect();
  }, [active, showMarker]);

  const tabs = [{ id: '', icon: NiAll, label: tx('All') }, ...CATS.map((c) => ({ ...c, label: catLabel(t, c.id) }))];

  return (
    <div className="ctabs-w">
    <nav className="ctabs" ref={row} aria-label={tx('Categories')}>
      {mk && <i className="ctabs-mk" style={{ '--x': `${mk.x}px`, '--y': `${mk.y}px`, '--w': `${mk.w}px` }} aria-hidden="true" />}
      {tabs.map(({ id, icon: Icon, label }) => {
        const cur = showMarker && active === id ? 'page' : undefined;
        const inner = <><Icon size={15} strokeWidth={1.9} aria-hidden="true" />{label}</>;
        // on a page that filters in place, the tabs are buttons
        return onSelect
          ? <button key={id || 'all'} type="button" aria-current={cur} onClick={() => onSelect(id)}>{inner}</button>
          : <Link key={id || 'all'} to={hrefFor(id)} aria-current={cur}>{inner}</Link>;
      })}
    </nav>
    </div>
  );
}
