import { useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { loom, tintOf, BLUE, REST } from '../../lib/fabric';
import './Fabric.css';

const INTRO = 2400;   // ms: the fold slides into place the first time the home opens
let introDone = false;

/**
 * The Nothi cloth behind a block (see lib/fabric.js). Put it first in a positioned parent.
 *   src    the light takes the main colour of this picture (default: the Nothi blue)
 *   guard  selector, in the parent, of the text the light must not disturb
 *   at     (text, W, H) => [x, y], the point the fold passes through. `text` is the guard's box
 *   flip   fold leaning the other way · full: no fade at the bottom · intro: slides in once
 */
export default function Fabric({ src, guard, at, flip = false, full = false, intro = false, dim = 0.3, force = 1, className = '' }) {
  const box = useRef(null);
  const { theme } = useTheme();

  useEffect(() => {
    const el = box.current;
    const cv = el.firstChild;
    const ctx = cv.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let alive = true; let tint = null; let raf = 0; let near = false; let shown = false;

    const paint = (time, scale) => {
      const b = el.getBoundingClientRect();
      const L = b.width && b.height ? loom() : null;
      if (!L) return;
      const g = guard && el.parentElement.querySelector(guard)?.getBoundingClientRect();
      const text = g && { x: g.left - b.left, y: g.top - b.top, w: g.width, h: g.height };
      L.size(b.width, b.height, scale);
      Object.assign(L, { dir: flip ? -1 : 1, full: full ? 1 : 0, dim, force, tint, light: theme === 'light' ? 1 : 0, time });
      L.zone = text ? [text.x + text.w / 2 - b.width / 2, b.height / 2 - text.y - text.h / 2, text.w / 2, text.h / 2] : [0, 0, -1e4, -1e4];
      L.aim(...at(text, b.width, b.height));
      L.draw();
      cv.width = L.cv.width; cv.height = L.cv.height;
      ctx.drawImage(L.cv, 0, 0);
      if (!shown) { shown = true; cv.classList.add('on'); }
    };

    const rest = () => paint(REST, window.devicePixelRatio || 1);
    const slide = () => {
      let part = 0; let last = performance.now();
      const step = (now) => {
        part += Math.min(now - last, 60) / INTRO; last = now;
        if (part >= 1) { introDone = true; raf = 0; rest(); return; }
        paint(REST - 9.5 * (1 - part) ** 4, 1);
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const ask = () => {
      if (!alive || !tint || !near) return;
      cancelAnimationFrame(raf);
      if (intro && !introDone && !still && !shown) slide();
      else raf = requestAnimationFrame(rest);
    };

    (src ? tintOf(src) : Promise.resolve(null)).then((c) => { tint = c || BLUE; ask(); });
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near = true; io.disconnect(); ask(); } }, { rootMargin: '600px 0px' });
    io.observe(el);
    const ro = new ResizeObserver(ask);
    ro.observe(el);
    return () => { alive = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, [src, guard, at, flip, full, intro, dim, force, theme]);

  return <div ref={box} className={`fabric ${className}`} aria-hidden="true"><canvas /></div>;
}
