// Draws a 1080×1920 share image (TikTok / Instagram story) with the capybara.
const CAPY = 'M11 61C15 47 21 36 27.5 29.5C25.5 26 27 21.5 30.8 20.5C33.5 19.8 35.6 21.5 36 24C46 24 57 26.5 63 31.5C67 35 68.5 38.5 68 42.5C67.5 47.5 64.5 51 59.5 52L52 52.5C46.5 53 43.5 57.5 43.8 63.8';

function wrap(ctx, text, maxW) {
  const words = String(text || '').split(' '); const lines = []; let line = '';
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

export async function makeShareCard({ title, line, user, sub = 'nothi' }) {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#eaf4ff'); g.addColorStop(0.55, '#cfe3fb'); g.addColorStop(1, '#a9cbf3');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // soft ice blobs
  for (const [x, y, r, a] of [[200, 380, 360, 0.5], [900, 1500, 420, 0.4], [820, 260, 220, 0.35]]) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(255,255,255,${a})`); rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  }
  // capybara
  ctx.save(); ctx.translate(W / 2 - 330, 560); ctx.scale(10, 10);
  ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(CAPY)); ctx.stroke(new Path2D('M63.4 40.1L66 40.7'));
  ctx.fillStyle = '#0b1220'; ctx.beginPath(); ctx.ellipse(47.2, 34.5, 2.3, 1.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#0b1220'; ctx.textAlign = 'center';
  ctx.font = '800 96px Inter, system-ui, sans-serif';
  wrap(ctx, title, 900).forEach((l, i) => ctx.fillText(l, W / 2, 1300 + i * 110));
  ctx.font = '600 52px Inter, system-ui, sans-serif'; ctx.fillStyle = '#23324a';
  wrap(ctx, line, 900).forEach((l, i) => ctx.fillText(l, W / 2, 1560 + i * 66));
  ctx.font = '700 44px Inter, system-ui, sans-serif'; ctx.fillStyle = '#0b1220';
  ctx.fillText(user ? `@${user} · ${sub}` : sub, W / 2, H - 140);
  return c.toDataURL('image/png');
}
