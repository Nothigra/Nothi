/* Upload page extras: what's inside the ZIP (read in the browser), a file
   fingerprint (catches stolen re-uploads), version, what buyers need,
   before/after for LUTs, bundles, pay what you want, rights, and the listing score. */
import { useEffect, useState } from 'react';
import { FileArchive, Cpu, Layers, ShieldCheck, Gauge, Check, Circle, Tag } from 'lucide-react';
import useS from '../../lib/useS';
import { myProductsLite } from '../../api/v2Api';
import './v2.css';
import './UploadExtras.css';

// ── read the list of files of a ZIP without opening it (central directory) ──
export async function zipList(file) {
  if (!/\.zip$/i.test(file.name)) return [];
  const tailSize = Math.min(file.size, 66000 + 22);
  const tail = new DataView(await file.slice(file.size - tailSize).arrayBuffer());
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) { if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
  if (eocd < 0) return [];
  const count = tail.getUint16(eocd + 10, true);
  const cdSize = tail.getUint32(eocd + 12, true);
  const cdOffset = tail.getUint32(eocd + 16, true);
  if (cdOffset === 0xffffffff || cdSize > 8e6) return []; // zip64 or huge: skip
  const cd = new DataView(await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
  const dec = new TextDecoder();
  const out = [];
  let p = 0;
  for (let n = 0; n < count && p + 46 <= cd.byteLength; n++) {
    if (cd.getUint32(p, true) !== 0x02014b50) break;
    const size = cd.getUint32(p + 24, true);
    const nameLen = cd.getUint16(p + 28, true), extraLen = cd.getUint16(p + 30, true), commentLen = cd.getUint16(p + 32, true);
    const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen));
    if (!name.endsWith('/') && !/(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)/.test(name)) out.push({ name, size });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out.slice(0, 500);
}

// ── a quick fingerprint: size + first 4 MB + last 4 MB ──
export async function fingerprint(file) {
  const CH = 4 * 1024 * 1024;
  const head = await file.slice(0, CH).arrayBuffer();
  const tail = file.size > CH ? await file.slice(Math.max(CH, file.size - CH)).arrayBuffer() : new ArrayBuffer(0);
  const size = new TextEncoder().encode(String(file.size));
  const all = new Uint8Array(size.byteLength + head.byteLength + tail.byteLength);
  all.set(size, 0); all.set(new Uint8Array(head), size.byteLength); all.set(new Uint8Array(tail), size.byteLength + head.byteLength);
  const hash = await crypto.subtle.digest('SHA-256', all);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const EMPTY_EXTRAS = { version: '1.0', versionNotes: '', reqSoftware: '', reqPlugins: '', reqNotes: '', pwyw: false, bundleIds: [], before: '', after: '', rights: false, files: [], hash: null };

export function extrasPayload(x, { editing } = {}) {
  return {
    ...(editing ? {} : { version: x.version || '1.0' }),
    requirements: { ...(x.reqSoftware ? { software: x.reqSoftware } : {}), ...(x.reqPlugins ? { plugins: x.reqPlugins } : {}), ...(x.reqNotes ? { notes: x.reqNotes } : {}) },
    ...(x.files?.length ? { files_list: x.files } : {}),
    ...(x.hash ? { file_hash: x.hash } : {}),
    rights_confirmed_at: x.rights ? new Date().toISOString() : null,
    pay_what_you_want: !!x.pwyw,
    bundle_product_ids: x.bundleIds || [],
    compare_media: x.before && x.after ? { before: x.before, after: x.after } : null,
  };
}

export function qualityScore({ form, mediaCount, hasVideo, hasFile, extras }) {
  const checks = [
    ['title', form.title.trim().length >= 12],
    ['desc', form.description.trim().length >= 120],
    ['media', mediaCount >= 3],
    ['video', hasVideo],
    ['software', form.software.length > 0],
    ['needs', !!(extras.reqSoftware || extras.reqNotes)],
    ['files', hasFile || extras.files.length > 0],
    ['style', form.style.length > 0],
  ];
  const score = Math.round((checks.filter(([, ok]) => ok).length / checks.length) * 100);
  return { score, checks };
}

export default function UploadExtras({ value, onChange, productFile, form, mediaItems, editing, editingId }) {
  const s = useS();
  const x = value;
  const set = (patch) => onChange({ ...x, ...patch });
  const [reading, setReading] = useState(false);
  const [mine, setMine] = useState([]);
  useEffect(() => { myProductsLite().then((l) => setMine(l.filter((p) => p.id !== editingId))); }, [editingId]);
  useEffect(() => {
    if (!productFile) return;
    let off = false;
    setReading(true);
    Promise.all([zipList(productFile).catch(() => []), fingerprint(productFile).catch(() => null)])
      .then(([files, hash]) => { if (!off) onChange({ ...x, files, hash }); })
      .finally(() => !off && setReading(false));
    return () => { off = true; };
  }, [productFile]); // eslint-disable-line react-hooks/exhaustive-deps

  const media = mediaItems.filter((m) => m.url && !m.isUploading);
  const { score, checks } = qualityScore({ form, mediaCount: media.length, hasVideo: media.some((m) => m.type === 'video'), hasFile: !!productFile || editing, extras: x });
  const title = (t) => (typeof t === 'string' ? t : Object.values(t || {})[0] || '');

  return (
    <div className="upx">
      {/* listing score */}
      <div className="up-section upx-score">
        <div className="upx-score-head">
          <Gauge size={18} /> <h3>{s('upx.score')}</h3>
          <b className={score >= 75 ? 'good' : score >= 50 ? 'mid' : 'low'}>{score}/100</b>
        </div>
        <div className="upx-bar"><i style={{ width: `${score}%` }} /></div>
        <ul className="upx-checks">
          {checks.map(([k, ok]) => <li key={k} className={ok ? 'ok' : ''}>{ok ? <Check size={14} /> : <Circle size={14} />} {s(`upx.c.${k}`)}</li>)}
        </ul>
      </div>

      {/* what's inside + version */}
      <div className="up-section">
        <div className="upx-head"><FileArchive size={16} /><h3>{s('upx.inside')}</h3></div>
        {reading ? <p className="v2-muted">{s('upx.reading')}</p>
          : x.files.length > 0 ? (
            <details className="upx-files"><summary>{s('upx.filesFound', { n: x.files.length })}</summary>
              <ul>{x.files.slice(0, 60).map((f) => <li key={f.name}>{f.name}</li>)}</ul></details>
          ) : <p className="v2-muted">{s('upx.noZip')}</p>}
        <div className="v2-row" style={{ marginTop: 12 }}>
          <label className="v2-label">{s('upx.version')}<input className="v2-input" value={x.version} maxLength={20} onChange={(e) => set({ version: e.target.value })} /></label>
          {editing && <label className="v2-label">{s('upx.whatsNew')}<input className="v2-input" value={x.versionNotes} maxLength={2000} onChange={(e) => set({ versionNotes: e.target.value })} placeholder={s('upx.whatsNewPh')} /></label>}
        </div>
        {editing && <p className="v2-muted" style={{ fontSize: 12.5, marginTop: 6 }}>{s('upx.updateHint')}</p>}
      </div>

      {/* requirements */}
      <div className="up-section">
        <div className="upx-head"><Cpu size={16} /><h3>{s('upx.needs')}</h3></div>
        <div className="v2-row">
          <label className="v2-label">{s('product.reqSoftware')}<input className="v2-input" value={x.reqSoftware} onChange={(e) => set({ reqSoftware: e.target.value })} placeholder="After Effects 2023+" /></label>
          <label className="v2-label">{s('product.reqPlugins')}<input className="v2-input" value={x.reqPlugins} onChange={(e) => set({ reqPlugins: e.target.value })} placeholder={s('upx.pluginsPh')} /></label>
        </div>
        <label className="v2-label" style={{ marginTop: 10 }}>{s('product.reqNotes')}<input className="v2-input" value={x.reqNotes} onChange={(e) => set({ reqNotes: e.target.value })} placeholder={s('upx.notesPh')} /></label>
      </div>

      {/* before / after (LUTs, presets) */}
      {['luts', 'presets', 'color', 'effects'].includes(form.category) && (
        <div className="up-section">
          <div className="upx-head"><Layers size={16} /><h3>{s('upx.ba')}</h3></div>
          <div className="v2-row">
            <label className="v2-label">{s('product.before')}<select className="v2-select" value={x.before} onChange={(e) => set({ before: e.target.value })}><option value="">—</option>{media.filter((m) => m.type !== 'video').map((m, i) => <option key={m.url} value={m.url}>{s('upx.image', { n: i + 1 })}</option>)}</select></label>
            <label className="v2-label">{s('product.after')}<select className="v2-select" value={x.after} onChange={(e) => set({ after: e.target.value })}><option value="">—</option>{media.filter((m) => m.type !== 'video').map((m, i) => <option key={m.url} value={m.url}>{s('upx.image', { n: i + 1 })}</option>)}</select></label>
          </div>
        </div>
      )}

      {/* bundle + pay what you want */}
      <div className="up-section">
        <div className="upx-head"><Tag size={16} /><h3>{s('upx.selling')}</h3></div>
        <label className="v2-toggle-row">
          <span><b>{s('upx.pwyw')}</b><small>{s('upx.pwywHint')}</small></span>
          <span className="v2-switch"><input type="checkbox" checked={x.pwyw} onChange={(e) => set({ pwyw: e.target.checked })} /><span /></span>
        </label>
        {mine.length > 0 && (
          <details className="upx-bundle" open={x.bundleIds.length > 0}>
            <summary><b>{s('upx.bundle')}</b> <small>{s('upx.bundleHint')}</small></summary>
            <div className="upx-bundle-list">
              {mine.map((p) => (
                <label key={p.id}><input type="checkbox" checked={x.bundleIds.includes(p.id)}
                  onChange={(e) => set({ bundleIds: e.target.checked ? [...x.bundleIds, p.id] : x.bundleIds.filter((i) => i !== p.id) })} />
                  {title(p.title)} <small>{p.price} €</small></label>
              ))}
            </div>
          </details>
        )}
      </div>

      {/* rights */}
      <label className={`up-section upx-rights ${x.rights ? 'on' : ''}`}>
        <input type="checkbox" checked={x.rights} onChange={(e) => set({ rights: e.target.checked })} />
        <span><b><ShieldCheck size={16} /> {s('upx.rights')}</b><small>{s('upx.rightsHint')}</small></span>
      </label>
    </div>
  );
}
