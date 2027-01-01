/** Going back: the screen slides away to the right, and can be pulled from the left edge. */
export const trail = []; // the paths behind us, kept by App
const TABS = ['/', '/explore', '/feed', '/library', '/me'];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Show the tab waiting under the screen (App hides it once a screen covers it). */
function uncover(el) {
  el.classList.remove('settled');
  document.querySelector('.app').classList.remove('covered');
}

let busy = false;
export async function goBack(nav) {
  if (busy) return;
  const leave = () => (trail.length > 1 ? nav(-1) : nav('/', { replace: true })); // opened from a link: nothing behind
  const el = document.querySelector('.stack');
  if (!el || calm() || !(trail.length < 2 || TABS.includes(trail.at(-2)))) { leave(); return; }
  busy = true;
  uncover(el);
  const from = getComputedStyle(el).transform;
  const to = el.classList.contains('from-bottom') ? 'translateY(100%)' : 'translateX(100%)';
  // a hidden page never finishes an animation: do not wait for it forever
  await Promise.race([
    el.animate([{ transform: from === 'none' ? 'translateX(0)' : from }, { transform: to }], { duration: 240, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' }).finished,
    new Promise((r) => { setTimeout(r, 400); }),
  ]).catch(() => {});
  busy = false;
  leave();
}

const EDGE = 26;
export function edgeSwipe(el, onBack) {
  let x0 = null; let y0 = 0; let on = false; let dx = 0; let t0 = 0;
  const start = (e) => {
    const t = e.touches[0];
    const left = el.getBoundingClientRect().left;
    x0 = e.touches.length === 1 && t.clientX - left < EDGE ? t.clientX : null;
    y0 = t.clientY; on = false; dx = 0; t0 = e.timeStamp;
  };
  const move = (e) => {
    if (x0 == null) return;
    const t = e.touches[0];
    dx = Math.max(0, t.clientX - x0);
    if (!on) {
      if (Math.abs(t.clientY - y0) > 12) { x0 = null; return; }
      if (dx < 8) return;
      on = true; uncover(el); el.style.transition = 'none';
    }
    e.preventDefault();
    el.style.transform = `translateX(${dx}px)`;
  };
  const end = (e) => {
    if (x0 == null || !on) { x0 = null; return; }
    x0 = null;
    const fast = dx / Math.max(1, e.timeStamp - t0) > 0.5;
    if (dx > el.clientWidth * 0.35 || (fast && dx > 40)) { onBack(); return; }
    el.style.transition = 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)';
    el.style.transform = '';
  };
  el.addEventListener('touchstart', start, { passive: true });
  el.addEventListener('touchmove', move, { passive: false });
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', end);
  return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); };
}
