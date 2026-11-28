/* The living Nothi capybara.
 *
 * <LivingCapy mood="idle|hop|sleep|carry|slide|happy" size={64} />
 *   idle   breathes and blinks
 *   hop    jumps (something was added to the cart)
 *   sleep  eyes closed, little z's (empty cart, nothing yet)
 *   carry  walks with a box on its back (a download is on its way)
 *   slide  glides on the ice (refreshing / loading)
 *   happy  jumps with sparkles (a purchase, a first sale)
 *
 * Everything is CSS; it stays still for people who turn animations off.
 */
import './LivingCapy.css';

export default function LivingCapy({ mood = 'idle', size = 64, className = '', label }) {
  const sleeping = mood === 'sleep';
  return (
    <span className={`lcapy lcapy--${mood} ${className}`} style={{ '--lcapy-size': `${size}px` }}
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {mood === 'slide' && <span className="lcapy-ice" />}
      <svg viewBox="4 6 72 66" className="lcapy-svg">
        <g className="lcapy-body" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path className="lcapy-line" d="M11 61C15 47 21 36 27.5 29.5C25.5 26 27 21.5 30.8 20.5C33.5 19.8 35.6 21.5 36 24C46 24 57 26.5 63 31.5C67 35 68.5 38.5 68 42.5C67.5 47.5 64.5 51 59.5 52L52 52.5C46.5 53 43.5 57.5 43.8 63.8" />
          <path d="M63.4 40.1L66 40.7" />
          {mood === 'carry' && (
            <g className="lcapy-box">
              <rect x="30" y="8" width="18" height="14" rx="2.5" />
              <path d="M30 13.5H48M39 8V22" />
            </g>
          )}
        </g>
        {sleeping
          ? <path d="M45 35Q47.2 36.6 49.4 35" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          : <ellipse className="lcapy-eye" cx="47.2" cy="34.5" rx="2.3" ry="1.4" fill="currentColor" />}
      </svg>
      {sleeping && <span className="lcapy-z"><i>z</i><i>z</i><i>z</i></span>}
      {mood === 'happy' && <span className="lcapy-spark"><i /><i /><i /><i /></span>}
    </span>
  );
}
