/* Shows the capybara for a moment when something nice happens.
 * Anywhere in the site:  capySay('hop', 'Ajouté au panier')  */
import { useEffect, useRef, useState } from 'react';
import LivingCapy from './LivingCapy';

export function capySay(mood, text, ms = 1700) {
  try { window.dispatchEvent(new CustomEvent('nothi:capy', { detail: { mood, text, ms } })); } catch { /* ignore */ }
}

export default function CapyToastHost() {
  const [toast, setToast] = useState(null);
  const timers = useRef([]);
  useEffect(() => {
    const onCapy = (e) => {
      timers.current.forEach(clearTimeout);
      const { mood = 'hop', text = '', ms = 1700 } = e.detail || {};
      setToast({ mood, text, out: false, key: Date.now() });
      timers.current = [
        setTimeout(() => setToast((t) => (t ? { ...t, out: true } : t)), ms),
        setTimeout(() => setToast(null), ms + 320),
      ];
    };
    window.addEventListener('nothi:capy', onCapy);
    return () => { window.removeEventListener('nothi:capy', onCapy); timers.current.forEach(clearTimeout); };
  }, []);
  if (!toast) return null;
  return (
    <div key={toast.key} className={`capy-toast ${toast.out ? 'out' : ''}`} role="status">
      <LivingCapy mood={toast.mood} size={38} />
      <span>{toast.text}</span>
    </div>
  );
}
