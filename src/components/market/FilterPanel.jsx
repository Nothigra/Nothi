import { useId, useState } from 'react';
import { Search, X, Check, ChevronDown, Star, RotateCcw } from 'lucide-react';
import { SOFTWARE, STYLES, PRICES } from './filters';
import tx from '../../lib/tx';
import './FilterPanel.css';

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/* a section whose title folds it (the body slides open / closed) */
function Fold({ title, count, open, onToggle, children }) {
  const id = useId();
  return (
    <section className={`fp2-s${open ? ' open' : ''}`}>
      <button type="button" className="fp2-sh" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <span>{title}</span>
        {count > 0 && <b className="fp2-n">{count}</b>}
        <ChevronDown className="fp2-chev" size={15} strokeWidth={2} aria-hidden="true" />
      </button>
      <div className="fp2-sb" id={id} inert={!open || undefined}>
        <div><div className="fp2-in">{children}</div></div>
      </div>
    </section>
  );
}

/**
 * The filter panel: one quick search for software and styles,
 * then software, style, price and rating, each folding on its own.
 *   value: { software[], style[], price, rating }
 */
export default function FilterPanel({ value, onToggle, onSet, onClear, active = 0, onClose, title }) {
  const { software, style, price, rating } = value;
  const [find, setFind] = useState('');
  const [open, setOpen] = useState({ sw: true, st: style.length > 0, pr: true, rt: false });
  const [allSw, setAllSw] = useState(false);
  const flip = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  const f = norm(find.trim());
  const swList = f ? SOFTWARE.filter((s) => norm(s).includes(f)) : allSw ? SOFTWARE : SOFTWARE.slice(0, 6);
  const stList = f ? STYLES.filter((s) => norm(s).includes(f)) : STYLES;
  // while searching, both lists are open so the matches are visible
  const swOpen = open.sw || (f && swList.length > 0);
  const stOpen = open.st || (f && stList.length > 0);

  return (
    <div className="fp2">
      <header className="fp2-h">
        <h2 key={title}>{title || tx('Filters')}</h2>
        <button type="button" className={`fp2-reset${active ? ' on' : ''}`} onClick={onClear} tabIndex={active ? 0 : -1} aria-hidden={!active}>
          <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />{tx('Reset')}
        </button>
        {onClose && (
          <button type="button" className="fp2-x" onClick={onClose} aria-label={tx('Close the filters')}>
            <X size={16} />
          </button>
        )}
      </header>

      <label className="fp2-find">
        <Search size={15} strokeWidth={2} aria-hidden="true" />
        <input
          type="search"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          placeholder={tx('Find a software or a style')}
          aria-label={tx('Find a software or a style')}
          autoComplete="off"
        />
        {find && (
          <button type="button" onClick={() => setFind('')} aria-label={tx('Clear')}><X size={13} strokeWidth={2.4} /></button>
        )}
      </label>

      <Fold title={tx('Software')} count={software.length} open={!!swOpen} onToggle={() => flip('sw')}>
        {swList.length ? (
          <div className="fp2-checks">
            {swList.map((s) => (
              <label key={s} className="fp2-check">
                <input type="checkbox" checked={software.includes(s)} onChange={() => onToggle('software', software, s)} />
                <span className="fp2-box"><Check size={11} strokeWidth={3.2} /></span>
                <span className="fp2-l">{s}</span>
              </label>
            ))}
          </div>
        ) : (
          <p className="fp2-none">{tx('No software with that name.')}</p>
        )}
        {!f && SOFTWARE.length > 6 && (
          <button type="button" className="fp2-more" onClick={() => setAllSw((v) => !v)}>
            {allSw ? tx('Show less') : tx('Show all ({{n}})', { n: SOFTWARE.length })}
          </button>
        )}
      </Fold>

      <Fold title={tx('Style')} count={style.length} open={!!stOpen} onToggle={() => flip('st')}>
        {stList.length ? (
          <div className="fp2-chips">
            {stList.map((s) => (
              <button key={s} type="button" aria-pressed={style.includes(s)} onClick={() => onToggle('style', style, s)}>
                {s}
              </button>
            ))}
          </div>
        ) : (
          <p className="fp2-none">{tx('No style with that name.')}</p>
        )}
      </Fold>

      <Fold title={tx('Price')} count={price.id ? 1 : 0} open={open.pr} onToggle={() => flip('pr')}>
        <div className="fp2-radios" role="radiogroup" aria-label={tx('Price')}>
          {PRICES.map((p) => (
            <button key={p.id || 'any'} type="button" role="radio" aria-checked={price.id === p.id} onClick={() => onSet('price', p.id)}>
              <i aria-hidden="true" />{tx(p.label)}
            </button>
          ))}
        </div>
      </Fold>

      <Fold title={tx('Rating')} count={rating ? 1 : 0} open={open.rt} onToggle={() => flip('rt')}>
        <button type="button" role="switch" aria-checked={rating === 4} className="fp2-switch" onClick={() => onSet('rating', rating === 4 ? '' : '4')}>
          <span className="fp2-stars"><Star size={13} fill="currentColor" strokeWidth={0} aria-hidden="true" />{tx('4 stars and up')}</span>
          <i aria-hidden="true" />
        </button>
      </Fold>
    </div>
  );
}

/**
 * Desktop: every filter choice on view at once, in rows above the results.
 *   value: { software[], style[], price, rating }
 */
export function FilterBar({ value, onToggle, onSet, onClear, active = 0 }) {
  const { software, style, price, rating } = value;
  // the most used software first; the rest one click away (a picked one always shows)
  const [allSw, setAllSw] = useState(false);
  const swShown = allSw ? SOFTWARE : SOFTWARE.filter((s, i) => i < 8 || software.includes(s));
  const swMore = SOFTWARE.length - swShown.length;
  const row = (label, children) => (
    <div className="xp-frow">
      <span className="xp-fl">{label}</span>
      <div className="fp2-chips">{children}</div>
    </div>
  );
  return (
    <div className="xp-fbar-in">
      {row(tx('Software'), [
        ...swShown.map((s) => (
          <button key={s} type="button" aria-pressed={software.includes(s)} onClick={() => onToggle('software', software, s)}>{s}</button>
        )),
        (swMore > 0 || allSw) && (
          <button key="more" type="button" className="xp-fmore" onClick={() => setAllSw((v) => !v)} aria-expanded={allSw}>
            {allSw ? tx('Show less') : `+ ${swMore}`}
          </button>
        ),
      ])}
      {row(tx('Style'), STYLES.map((s) => (
        <button key={s} type="button" aria-pressed={style.includes(s)} onClick={() => onToggle('style', style, s)}>{s}</button>
      )))}
      {row(tx('Price'), PRICES.map((p) => (
        <button key={p.id || 'any'} type="button" aria-pressed={price.id === p.id} onClick={() => onSet('price', p.id)}>{tx(p.label)}</button>
      )))}
      <div className="xp-frow">
        <span className="xp-fl">{tx('Rating')}</span>
        <div className="fp2-chips">
          <button type="button" aria-pressed={rating === 4} onClick={() => onSet('rating', rating === 4 ? '' : '4')}>
            <Star size={12} fill="currentColor" strokeWidth={0} aria-hidden="true" />{tx('4 stars and up')}
          </button>
        </div>
        {active > 0 && (
          <button type="button" className="xp-freset" onClick={onClear}>
            <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />{tx('Reset')}
          </button>
        )}
      </div>
    </div>
  );
}
