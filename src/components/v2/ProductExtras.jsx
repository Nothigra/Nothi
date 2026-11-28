/* Product page extras: what's in the ZIP, what you need, versions & updates,
   LUT before/after, sound preview with a waveform, and edits made with the pack. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { FileArchive, Cpu, History, Play, Pause, Film, Plus, Tag } from 'lucide-react';
import useS from '../../lib/useS';
import { listVersions, listProductVideos } from '../../api/v2Api';
import ShareEditModal from './ShareEditModal';
import './ProductExtras.css';

const human = (n) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n > 1e3 ? `${Math.round(n / 1e3)} KB` : `${n} B`);

export function PriceHistoryNote({ product }) {
  const s = useS();
  const ref = Number(product.reference_price);
  if (!product.salePrice || !ref) return null;
  return <p className="pex-ref">{s('product.refPrice', { price: new Intl.NumberFormat(s.lang, { style: 'currency', currency: 'EUR' }).format(ref) })}</p>;
}

export function PayWhatYouWant({ product, value, onChange }) {
  const s = useS();
  if (!product.pay_what_you_want) return null;
  const min = Number(product.salePrice ?? product.price);
  return (
    <div className="pex-pwyw">
      <Tag size={15} />
      <span>{s('product.pwyw', { min: new Intl.NumberFormat(s.lang, { style: 'currency', currency: 'EUR' }).format(min) })}</span>
      <input type="number" min={min} step="1" value={value ?? ''} placeholder={String(min)}
        onChange={(e) => onChange(e.target.value === '' ? null : Math.max(min, Number(e.target.value)))} aria-label={s('product.pwywLabel')} />
      <b>€</b>
    </div>
  );
}

function Waveform({ src }) {
  const [peaks, setPeaks] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audio = useRef(null);
  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const buf = await (await fetch(src)).arrayBuffer();
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx(); const data = (await ctx.decodeAudioData(buf)).getChannelData(0); ctx.close();
        const N = 90; const step = Math.floor(data.length / N); const out = [];
        for (let i = 0; i < N; i++) { let m = 0; for (let j = i * step; j < (i + 1) * step; j += 32) m = Math.max(m, Math.abs(data[j])); out.push(m); }
        const max = Math.max(...out) || 1;
        if (!off) setPeaks(out.map((v) => v / max));
      } catch {
        // couldn't read the file (other site): a calm placeholder shape
        if (!off) setPeaks(Array.from({ length: 90 }, (_, i) => 0.25 + 0.6 * Math.abs(Math.sin(i * 0.37) * Math.cos(i * 0.11))));
      }
    })();
    return () => { off = true; };
  }, [src]);
  const toggle = () => { const a = audio.current; if (!a) return; if (a.paused) { a.play(); setPlaying(true); } else { a.pause(); setPlaying(false); } };
  const seek = (e) => { const a = audio.current; if (!a?.duration) return; const r = e.currentTarget.getBoundingClientRect(); a.currentTime = ((e.clientX - r.left) / r.width) * a.duration; };
  return (
    <div className="pex-wave">
      <button type="button" className="pex-wave-play" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
      <div className="pex-wave-bars" onClick={seek} role="slider" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} tabIndex={0}>
        {(peaks || Array(90).fill(0.15)).map((p, i) => <i key={i} style={{ height: `${Math.max(8, p * 100)}%` }} className={i / 90 < progress ? 'on' : ''} />)}
      </div>
      <audio ref={audio} src={src} preload="none" onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))} onEnded={() => { setPlaying(false); setProgress(0); }} />
    </div>
  );
}

function BeforeAfter({ before, after }) {
  const s = useS();
  const [x, setX] = useState(50);
  return (
    <div className="pex-ba" style={{ '--x': `${x}%` }}>
      <img src={before} alt={s('product.before')} />
      <img src={after} alt={s('product.after')} className="pex-ba-after" />
      <span className="pex-ba-line" />
      <span className="pex-ba-tag l">{s('product.before')}</span><span className="pex-ba-tag r">{s('product.after')}</span>
      <input type="range" min={0} max={100} value={x} onChange={(e) => setX(Number(e.target.value))} aria-label={s('product.compare')} />
    </div>
  );
}

export default function ProductExtras({ product }) {
  const s = useS();
  const [versions, setVersions] = useState([]);
  useEffect(() => { if (product?.id) listVersions(product.id).then(setVersions); }, [product?.id]);
  const files = Array.isArray(product.files_list) ? product.files_list : [];
  const req = product.requirements || {};
  const audioSrc = useMemo(() => {
    const m = (product.media || []).find((x) => /^audio\//.test(x?.type || '') || /\.(mp3|wav|ogg|m4a)(\?|$)/i.test(x?.url || ''));
    return m?.url || null;
  }, [product.media]);
  const cmp = product.compare_media;
  const hasReq = req.software || req.plugins || req.notes;
  if (!files.length && !hasReq && !versions.length && !audioSrc && !(cmp?.before && cmp?.after)) return null;
  return (
    <div className="pex">
      {audioSrc && <div className="pex-block"><h4><Play size={16} /> {s('product.listen')}</h4><Waveform src={audioSrc} /></div>}
      {cmp?.before && cmp?.after && <div className="pex-block"><h4>{s('product.compare')}</h4><BeforeAfter before={cmp.before} after={cmp.after} /></div>}
      {hasReq && (
        <div className="pex-block"><h4><Cpu size={16} /> {s('product.needs')}</h4>
          <dl className="pex-dl">
            {req.software && <><dt>{s('product.reqSoftware')}</dt><dd>{req.software}</dd></>}
            {req.plugins && <><dt>{s('product.reqPlugins')}</dt><dd>{req.plugins}</dd></>}
            {req.notes && <><dt>{s('product.reqNotes')}</dt><dd>{req.notes}</dd></>}
          </dl>
        </div>
      )}
      {files.length > 0 && (
        <details className="pex-block pex-files" open={files.length <= 8}>
          <summary><h4><FileArchive size={16} /> {s('product.inZip', { n: files.length })}</h4></summary>
          <ul>{files.slice(0, 200).map((f, i) => <li key={i}><span>{f.name || f}</span>{f.size ? <small>{human(f.size)}</small> : null}</li>)}</ul>
        </details>
      )}
      {versions.length > 0 && (
        <div className="pex-block"><h4><History size={16} /> {s('product.versions')}</h4>
          <ul className="pex-versions">
            {versions.map((v) => <li key={v.version}><b>v{v.version}</b><span>{new Date(v.created_at).toLocaleDateString(s.lang, { day: 'numeric', month: 'short', year: 'numeric' })}</span><p>{v.notes}</p></li>)}
          </ul>
          <p className="pex-free-up">{s('product.freeUpdates')}</p>
        </div>
      )}
    </div>
  );
}

export function MadeWithPack({ productId, canShare }) {
  const s = useS();
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const load = () => listProductVideos(productId).then(setRows);
  useEffect(() => { load(); }, [productId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows.length && !canShare) return null;
  const embed = (v) => {
    const yt = v.url.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{6,})/);
    if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
    const tt = v.url.match(/video\/(\d+)/);
    if (tt) return `https://www.tiktok.com/embed/v2/${tt[1]}`;
    return null;
  };
  return (
    <section className="pex-made">
      <div className="pex-made-head">
        <h2 className="section-title"><Film size={20} /> {s('product.madeWith')}</h2>
        {canShare && <button className="btn btn-outline btn-sm" onClick={() => setOpen(true)}><Plus size={15} /> {s('product.addEdit')}</button>}
      </div>
      {rows.length === 0 ? <p className="v2-muted">{s('product.madeWithEmpty')}</p> : (
        <div className="pex-made-grid">
          {rows.map((v) => (
            <div key={v.id} className="pex-made-item">
              {embed(v) ? <iframe src={embed(v)} title={`@${v.username}`} loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen sandbox="allow-scripts allow-same-origin allow-popups allow-presentation" />
                : <a href={v.url} target="_blank" rel="noreferrer">{v.url}</a>}
              <span>@{v.username || '…'}</span>
            </div>
          ))}
        </div>
      )}
      {open && <ShareEditModal productId={productId} onClose={() => setOpen(false)} onAdded={load} />}
    </section>
  );
}
