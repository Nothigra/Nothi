import { Link, useNavigate } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { NiBack } from '../icons/NothiIcons';
import tx from '../../lib/tx';
import './BackBar.css';

/**
 * "← Back" + where you are. Back goes to the page you came from
 * (with its filters and scroll), or to `fallback` when you landed here directly.
 *   crumbs: [{ label, to? }] — the last one is the current page
 */
export default function BackBar({ crumbs = [], fallback = '/marketplace', className = '' }) {
  const navigate = useNavigate();
  const back = () => {
    const idx = window.history.state?.idx;
    if (typeof idx === 'number' && idx > 0) navigate(-1);
    else navigate(fallback);
  };
  return (
    <div className={`backbar ${className}`}>
      <button type="button" className="backbar-b" onClick={back}>
        <NiBack size={17} strokeWidth={2} />
        <span>{tx('Back')}</span>
      </button>
      {crumbs.length > 0 && (
        <nav className="backbar-c" aria-label={tx('You are here')}>
          {crumbs.map((c, i) => (
            <span key={`${c.label}-${i}`} className="backbar-i">
              {i > 0 && <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />}
              {c.to && i < crumbs.length - 1
                ? <Link to={c.to}>{c.label}</Link>
                : <span aria-current={i === crumbs.length - 1 ? 'page' : undefined}>{c.label}</span>}
            </span>
          ))}
        </nav>
      )}
    </div>
  );
}
