import CapyMark from '../ice/CapyMark';
import { SOFTWARE_LIST } from '../../lib/seed';
import tx from '../../lib/tx';
import './SoftwareMarquee.css';

/* The software Nothi assets work with, sliding by: wide light words,
   every other one in blue italic (chrome in dark), a capybara between them. */
export default function SoftwareMarquee() {
  const names = SOFTWARE_LIST.filter((n) => n && n !== 'Other' && n !== 'All').slice(0, 12);
  const row = (key) => (
    <div className="smq-row" aria-hidden={key > 0 || undefined} key={key}>
      {names.map((name, i) => (
        <span key={`${key}-${name}`} className="smq-item">
          <span className={i % 2 ? 'f-em' : undefined}>{name}</span>
          <CapyMark className="smq-mk" />
        </span>
      ))}
    </div>
  );
  return (
    <section className="smq" aria-label={tx('Works with')}>
      <div className="smq-track">{row(0)}{row(1)}</div>
    </section>
  );
}
