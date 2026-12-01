import { useState, useRef, useEffect } from 'react';
import './CustomColorPicker.css';
import tx from '../../lib/tx';

/* colour picker: saturation / brightness square, hue bar and a hex field.
   Works with mouse, pen and touch, and updates live while dragging. */

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return { r: 0, g: 0, b: 0 };
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function hexToHsv(hex) {
  const { r, g, b } = hexToRgb(hex);
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  let h = 0;
  if (d) {
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

function hsvToHex({ h, s, v }) {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  let r, g, b;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export default function CustomColorPicker({ color, onChange, onDragStart }) {
  const [hsv, setHsv] = useState(() => hexToHsv(color || '#000000'));
  const [text, setText] = useState((color || '#000000').toUpperCase());
  const areaRef = useRef(null);
  const hueRef = useRef(null);
  const [own, setOwn] = useState((color || '').toUpperCase());
  const raf = useRef(0);
  const hsvRef = useRef(hsv);
  useEffect(() => { hsvRef.current = hsv; }, [hsv]);

  // follow the colour when it changes from outside (palette, other field)
  const [seen, setSeen] = useState(color);
  if (color !== seen) {
    setSeen(color);
    if ((color || '').toUpperCase() !== own) {
      setHsv(hexToHsv(color || '#000000'));
      setText((color || '#000000').toUpperCase());
    }
  }

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const emit = (next) => {
    setHsv(next);
    const hex = hsvToHex(next);
    hsvRef.current = next;
    setText(hex);
    setOwn(hex);
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => onChange && onChange(hex));
  };

  const startDrag = (e, el, read) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    if (onDragStart) onDragStart();
    el.setPointerCapture?.(e.pointerId);
    const move = (ev) => {
      const r = el.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
      const y = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
      read(x, y);
    };
    move(e);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const onArea = (e) => startDrag(e, areaRef.current, (x, y) => emit({ h: hsvRef.current.h, s: x, v: 1 - y }));
  const onHue = (e) => startDrag(e, hueRef.current, (x) => emit({ ...hsvRef.current, h: Math.min(359.9, x * 360) }));

  const onText = (e) => {
    let v = e.target.value.toUpperCase().replace(/[^#0-9A-F]/g, '');
    if (!v.startsWith('#')) v = '#' + v;
    v = v.slice(0, 7);
    setText(v);
    if (/^#[0-9A-F]{6}$/.test(v)) {
      setHsv(hexToHsv(v));
      setOwn(v);
      if (onDragStart) onDragStart();
      if (onChange) onChange(v);
    }
  };

  const current = hsvToHex(hsv);
  return (
    <div className="custom-color-picker">
      <div
        className="sl-area"
        ref={areaRef}
        onPointerDown={onArea}
        style={{ background: `hsl(${hsv.h}, 100%, 50%)` }}
      >
        <div className="sl-gradient-white"></div>
        <div className="sl-gradient-black"></div>
        <div className="sl-thumb" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: current }} />
      </div>

      <div className="hue-slider" ref={hueRef} onPointerDown={onHue}>
        <div className="hue-thumb" style={{ left: `${(hsv.h / 360) * 100}%`, background: `hsl(${hsv.h}, 100%, 50%)` }} />
      </div>

      <label className="ccp-hex">
        <span className="ccp-sw" style={{ background: current }} />
        <input value={text} onChange={onText} spellCheck={false} aria-label={tx('Hex colour')} maxLength={7} />
      </label>
    </div>
  );
}
