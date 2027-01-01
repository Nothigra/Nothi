/* Trying a pack with a finger: before / after, a sound and its wave, a clip, or the cover.
   Used by the feed and by the product page. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useT } from '../lib/i18n';
import { tap } from '../lib/native';
import { previewOf, text, thumbOf } from '../lib/data';
import { Img } from './ui';
import Cloth from './Cloth';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v) => Math.min(0.97, Math.max(0.03, v));

/** Slide the line with a finger. When it arrives on screen the line moves once by itself, to show it can. */
export function Compare({ before, after, active = true }) {
  const { t } = useT();
  const box = useRef(null);
  const touched = useRef(false);
  const set = (x) => box.current?.style.setProperty('--x', clamp(x));

  useEffect(() => {
    if (!active || touched.current || calm()) return undefined;
    let raf; const t0 = performance.now() + 350;
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / 1900));
      set(0.5 + 0.3 * Math.sin(k * Math.PI * 2) * (1 - k * 0.35));
      if (k < 1 && !touched.current) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  const move = (e) => {
    // a finger going up or down scrolls: the line only follows a sideways move (touch-action: pan-y)
    if (e.type === 'pointerdown') { touched.current = true; if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture(e.pointerId); return; }
    if (!e.buttons) return;
    const r = box.current.getBoundingClientRect();
    set((e.clientX - r.left) / r.width);
  };
  const key = (e) => {
    const d = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key];
    if (!d) return;
    touched.current = true;
    set((parseFloat(box.current.style.getPropertyValue('--x')) || 0.5) + d);
  };
  return (
    <div className="cmp" ref={box} onPointerDown={move} onPointerMove={move} onKeyDown={key} tabIndex={0} role="group" aria-label={t('pv.compare')}>
      <img src={after} alt={t('pv.after')} draggable="false" />
      <img className="cmp-b" src={before} alt={t('pv.before')} draggable="false" />
      <span className="cmp-l">{t('pv.before')}</span><span className="cmp-r">{t('pv.after')}</span>
      <i className="cmp-line"><b><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6.5 5 3 9l3.5 4M11.5 5 15 9l-3.5 4" /></svg></b></i>
    </div>
  );
}

const BARS = 44;
const waves = new Map();
/** The real shape of the sound. Flat bars when the file can't be read (another site without CORS). */
function waveOf(src) {
  if (!waves.has(src)) {
    waves.set(src, fetch(src).then((r) => r.arrayBuffer()).then(async (buf) => {
      const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const d = (await new Ctx(1, 1, 44100).decodeAudioData(buf)).getChannelData(0);
      const n = Math.floor(d.length / BARS);
      const out = Array.from({ length: BARS }, (_, i) => { let m = 0; for (let k = i * n; k < (i + 1) * n; k += 24) m = Math.max(m, Math.abs(d[k])); return m; });
      const top = Math.max(...out) || 1;
      return out.map((v) => 0.1 + 0.9 * (v / top));
    }).catch(() => null));
  }
  return waves.get(src);
}

let soundOn = false; // after the first tap on play, the next sounds start by themselves
export function Sound({ p, src, active = true, auto = false }) {
  const { t } = useT();
  const a = useRef(null);
  const box = useRef(null);
  const [on, setOn] = useState(false);
  const [wave, setWave] = useState(null);
  useEffect(() => { let ok = true; waveOf(src).then((w) => ok && setWave(w)); return () => { ok = false; }; }, [src]);
  useEffect(() => {
    const el = a.current;
    if (!active) { el.pause(); el.currentTime = 0; box.current.style.setProperty('--p', 0); } else if (auto && soundOn) el.play().catch(() => {});
  }, [active, auto]);
  useEffect(() => {
    if (!on) return undefined;
    let raf; const step = () => { const el = a.current; if (el?.duration) box.current.style.setProperty('--p', el.currentTime / el.duration); raf = requestAnimationFrame(step); };
    step();
    return () => cancelAnimationFrame(raf);
  }, [on]);
  const toggle = (e) => { e.stopPropagation(); tap(); const el = a.current; if (el.paused) { soundOn = true; el.play().catch(() => {}); } else { soundOn = false; el.pause(); } };
  const seek = (e) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect(); const el = a.current;
    if (!el.duration) return toggle(e);
    el.currentTime = ((e.clientX - r.left) / r.width) * el.duration;
    if (el.paused) { soundOn = true; el.play().catch(() => {}); }
    return undefined;
  };
  return (
    <div className={`snd ${on ? 'on' : ''}`} ref={box}>
      <Img src={thumbOf(p)} className="snd-cover" eager />
      <audio ref={a} src={src} loop preload="metadata" onPlay={() => setOn(true)} onPause={() => setOn(false)} />
      <div className="snd-row">
        <button type="button" className="snd-play" onClick={toggle} aria-pressed={on} aria-label={on ? t('pv.stop') : t('pv.listen')}>
          {on ? <Pause size={24} fill="currentColor" strokeWidth={0} /> : <Play size={24} fill="currentColor" strokeWidth={0} />}
        </button>
        <div className="snd-wave" onClick={seek} aria-hidden="true">
          {(wave || Array(BARS).fill(0.18)).map((h, i) => <i key={i} style={{ '--h': h, '--i': i / BARS }} />)}
        </div>
      </div>
    </div>
  );
}

let muted = true;
export function Clip({ src, poster, active = true }) {
  const { t } = useT();
  const v = useRef(null);
  const [off, setOff] = useState(false);
  const [mute, setMute] = useState(muted);
  useEffect(() => {
    const el = v.current;
    el.muted = muted; setMute(muted);
    if (active && !off) el.play().catch(() => {}); else el.pause();
  }, [active, off]);
  return (
    <div className="clip" onClick={() => setOff(!off)}>
      <video ref={v} src={src} poster={poster} muted={mute} loop playsInline preload="auto" />
      {off && <span className="clip-off"><Play size={30} fill="currentColor" strokeWidth={0} /></span>}
      <button type="button" className="clip-mute" aria-label={mute ? t('pv.unmute') : t('pv.mute')} onClick={(e) => { e.stopPropagation(); tap(); muted = !mute; v.current.muted = muted; setMute(muted); }}>
        {mute ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
    </div>
  );
}

/** The right way to try this pack. */
export function Try({ p, active = true, auto = true }) {
  const { lang } = useT();
  const v = useMemo(() => previewOf(p), [p]);
  if (v.kind === 'compare') return <Compare before={v.before} after={v.after} active={active} />;
  if (v.kind === 'video') return <Clip src={v.src} poster={thumbOf(p)} active={active} />;
  return (
    <div className="st-open">
      <Cloth src={thumbOf(p)} x={0.5} y={0.16} dim={1} force={1.25} />
      {v.kind === 'sound' ? <Sound p={p} src={v.src} active={active} auto={auto} /> : (
        <>
          <Img src={thumbOf(p)} className="st-cover" eager />
          <p className="st-desc">{text(p.description, lang)}</p>
          <div className="st-facts">{[p.format, p.file_size].filter(Boolean).map((f) => <span key={f}>{f}</span>)}</div>
        </>
      )}
    </div>
  );
}
