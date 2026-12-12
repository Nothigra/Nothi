import { useEffect, useRef } from 'react';
import './GlassSlab.css';

/*
 * The home hero's backdrop: a slab of matte smoked glass cut into five shards.
 * The cuts breathe slowly, the shard under the pointer brightens and grows a little,
 * and the slab leans toward the pointer. Drawn in SVG; the text sits on top, untouched.
 */
const P = {
  TL: [0, 0], TR: [1, 0], BR: [1, 1], BL: [0, 1],
  tAB: [0.22, 0], tBC: [0.515, 0], tCE: [0.84, 0],
  bAD: [0.34, 1], bDE: [0.865, 1],
  J0: [0.385, 0.72], J1: [0.48, 0.62], J2: [0.716, 0.49],
};
const CELLS = [
  ['TL', 'tAB', 'J0', 'bAD', 'BL'],
  ['tAB', 'tBC', 'J1', 'J0'],
  ['tBC', 'tCE', 'J2', 'J1'],
  ['J0', 'J1', 'J2', 'bDE', 'bAD'],
  ['tCE', 'TR', 'BR', 'bDE', 'J2'],
];
// each point drifts on its own slow sine: [x amplitude, y amplitude, period in s, phase]
const DRIFT = {
  tAB: [0.03, 0, 14, 0.4], tBC: [0.03, 0, 17, 1.9], tCE: [0.03, 0, 12, 3.1],
  bAD: [0.03, 0, 19, 2.2], bDE: [0.03, 0, 15, 0.8],
  J0: [0.03, 0.05, 13, 1.2], J1: [0.03, 0.05, 18, 2.7], J2: [0.03, 0.05, 11, 0.1],
};

function inside([x, y], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]; const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

export default function GlassSlab() {
  const root = useRef(null);
  const fills = useRef([]);
  const cuts = useRef([]);

  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ptr = null; let ptrD = null; let raf = 0; let last = 0; let on = -1; let visible = true; let flip = false;

    const frame = (now) => {
      const t = now / 1000;
      const pts = {};
      for (const [k, [x0, y0]] of Object.entries(P)) {
        let [x, y] = [x0, y0];
        const d = DRIFT[k];
        if (d && !still) { const s = Math.sin((t * 2 * Math.PI) / d[2] + d[3]); x += d[0] * s; y += d[1] * Math.cos((t * 2 * Math.PI) / d[2] + d[3]); }
        // the pointer pushes nearby cut points away, so the shard under it grows
        if (d && ptr) {
          const dx = x - ptr[0]; const dy = y - ptr[1]; const dist = Math.hypot(dx, dy);
          if (dist < 0.6 && dist > 0.001) { const f = 0.05 * (1 - dist / 0.6); x += (dx / dist) * f; if (k[0] === 'J') y += (dy / dist) * f; }
        }
        pts[k] = flip ? [y, x] : [x, y];
      }
      const polys = CELLS.map((c) => c.map((k) => pts[k]));
      const next = ptrD ? polys.findIndex((poly) => inside(ptrD, poly)) : -1;
      polys.forEach((poly, i) => {
        const s = poly.map(([x, y]) => `${(x * 1000).toFixed(1)},${(y * 1000).toFixed(1)}`).join(' ');
        fills.current[i]?.setAttribute('points', s);
        cuts.current[i]?.setAttribute('points', s);
        if (next !== on) fills.current[i]?.classList.toggle('on', i === next);
      });
      on = next;
    };
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (!visible || now - last < 33) return; // about 30 frames a second is plenty for a slow drift
      last = now;
      frame(now);
    };

    const size = () => { const r = el.getBoundingClientRect(); flip = r.width < r.height * 1.1; frame(performance.now()); };
    const move = (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height;
      ptrD = [x, y];
      ptr = flip ? [y, x] : [x, y];
      el.style.setProperty('--px', `${(x * 100).toFixed(2)}%`);
      el.style.setProperty('--py', `${(y * 100).toFixed(2)}%`);
      if (!still) {
        el.style.setProperty('--ry', `${((x - 0.5) * 6).toFixed(2)}deg`);
        el.style.setProperty('--rx', `${((0.5 - y) * 4.4).toFixed(2)}deg`);
      }
      el.classList.add('lit');
      if (still) frame(performance.now());
    };
    const leave = () => {
      ptr = null; ptrD = null; el.classList.remove('lit');
      el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg');
      if (still) frame(performance.now());
    };

    size();
    const host = el.parentElement;
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    const ro = new ResizeObserver(size); ro.observe(el);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(el);
    if (!still) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div ref={root} className="slab" aria-hidden="true">
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
        <defs>
          {/* every shard catches the light from a slightly different angle */}
          {[[0, 0, 1, 1], [1, 0, 0, 1], [0, 0, 0, 1], [0, 1, 1, 0], [1, 1, 0, 0]].map(([x1, y1, x2, y2], i) => (
            <linearGradient key={i} id={`slab-g${i}`} x1={x1} y1={y1} x2={x2} y2={y2}>
              <stop offset="0" className="slab-hi" />
              <stop offset="1" className="slab-lo" />
            </linearGradient>
          ))}
        </defs>
        {CELLS.map((_, i) => <polygon key={i} ref={(n) => { fills.current[i] = n; }} className="slab-f" fill={`url(#slab-g${i})`} />)}
        {CELLS.map((_, i) => <polygon key={i} ref={(n) => { cuts.current[i] = n; }} className="slab-cut" />)}
      </svg>
      <span className="slab-glow" />
      <span className="slab-grain" />
    </div>
  );
}
