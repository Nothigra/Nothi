import { useEffect, useRef } from 'react';

/*
 * The home hero's backdrop: a light blue sky full of flickering digits,
 * a dark hill with a glowing rim across the middle, grain, fading to black.
 * Drawn on a canvas; the sky and hill are painted once per size, only the digits move.
 */
const CHARS = '0068S5$#80S06850';
const CELL_X = 22;
const CELL_Y = 27;

function paintSky(ctx, w, h) {
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#C9DDF5');
  sky.addColorStop(0.3, '#A9CBF0');
  sky.addColorStop(0.46, '#7FB4EA');
  sky.addColorStop(0.62, '#3E7CC4');
  sky.addColorStop(0.8, '#0B1A2C');
  sky.addColorStop(1, '#000000');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // a bright haze along the horizon
  const haze = ctx.createRadialGradient(w / 2, h * 0.34, 0, w / 2, h * 0.34, w * 0.6);
  haze.addColorStop(0, 'rgba(214, 238, 255, 0.75)');
  haze.addColorStop(0.5, 'rgba(160, 210, 250, 0.25)');
  haze.addColorStop(1, 'rgba(160, 210, 250, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, w, h);

  // a fine dot screen over the sky
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (let y = 2; y < h * 0.5; y += 5) for (let x = (y % 10 ? 0 : 2.5); x < w; x += 5) ctx.fillRect(x, y, 1, 1);
}

function paintFront(ctx, w, h) {
  // on narrow boxes the hill runs past the edges so it stays a wide, low curve
  const e = w < 700 ? 0.45 : 0.05;

  // the far band, lighter, under the hill
  ctx.beginPath();
  ctx.moveTo(0, h * 0.6);
  ctx.bezierCurveTo(w * 0.25, h * 0.52, w * 0.75, h * 0.52, w, h * 0.6);
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
  const band = ctx.createLinearGradient(0, h * 0.54, 0, h);
  band.addColorStop(0, '#4F86C2');
  band.addColorStop(0.35, '#163252');
  band.addColorStop(1, '#000000');
  ctx.fillStyle = band;
  ctx.fill();

  // the hill, with a glowing rim
  const hill = () => {
    ctx.beginPath();
    ctx.moveTo(-w * e, h * 0.55);
    ctx.bezierCurveTo(w * (0.17 - e), h * 0.2, w * (0.83 + e), h * 0.2, w * (1 + e), h * 0.55);
    ctx.bezierCurveTo(w * 0.8, h * 0.84, w * 0.2, h * 0.84, -w * e, h * 0.55);
    ctx.closePath();
  };
  ctx.save();
  ctx.shadowColor = 'rgba(200, 232, 255, 0.9)';
  ctx.shadowBlur = 40;
  hill();
  const g = ctx.createLinearGradient(0, h * 0.28, 0, h * 0.78);
  g.addColorStop(0, '#0C1626');
  g.addColorStop(0.5, '#05080F');
  g.addColorStop(1, '#020305');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  // grain over everything
  const n = document.createElement('canvas');
  n.width = 160; n.height = 160;
  const nc = n.getContext('2d');
  const img = nc.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 34;
  }
  nc.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(n, 'repeat');
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export default function HeroScene() {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0; let h = 0; let bg = null; let fg = null; let cols = []; let raf = 0; let last = 0; let visible = true;

    const resize = () => {
      const r = cv.getBoundingClientRect();
      w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
      cv.width = w; cv.height = h; // 1x on purpose: it is a soft, grainy picture
      bg = document.createElement('canvas'); bg.width = w; bg.height = h;
      paintSky(bg.getContext('2d'), w, h);
      fg = document.createElement('canvas'); fg.width = w; fg.height = h;
      paintFront(fg.getContext('2d'), w, h);
      const rows = Math.ceil((h * 0.62) / CELL_Y);
      cols = Array.from({ length: Math.ceil(w / CELL_X) }, () => Array.from({ length: rows }, () => (Math.random() < 0.55 ? CHARS[(Math.random() * CHARS.length) | 0] : ' ')));
      draw();
    };

    const draw = () => {
      ctx.drawImage(bg, 0, 0);
      ctx.font = '600 16px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      const top = h * 0.6;
      cols.forEach((col, x) => col.forEach((c, y) => {
        if (c === ' ') return;
        const py = 18 + y * CELL_Y;
        const fade = Math.max(0, 1 - py / top);
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.3 + fade * 0.6).toFixed(3)})`;
        ctx.fillText(c, x * CELL_X + CELL_X / 2, py);
      }));
      ctx.drawImage(fg, 0, 0);
    };

    // every few frames a handful of digits change and some columns slide down a step
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (!visible || now - last < 110) return;
      last = now;
      for (let k = 0; k < cols.length / 3; k++) {
        const col = cols[(Math.random() * cols.length) | 0];
        const y = (Math.random() * col.length) | 0;
        col[y] = Math.random() < 0.6 ? CHARS[(Math.random() * CHARS.length) | 0] : ' ';
      }
      const slide = cols[(Math.random() * cols.length) | 0];
      if (slide) { slide.pop(); slide.unshift(Math.random() < 0.55 ? CHARS[(Math.random() * CHARS.length) | 0] : ' '); }
      draw();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(cv);
    if (!still) raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);

  return <canvas ref={ref} className="hero-scene" aria-hidden="true" />;
}
