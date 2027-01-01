import { useEffect, useRef } from 'react';
import { loom, tintOf, BLUE, REST } from '../../../src/lib/fabric';
import { useApp } from '../lib/app';

/** The website's cloth (src/lib/fabric.js) behind a block: drawn once, then it costs nothing. */
export default function Cloth({ src, x = 0.72, y = 0.35, dim = 0.45, force = 1, flip = false }) {
  const { theme } = useApp();
  const box = useRef(null);
  useEffect(() => {
    let alive = true;
    const draw = (tint) => {
      const el = box.current; const L = alive && el?.clientWidth ? loom() : null;
      if (!L) return;
      const w = el.clientWidth; const h = el.clientHeight;
      L.size(w, h, Math.min(2, window.devicePixelRatio || 1));
      Object.assign(L, { dir: flip ? -1 : 1, full: 0, dim, force, tint: tint || BLUE, light: theme === 'light' ? 1 : 0, time: REST, zone: [0, 0, -1e4, -1e4] });
      L.aim(w * x, h * y);
      L.draw();
      const cv = el.firstChild;
      cv.width = L.cv.width; cv.height = L.cv.height;
      cv.getContext('2d').drawImage(L.cv, 0, 0);
      cv.classList.add('on');
    };
    (src ? tintOf(src) : Promise.resolve(null)).then((c) => requestAnimationFrame(() => draw(c)));
    return () => { alive = false; };
  }, [src, x, y, dim, force, flip, theme]);
  return <div ref={box} className="cloth" aria-hidden="true"><canvas /></div>;
}
