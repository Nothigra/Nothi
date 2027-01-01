/* Pieces of the website's marketplace: the lit search, the category tabs, the section heads. */
import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { NiAll, NiSearch } from '../../../src/components/icons/NothiIcons';
import { CATS } from '../../../src/components/market/cats';
import { useT } from '../lib/i18n';
import { tap } from '../lib/native';

export function SearchBar({ value, onChange, onSubmit, inputRef, placeholder }) {
  const { t } = useT();
  return (
    <form className="ring" role="search" onSubmit={(e) => { e.preventDefault(); inputRef?.current?.blur(); tap(); onSubmit?.(); }}>
      <span>
        <NiSearch size={20} />
        <input ref={inputRef} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || t('hm.ph')} aria-label={t('tb.search')} enterKeyHint="search" />
        {value && <button type="button" className="clear" onClick={() => { onChange(''); inputRef?.current?.focus(); }} aria-label={t('tb.clear')}><X size={15} /></button>}
        <button type="submit" className="btn primary">{t('tb.go')}</button>
      </span>
    </form>
  );
}

/** One row of tabs; a marker slides under the current one. */
export function CatTabs({ value, onChange }) {
  const { t } = useT();
  const row = useRef(null);
  const [mk, setMk] = useState(null);
  useLayoutEffect(() => {
    const r = row.current;
    const place = () => { const el = r.querySelector('[aria-pressed="true"]'); if (el?.offsetWidth) setMk({ x: el.offsetLeft, w: el.offsetWidth }); };
    place();
    const el = r.querySelector('[aria-pressed="true"]');
    if (el) r.scrollTo({ left: el.offsetLeft - 24, behavior: 'smooth' });
    const ro = new ResizeObserver(place); // the width changes when the font arrives
    for (const n of [r, ...r.children]) ro.observe(n);
    return () => ro.disconnect();
  }, [value]);
  return (
    <div className="ctabs hscroll" ref={row}>
      {mk && <i className="ctabs-mk" style={{ width: mk.w, transform: `translateX(${mk.x}px)` }} aria-hidden="true" />}
      {[{ id: 'all', icon: NiAll }, ...CATS].map(({ id, icon: Icon }) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => { tap(); onChange(id); }}><Icon size={15} strokeWidth={1.9} />{t(`cat.${id}`)}</button>
      ))}
    </div>
  );
}

export function Head({ title, all, onAll }) {
  const { t } = useT();
  return (
    <header className="hm-h">
      <div><h2>{title}</h2></div>
      {onAll && <button type="button" className="hm-all" onClick={() => { tap(); onAll(); }}>{all || t('home.seeAll')}<ArrowUpRight size={15} strokeWidth={1.75} /></button>}
    </header>
  );
}
