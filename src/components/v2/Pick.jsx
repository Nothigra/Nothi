/* A dropdown in the site's style (the browser's own list looked out of place).
   <Pick value={v} onChange={setV} options={[{ value, label }]} />
   multiple → value is an array, the list stays open, ticks show what's chosen.
   search   → a filter field at the top (long lists like software or countries). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Check, Search, X } from 'lucide-react';
import './Pick.css';

export default function Pick({ value, onChange, options, multiple = false, search = false, placeholder = '—', size = 'md', ariaLabel, className = '' }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const box = useRef(null);
  const list = useRef(null);
  const sel = multiple ? (Array.isArray(value) ? value : []) : value;
  const shown = useMemo(() => (q ? options.filter((o) => String(o.label).toLowerCase().includes(q.toLowerCase())) : options), [q, options]);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  useEffect(() => { if (open) { setQ(''); setHi(Math.max(0, options.findIndex((o) => (multiple ? sel.includes(o.value) : o.value === sel)))); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { list.current?.children[hi]?.scrollIntoView?.({ block: 'nearest' }); }, [hi]);
  const choose = (o) => {
    if (multiple) onChange(sel.includes(o.value) ? sel.filter((v) => v !== o.value) : [...sel, o.value]);
    else { onChange(o.value); setOpen(false); }
  };
  const label = multiple
    ? (sel.length ? options.filter((o) => sel.includes(o.value)).map((o) => o.label).join(', ') : placeholder)
    : (options.find((o) => o.value === sel)?.label ?? placeholder);
  const onKey = (e) => {
    if (!open && ['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); setOpen(true); return; }
    if (!open) return;
    if (e.key === 'Escape') { setOpen(false); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(shown.length - 1, h + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
    else if (e.key === 'Enter' && shown[hi]) { e.preventDefault(); choose(shown[hi]); }
  };
  return (
    <div className={`pick pick-${size} ${open ? 'open' : ''} ${className}`} ref={box} onKeyDown={onKey}>
      <button type="button" className="pick-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} aria-label={ariaLabel}>
        <span className={`pick-val ${(multiple ? sel.length : sel !== undefined && sel !== '' && sel !== null) ? '' : 'ph'}`}>{label}</span>
        {multiple && sel.length > 0 && <span className="pick-count">{sel.length}</span>}
        <ChevronDown size={16} className="pick-arrow" />
      </button>
      {open && (
        <div className="pick-pop" role="listbox" aria-multiselectable={multiple || undefined}>
          {search && (
            <div className="pick-search"><Search size={14} />
              <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setHi(0); }} placeholder="…" />
              {q && <button type="button" onClick={() => setQ('')} aria-label="Clear"><X size={13} /></button>}
            </div>
          )}
          <div className="pick-list" ref={list}>
            {shown.map((o, i) => {
              const on = multiple ? sel.includes(o.value) : o.value === sel;
              return (
                <button key={String(o.value)} type="button" role="option" aria-selected={on}
                  className={`pick-opt ${on ? 'on' : ''} ${i === hi ? 'hi' : ''}`} onMouseEnter={() => setHi(i)} onClick={() => choose(o)}>
                  {multiple && <span className="pick-box">{on && <Check size={12} strokeWidth={3} />}</span>}
                  <span className="pick-opt-l">{o.label}</span>
                  {!multiple && on && <Check size={14} className="pick-tick" />}
                </button>
              );
            })}
            {shown.length === 0 && <div className="pick-none">—</div>}
          </div>
        </div>
      )}
    </div>
  );
}
