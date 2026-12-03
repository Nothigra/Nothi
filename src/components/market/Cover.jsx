import { memo } from 'react';
import './Cover.css';

/*
 * A cover drawn for products that have no picture yet.
 * Each category gets its own motif (a waveform for SFX, colour bands for LUTs,
 * a timeline for project files…), in the ice palette, slightly different for
 * every product so a row of them never looks copy-pasted.
 */

// small stable pseudo-random numbers from the product id
function rng(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const W = 320;
const H = 180;

function Waveform({ r }) {
  const bars = 46;
  const out = [];
  for (let i = 0; i < bars; i++) {
    const x = 26 + i * ((W - 52) / bars);
    const env = Math.sin((i / bars) * Math.PI) ** 0.6;
    const h = 8 + env * (20 + r() * 70);
    out.push(<rect key={i} x={x} y={H / 2 - h / 2} width="3.2" height={h} rx="1.6" className={i % 7 === 3 ? 'k' : 'm'} />);
  }
  return <g>{out}</g>;
}

function Bands({ r }) {
  // a strip of graded frames, like a LUT before/after
  const n = 7;
  const w = (W - 60) / n;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <rect key={i} x={30 + i * w} y={44} width={w - 4} height={92} rx="6" className="b" style={{ opacity: 0.25 + (i / n) * 0.75 * (0.7 + r() * 0.3) }} />
      ))}
      <path d={`M30 ${150} C ${110} ${118 - r() * 30}, ${210} ${170 - r() * 20}, ${W - 30} ${126}`} className="ln" />
    </g>
  );
}

function Timeline({ r }) {
  const rows = 4;
  const out = [];
  for (let row = 0; row < rows; row++) {
    let x = 24 + r() * 20;
    const y = 42 + row * 26;
    while (x < W - 40) {
      const w = 26 + r() * 70;
      out.push(<rect key={`${row}-${x}`} x={x} y={y} width={Math.min(w, W - 24 - x)} height="18" rx="4" className={row === 0 ? 'k' : 'm'} />);
      x += w + 6 + r() * 10;
    }
  }
  const ph = 90 + r() * 140;
  return (
    <g>
      {out}
      <line x1={ph} x2={ph} y1="30" y2="150" className="ph" />
      <circle cx={ph} cy="30" r="4" className="phd" />
    </g>
  );
}

function Slide({ r }) {
  // two frames crossing: a transition
  const off = 40 + r() * 40;
  return (
    <g>
      <rect x="40" y="36" width="150" height="108" rx="10" className="m" />
      <rect x={40 + off} y="36" width="150" height="108" rx="10" className="k" style={{ opacity: 0.85 }} />
      <path d={`M${60 + off} 90 h ${120} m -14 -12 l 14 12 l -14 12`} className="ln" />
    </g>
  );
}

function Sparks({ r }) {
  const out = [];
  for (let i = 0; i < 9; i++) {
    const x = 40 + r() * (W - 80);
    const y = 30 + r() * (H - 60);
    const s = 5 + r() * 14;
    out.push(<path key={i} d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`} className={i % 3 ? 'm' : 'k'} />);
  }
  return <g>{out}</g>;
}

function Stack({ r }) {
  // a pack: a few frames fanned out
  const rot = 4 + r() * 6;
  return (
    <g transform={`translate(${W / 2} ${H / 2})`}>
      <rect x="-70" y="-48" width="140" height="96" rx="10" className="m" transform={`rotate(${-rot * 1.8})`} style={{ opacity: 0.45 }} />
      <rect x="-70" y="-48" width="140" height="96" rx="10" className="m" transform={`rotate(${-rot * 0.6})`} style={{ opacity: 0.7 }} />
      <rect x="-70" y="-48" width="140" height="96" rx="10" className="k" transform={`rotate(${rot})`} />
    </g>
  );
}

function Grid({ r }) {
  const out = [];
  const cols = 4;
  const rows = 2;
  for (let i = 0; i < cols * rows; i++) {
    const c = i % cols;
    const row = Math.floor(i / cols);
    out.push(<rect key={i} x={36 + c * 64} y={40 + row * 52} width="56" height="44" rx="6" className={r() > 0.7 ? 'k' : 'm'} />);
  }
  return <g>{out}</g>;
}

function Code({ r }) {
  const out = [];
  for (let i = 0; i < 6; i++) {
    const ind = (i % 3) * 16;
    out.push(<rect key={i} x={44 + ind} y={42 + i * 17} width={40 + r() * 140} height="7" rx="3.5" className={i === 2 ? 'k' : 'm'} />);
  }
  return <g>{out}</g>;
}

function Leak({ r }) {
  return (
    <g>
      <ellipse cx={60 + r() * 60} cy={60 + r() * 40} rx="120" ry="70" className="glow" />
      <ellipse cx={W - 70 - r() * 50} cy={H - 50} rx="90" ry="50" className="glow2" />
      <circle cx={W / 2} cy={H / 2} r={22 + r() * 10} className="ring" />
    </g>
  );
}

// plugins: a panel of knobs and sliders, like a plugin's window
function Panel({ r }) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const cx = 92 + i * 68;
    out.push(<circle key={`k${i}`} cx={cx} cy={78} r="20" className="m" />);
    out.push(<circle key={`d${i}`} cx={cx + Math.cos(r() * 6.28) * 12} cy={78 + Math.sin(r() * 6.28) * 12} r="4" className="b" />);
  }
  for (let i = 0; i < 2; i++) {
    out.push(<rect key={`s${i}`} x="60" y={124 + i * 22} width="200" height="6" rx="3" className="m" />);
    out.push(<rect key={`t${i}`} x="60" y={124 + i * 22} width={60 + r() * 130} height="6" rx="3" className="k" />);
  }
  return <g>{out}</g>;
}

// extensions: a docked side panel with buttons
function Dock({ r }) {
  const out = [<rect key="p" x="200" y="30" width="96" height="140" rx="10" className="m" />];
  for (let i = 0; i < 4; i++) {
    out.push(<rect key={i} x="212" y={46 + i * 30} width={40 + r() * 32} height="16" rx="5" className={i === 1 ? 'k' : 'm'} />);
  }
  out.push(<rect key="w" x="30" y="50" width="150" height="100" rx="10" className="m" />);
  out.push(<path key="a" d="M150 100 H196" className="ln" />);
  return <g>{out}</g>;
}

const MOTIFS = {
  plugins: Panel,
  extensions: Dock,
  sfx: Waveform,
  luts: Bands,
  projects: Timeline,
  'project-files': Timeline,
  transitions: Slide,
  effects: Sparks,
  'motion-graphics': Sparks,
  packs: Stack,
  'editing-packs': Stack,
  templates: Grid,
  scripts: Code,
  presets: Bands,
  overlays: Leak,
};

// each family of products has its own colour, so a shelf reads at a glance
const TONE = {
  transitions: 'transitions', luts: 'luts', presets: 'luts', sfx: 'sfx', effects: 'effects', 'motion-graphics': 'effects',
  overlays: 'overlays', templates: 'templates', packs: 'packs', 'editing-packs': 'packs', projects: 'projects',
  'project-files': 'projects', scripts: 'scripts', plugins: 'plugins', extensions: 'extensions',
};

function Cover({ category, seed = '', className = '' }) {
  const key = String(category || '').toLowerCase().replace(' ', '-');
  const Motif = MOTIFS[key] || Stack;
  const r = rng(`${key}:${seed}`);
  // a small turn of the light on every cover
  const angle = Math.round(100 + r() * 60);
  return (
    <div className={`cover ${className}`} data-c={TONE[key] || 'packs'} style={{ '--cv-a': `${angle}deg` }} aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <Motif r={r} />
      </svg>
    </div>
  );
}

export default memo(Cover);
