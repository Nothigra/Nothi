import './TestimonialsSection.css';
import { SOFTWARE_LIST } from '../../lib/seed';
import CapyMark from '../ice/CapyMark';
import tx from '../../lib/tx';

/* Software marquee: wide light words, every other one in italic ice (Nothi Labs style). */
export default function TestimonialsSection() {
  const items = [...SOFTWARE_LIST, ...SOFTWARE_LIST];
  return (
    <section className="trust-bar-section" aria-label={tx('Works with')}>
      <div className="trust-bar-track">
        <div className="trust-bar-marquee">
          {items.map((name, i) => (
            <span key={i} className={`trust-bar-item${i % 2 ? ' o' : ''}`}>
              <span className={i % 2 ? 'ice-t' : undefined}>{name}</span>
              <CapyMark className="trust-bar-mk" />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
