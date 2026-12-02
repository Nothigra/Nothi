import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from '../product/ProductCard';
import tx from '../../lib/tx';
import './market.css';

/**
 * One shelf of the marketplace: a title, "See all", and cards that scroll sideways.
 *   size 'lg' = fewer, bigger cards (the first shelf of the home page)
 */
export default function ProductRail({ title, sub, to, products, size = 'md', loading = false }) {
  const track = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const measure = () => {
    const el = track.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  };
  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [products?.length]);

  const page = (dir) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: 'smooth' });
  };

  if (!loading && (!products || products.length === 0)) return null;

  return (
    <section className={`rail rail-${size}`}>
      <header className="rail-h">
        <div className="rail-t">
          <h2>{to ? <Link to={to}>{title}</Link> : title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <div className="rail-nav">
          {to && <Link to={to} className="rail-all">{tx('See all')}</Link>}
          <button type="button" className="rail-btn" onClick={() => page(-1)} disabled={edge.start} aria-label={tx('Previous')}>
            <ChevronLeft size={17} />
          </button>
          <button type="button" className="rail-btn" onClick={() => page(1)} disabled={edge.end} aria-label={tx('Next')}>
            <ChevronRight size={17} />
          </button>
        </div>
      </header>
      <div className="rail-track" ref={track} onScroll={measure}>
        {loading
          ? Array.from({ length: size === 'lg' ? 3 : 5 }, (_, i) => <div key={i} className="rail-cell"><CardSkeleton /></div>)
          : products.map((p) => (
            <div key={p.id} className="rail-cell"><ProductCard product={p} size={size} /></div>
          ))}
      </div>
    </section>
  );
}

export function CardSkeleton() {
  return (
    <div className="pc-sk" aria-hidden="true">
      <i className="sk sk-media" />
      <i className="sk sk-line" />
      <i className="sk sk-line short" />
    </div>
  );
}
