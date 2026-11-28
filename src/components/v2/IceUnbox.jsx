/* After a purchase: an ice block to crack (3 taps, or it cracks on its own).
   Inside: the capybara with the package, and the XP earned. */
import { useEffect, useState } from 'react';
import LivingCapy from '../capy/LivingCapy';
import useS from '../../lib/useS';
import './IceUnbox.css';

const SHARDS = [
  'polygon(0 0, 48% 0, 30% 42%, 0 30%)', 'polygon(48% 0, 100% 0, 100% 34%, 62% 40%, 30% 42%)',
  'polygon(0 30%, 30% 42%, 22% 74%, 0 66%)', 'polygon(30% 42%, 62% 40%, 70% 70%, 46% 82%, 22% 74%)',
  'polygon(62% 40%, 100% 34%, 100% 72%, 70% 70%)', 'polygon(0 66%, 22% 74%, 46% 82%, 40% 100%, 0 100%)',
  'polygon(46% 82%, 70% 70%, 100% 72%, 100% 100%, 40% 100%)',
];

export default function IceUnbox({ ready, xp, children }) {
  const s = useS();
  const [hits, setHits] = useState(0);
  const broken = hits >= 3;
  // Cracks by itself a moment after the payment is confirmed (nobody is forced to tap)
  useEffect(() => {
    if (!ready || broken) return undefined;
    const t = setTimeout(() => setHits(3), 4500);
    return () => clearTimeout(t);
  }, [ready, broken]);
  const tap = () => { if (!broken) setHits((h) => h + 1); };

  return (
    <div className={`iceu ${broken ? 'is-broken' : ''}`}>
      <button type="button" className={`iceu-block hit-${hits}`} onClick={tap} disabled={broken}
        aria-label={s('unbox.tap')}>
        <span className="iceu-inner">
          <span className="iceu-gift"><LivingCapy mood="idle" size={70} /></span>
        </span>
        <svg className="iceu-cracks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="c1" d="M50 2 L46 22 L54 34 L44 50" />
          <path className="c2" d="M44 50 L28 60 L18 82 M44 50 L62 64 L70 92" />
          <path className="c3" d="M54 34 L78 30 L96 40 M46 22 L22 18 L6 28" />
        </svg>
        {broken && SHARDS.map((clip, i) => (
          <span key={i} className="iceu-shard" style={{ clipPath: clip, '--i': i }} />
        ))}
      </button>
      {!broken && <p className="iceu-hint">{ready ? s('unbox.tap') : s('unbox.waiting')}</p>}
      {broken && (
        <div className="iceu-reveal">
          <div className="iceu-capy"><LivingCapy mood="happy" size={96} /></div>
          {xp > 0 && <div className="iceu-xp">+{xp} XP</div>}
          {children}
        </div>
      )}
    </div>
  );
}
