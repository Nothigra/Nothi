import { useEffect, useRef, useState } from 'react';
import { ArrowUpDown, Check, ChevronDown } from 'lucide-react';
import tx from '../../lib/tx';

/* The sort choice: a button like the Filters one, a small menu that grows from it. */
export default function SortMenu({ value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const cur = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const key = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', down);
    addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); removeEventListener('keydown', key); };
  }, [open]);

  const onKeyList = (e) => {
    const items = [...box.current.querySelectorAll('[role="menuitemradio"]')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(items.length - 1, i + 1)]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[Math.max(0, i - 1)]?.focus(); }
  };

  return (
    <div className={`sortm${open ? ' open' : ''}`} ref={box}>
      <button type="button" className="sortm-b" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <ArrowUpDown size={15} strokeWidth={1.9} aria-hidden="true" />
        <span className="sortm-l">{tx('Sort')}:</span>
        <b>{cur.label}</b>
        <ChevronDown className="sortm-c" size={15} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && (
        <div className="sortm-p" role="menu" onKeyDown={onKeyList}>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="menuitemradio"
              aria-checked={o.value === cur.value}
              onClick={() => { onChange(o.value); setOpen(false); }}
              ref={(el) => { if (el && o.value === cur.value && open) el.focus({ preventScroll: true }); }}
            >
              {o.label}
              {o.value === cur.value && <Check size={15} strokeWidth={2.2} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
