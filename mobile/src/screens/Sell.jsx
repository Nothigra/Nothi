/* Seller space, all inside the app: assets, services, orders, promo codes, payouts, shop.
   Only payments (and Stripe's own bank pages) open in the browser. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import {
  Package, Plus, Briefcase, Ticket, Wallet, Store, BarChart3, ChevronRight, ImagePlus, FileUp, Trash2, Send,
  CheckCircle2, Clock, Upload, RotateCcw, Flag, Play, ExternalLink, Link2, Eye, EyeOff, Star,
} from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { openUrl, tap } from '../lib/native';
import { CATEGORIES, SOFTWARE, thumbOf, money } from '../lib/data';
import * as S from '../lib/sell';
import { Empty, Img, Screen, Sheet } from '../components/ui';

const eur = (c, lang) => new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR' }).format((c || 0) / 100);
const title = (x, lang) => (typeof x === 'string' ? x : x?.[lang] || x?.en || x?.fr || '');

function Row({ icon: Icon, label, sub, onClick, right, to }) {
  const nav = useNavigate();
  return (
    <button type="button" className="item" onClick={() => { tap(); if (to) nav(to); else onClick?.(); }}>
      {Icon && <span className="item-ic"><Icon size={19} /></span>}
      <span className="item-l"><b>{label}</b>{sub && <small>{sub}</small>}</span>
      {right ?? <ChevronRight size={18} className="muted" />}
    </button>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="fld">
      <span className="fld-l">{label}</span>
      {children}
      {hint && <small className="fld-h">{hint}</small>}
    </label>
  );
}

function Multi({ items, value, onChange, label = (x) => x }) {
  return (
    <div className="pick">
      {items.map((x) => {
        const on = value.includes(x);
        return <button key={x} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => { tap(); onChange(on ? value.filter((v) => v !== x) : [...value, x]); }}>{label(x)}</button>;
      })}
    </div>
  );
}

function One({ items, value, onChange, label = (x) => x }) {
  return (
    <div className="pick">
      {items.map((x) => <button key={x} type="button" className={`chip ${value === x ? 'on' : ''}`} aria-pressed={value === x} onClick={() => { tap(); onChange(x); }}>{label(x)}</button>)}
    </div>
  );
}

/* ── Open my shop (asked once, before the first asset or service) ── */
export function useShopGate() {
  const [status, setStatus] = useState(null);
  useEffect(() => { S.sellerStatus().then(setStatus); }, []);
  return [status, setStatus];
}
function OpenShopSheet({ open, onClose, onDone }) {
  const { t } = useT();
  const { say } = useApp();
  const [f, setF] = useState({ legalName: '', country: (navigator.language.split('-')[1] || 'FR').toUpperCase(), birthdate: '', guardianName: '', guardianEmail: '' });
  const [busy, setBusy] = useState(false);
  const age = f.birthdate ? Math.floor((Date.now() - new Date(f.birthdate)) / 31557600000) : null;
  const minor = age !== null && age < 18;
  const go = async () => {
    if (!f.legalName.trim() || !f.birthdate || (minor && (!f.guardianName || !f.guardianEmail))) { say(t('se.fill')); return; }
    setBusy(true);
    try { const r = await S.openShop(f); onDone(r?.minor ? 'waiting_guardian' : 'ready'); say(r?.minor ? t('se.shopWait') : t('se.shopOk')); }
    catch (e) { say(e.message === 'too_young' ? t('se.tooYoung') : t('p.err')); }
    finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={onClose} title={t('se.openShop')} footer={<button type="button" className="btn primary block" disabled={busy} onClick={go}>{t('se.openShopGo')}</button>}>
      <p className="muted sheet-p">{t('se.openShopText')}</p>
      <div className="form">
        <Field label={t('se.legalName')}><input value={f.legalName} onChange={(e) => setF({ ...f, legalName: e.target.value })} autoComplete="name" /></Field>
        <Field label={t('se.country')}><input value={f.country} maxLength={2} onChange={(e) => setF({ ...f, country: e.target.value.toUpperCase() })} /></Field>
        <Field label={t('se.birth')}><input type="date" value={f.birthdate} onChange={(e) => setF({ ...f, birthdate: e.target.value })} /></Field>
        {minor && (<>
          <p className="muted sheet-p">{t('se.minor')}</p>
          <Field label={t('se.gName')}><input value={f.guardianName} onChange={(e) => setF({ ...f, guardianName: e.target.value })} /></Field>
          <Field label={t('se.gEmail')}><input type="email" value={f.guardianEmail} onChange={(e) => setF({ ...f, guardianEmail: e.target.value })} /></Field>
        </>)}
      </div>
    </Sheet>
  );
}

/* ── Seller hub: money + stats + every tool ── */
export function SellerTools() {
  const { t, lang } = useT();
  const [e, setE] = useState(null);
  const [fun, setFun] = useState(null);
  useEffect(() => { S.earnings().then(setE).catch(() => setE({})); S.funnel().then(setFun); }, []);
  return (<>
    <div className="se-money">
      <div><small>{t('se.earned')}</small><b>{e ? eur(e.netCents, lang) : '–'}</b></div>
      <div><small>{t('se.pending')}</small><b>{e ? eur(e.pendingCents, lang) : '–'}</b></div>
      <div><small>{t('se.paid')}</small><b>{e ? eur(e.transferredCents, lang) : '–'}</b></div>
    </div>
    <h4 className="group-h">{t('se.manage')}</h4>
    <div className="group">
      <Row icon={Plus} label={t('se.publish')} sub={t('se.publishSub')} to="/seller/asset/new" />
      <Row icon={Package} label={t('se.assets')} to="/seller/assets" />
      <Row icon={Briefcase} label={t('se.services')} to="/seller/services" />
      <Row icon={Clock} label={t('se.ordersIn')} to="/orders?role=selling" />
      <Row icon={Ticket} label={t('se.promo')} to="/seller/promo" />
      <Row icon={Wallet} label={t('se.payouts')} sub={e ? t('se.toCome', { v: eur(e.pendingCents, lang) }) : null} to="/seller/payouts" />
      <Row icon={Store} label={t('se.shop')} to="/seller/shop" />
    </div>
    <h4 className="group-h">{t('se.funnel')}</h4>
    {fun?.length ? (
      <div className="group">
        {fun.map((r) => {
          const rate = r.views ? Math.round((r.sales / r.views) * 1000) / 10 : 0;
          return (
            <div key={r.product_id} className="item static se-fun">
              <span className="item-ic"><BarChart3 size={18} /></span>
              <span className="item-l"><b className="clamp1">{title(r.title, lang)}</b>
                <small>{t('se.funLine', { v: r.views, c: r.cart_adds, s: r.sales })}</small>
                <i className="se-bar"><i style={{ width: `${Math.min(100, (r.cart_adds / Math.max(1, r.views)) * 400)}%` }} /></i>
              </span>
              <b className="se-rate">{rate}%</b>
            </div>
          );
        })}
      </div>
    ) : <p className="muted pad">{fun ? t('se.funNone') : '…'}</p>}
  </>);
}

/* ── My assets ── */
export function MyAssets() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const [rows, setRows] = useState(null);
  const load = () => S.myProducts().then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  return (
    <Screen title={t('se.assets')} back onRefresh={load}
      right={<button type="button" className="icon-btn" aria-label={t('se.publish')} onClick={() => { tap(); nav('/seller/asset/new'); }}><Plus size={22} /></button>}>
      {rows && !rows.length ? <Empty icon={<Package size={32} />} title={t('se.noAssets')} sub={t('se.noAssetsSub')} action={t('se.publish')} onAction={() => nav('/seller/asset/new')} /> : (
        <div className="group">
          {(rows || []).map((p) => (
            <button key={p.id} type="button" className="item se-asset" onClick={() => { tap(); nav(`/seller/asset/${p.id}`); }}>
              <Img src={thumbOf(p)} className="se-thumb" />
              <span className="item-l"><b className="clamp1">{title(p.title, lang)}</b>
                <small>{money(p.sale_price ?? p.price)} · {t('se.sales', { n: p.sales_count || 0 })}</small>
                <small className={`st st-${p.status}`}>{t(`se.st.${p.status}`)}</small>
              </span>
              <ChevronRight size={18} className="muted" />
            </button>
          ))}
        </div>
      )}
    </Screen>
  );
}

/* ── Publish / edit an asset ── */
const EXT = '.zip,.rar,.7z,.aep,.aet,.prproj,.mogrt,.drp,.drfx,.setting,.comp,.blend,.c4d,.fcpxml,.motn,.veg,.capcut,.ffx,.prfpset,.xmp,.lrtemplate,.dng,.atn,.abr,.cube,.3dl,.look,.lut,.csp,.wav,.mp3,.aiff,.aif,.flac,.ogg,.m4a,.mp4,.mov,.webm,.png,.jpg,.jpeg,.gif,.webp,.psd,.svg,.exr,.otf,.ttf,.aex,.pdf';
export function AssetEdit() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const { t, lang } = useT();
  const nav = useNavigate();
  const { say } = useApp();
  const [status, setStatus] = useShopGate();
  const [shopOpen, setShopOpen] = useState(false);
  const [f, setF] = useState({ title: '', description: '', category: 'transitions', software: [], price: '', sale: '', media: [], rights: false, version: '1.0' });
  const [orig, setOrig] = useState(null);
  const [file, setFile] = useState(null);
  const [up, setUp] = useState(null);
  const [mediaBusy, setMediaBusy] = useState(0);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null); const mediaRef = useRef(null);
  useEffect(() => {
    if (isNew) return;
    S.getMyProduct(id).then((p) => {
      if (!p) return;
      setOrig(p);
      setF({ title: title(p.title, lang), description: title(p.description, lang), category: p.category || 'transitions', software: p.software || [], price: String(p.price ?? ''), sale: p.sale_price != null ? String(p.sale_price) : '', media: p.media || [], rights: true, version: p.version || '1.0' });
    });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const addMedia = async (files) => {
    for (const file0 of [...files].slice(0, 6 - f.media.length)) {
      setMediaBusy((n) => n + 1);
      try {
        const url = await S.uploadMedia(file0);
        const video = (file0.type || '').startsWith('video/');
        setF((x) => ({ ...x, media: [...x.media, { type: video ? 'video' : 'image', url, order: x.media.length }] }));
      } catch { say(t('se.upErr')); }
      finally { setMediaBusy((n) => n - 1); }
    }
  };
  const price = parseFloat(f.price) || 0;
  const sale = f.sale === '' ? null : parseFloat(f.sale);
  const saleBad = sale !== null && (Number.isNaN(sale) || sale < 0.5 || sale >= price);
  const ready = f.title.trim().length >= 3 && f.category && f.software.length && (price === 0 || price >= 0.5) && !saleBad && (isNew ? file && f.rights : true) && f.media.length;
  const save = async () => {
    if (status !== 'ready') { setShopOpen(true); return; }
    if (!ready) { say(t('se.fill')); return; }
    setBusy(true); setUp(file ? 0 : null);
    try {
      const fields = {
        title: f.title.trim(), description: f.description.trim(), category: f.category, software: f.software, price,
        sale_price: sale, media: f.media.map((m, i) => ({ ...m, order: i })),
        ...(isNew ? { version: f.version || '1.0', rights_confirmed_at: new Date().toISOString() } : {}),
      };
      await S.saveProduct({ id: isNew ? null : id, fields, file, onProgress: setUp });
      tap('Heavy'); say(isNew ? t('se.published') : t('se.saved')); nav('/seller/assets', { replace: true });
    } catch (e) { say(e.message === 'limit' ? t('se.limit') : t('p.err')); }
    finally { setBusy(false); setUp(null); }
  };
  const toggleLive = async () => {
    const next = orig.status === 'published' ? 'draft' : 'published';
    try { await S.setProductStatus(id, next); setOrig({ ...orig, status: next }); say(next === 'published' ? t('se.nowLive') : t('se.nowHidden')); } catch { say(t('p.err')); }
  };
  return (
    <Screen title={isNew ? t('se.publish') : t('se.editAsset')} back>
      {status && status !== 'ready' && (
        <button type="button" className="se-gate" onClick={() => setShopOpen(true)}>
          <Store size={20} /><span><b>{status === 'waiting_guardian' ? t('se.shopWait') : t('se.openShop')}</b><small>{t('se.openShopWhy')}</small></span><ChevronRight size={18} />
        </button>
      )}
      <div className="form pad">
        <div className="fld">
          <span className="fld-l">{t('se.media')}</span>
          <div className="se-media">
            {f.media.map((m, i) => (
              <div key={m.url} className="se-m">
                {m.type === 'video' ? <video src={m.url} muted playsInline /> : <img src={m.url} alt="" />}
                {i === 0 && <i className="se-cover">{t('se.cover')}</i>}
                <button type="button" aria-label={t('se.remove')} onClick={() => setF((x) => ({ ...x, media: x.media.filter((_, j) => j !== i) }))}><Trash2 size={14} /></button>
              </div>
            ))}
            {f.media.length < 6 && (
              <button type="button" className="se-m add" onClick={() => mediaRef.current?.click()} disabled={mediaBusy > 0}>
                {mediaBusy ? <span className="spin-dot" /> : <ImagePlus size={22} />}<small>{t('se.addMedia')}</small>
              </button>
            )}
            <input ref={mediaRef} type="file" accept="image/*,video/mp4,video/webm" multiple hidden onChange={(e) => { addMedia(e.target.files); e.target.value = ''; }} />
          </div>
          <small className="fld-h">{t('se.mediaHint')}</small>
        </div>
        <Field label={t('se.title')}><input value={f.title} onChange={set('title')} maxLength={80} placeholder={t('se.titlePh')} /></Field>
        <Field label={t('se.desc')}><textarea rows={5} value={f.description} onChange={set('description')} placeholder={t('se.descPh')} /></Field>
        <div className="fld"><span className="fld-l">{t('se.category')}</span><One items={CATEGORIES} value={f.category} onChange={set('category')} label={(c) => t(`cat.${c}`)} /></div>
        <div className="fld"><span className="fld-l">{t('se.software')}</span><Multi items={SOFTWARE} value={f.software} onChange={set('software')} /></div>
        <div className="fld-2">
          <Field label={t('se.price')} hint={t('se.priceHint')}><input inputMode="decimal" value={f.price} onChange={set('price')} placeholder="0" /></Field>
          <Field label={t('se.sale')} hint={saleBad ? t('se.saleBad') : t('se.saleHint')}><input inputMode="decimal" value={f.sale} onChange={set('sale')} placeholder="—" /></Field>
        </div>
        <div className="fld">
          <span className="fld-l">{t('se.file')}</span>
          <button type="button" className={`se-file ${file ? 'on' : ''}`} onClick={() => fileRef.current?.click()}>
            <FileUp size={20} />
            <span><b>{file ? file.name : (!isNew && orig?.file_path ? t('se.fileKeep') : t('se.fileChoose'))}</b><small>{file ? `${(file.size / 1e6).toFixed(1)} MB` : t('se.fileHint')}</small></span>
          </button>
          <input ref={fileRef} type="file" accept={EXT} hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
          {up !== null && <i className="se-prog"><i style={{ width: `${up}%` }} /></i>}
        </div>
        {isNew && (
          <label className="se-check"><input type="checkbox" checked={f.rights} onChange={(e) => setF({ ...f, rights: e.target.checked })} /><span>{t('se.rights')}</span></label>
        )}
      </div>
      <div className="se-actions">
        <button type="button" className="btn primary block" disabled={busy || mediaBusy > 0} onClick={save}>
          {busy ? (up !== null ? t('se.uploading', { n: up }) : '…') : isNew ? t('se.publishGo') : t('se.save')}
        </button>
        {!isNew && orig && (
          <div className="se-row2">
            <button type="button" className="btn ghost grow" onClick={toggleLive}>{orig.status === 'published' ? <><EyeOff size={17} />{t('se.hide')}</> : <><Eye size={17} />{t('se.show')}</>}</button>
            <button type="button" className="btn ghost grow" onClick={() => nav(`/p/${id}`)}><Eye size={17} />{t('se.view')}</button>
          </div>
        )}
      </div>
      <OpenShopSheet open={shopOpen} onClose={() => setShopOpen(false)} onDone={(s) => { setStatus(s); setShopOpen(false); }} />
    </Screen>
  );
}

/* ── My services ── */
export function MyServices() {
  const { t } = useT();
  const nav = useNavigate();
  const [rows, setRows] = useState(null);
  const load = () => S.myServices().then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  return (
    <Screen title={t('se.services')} back onRefresh={load}
      right={<button type="button" className="icon-btn" aria-label={t('se.newService')} onClick={() => { tap(); nav('/seller/service/new'); }}><Plus size={22} /></button>}>
      {rows && !rows.length ? <Empty icon={<Briefcase size={32} />} title={t('se.noServices')} sub={t('se.noServicesSub')} action={t('se.newService')} onAction={() => nav('/seller/service/new')} /> : (
        <div className="group">
          {(rows || []).map((s) => (
            <Row key={s.id} icon={Briefcase} label={s.title} to={`/seller/service/${s.id}`}
              sub={<>{t('h.from')} {Math.min(...(s.packages || []).map((p) => Number(p.price)).concat([Infinity])) === Infinity ? '—' : `${Math.min(...s.packages.map((p) => Number(p.price)))} €`} · <span className={`st st-${s.status}`}>{t(`se.st.${s.status}`)}</span></>} />
          ))}
        </div>
      )}
    </Screen>
  );
}
const EMPTY_PKG = { name: '', price: '', delivery_days: '3', revisions: '1', description: '' };
export function ServiceEdit() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const { t } = useT();
  const nav = useNavigate();
  const { say } = useApp();
  const [status, setStatus] = useShopGate();
  const [shopOpen, setShopOpen] = useState(false);
  const [s, setS] = useState({ title: '', description: '', category: 'editing', status: 'published' });
  const [pk, setPk] = useState([{ ...EMPTY_PKG, name: t('se.pkg1') }]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (isNew) return;
    S.myServices().then((rows) => {
      const x = rows.find((r) => r.id === id);
      if (!x) return;
      setS({ id: x.id, title: x.title, description: x.description || '', category: x.category || 'editing', status: x.status || 'draft' });
      setPk((x.packages || []).map((p) => ({ name: p.name, price: String(p.price), delivery_days: String(p.delivery_days), revisions: String(p.revisions ?? 1), description: p.description || '' })));
    });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const okPk = pk.every((p) => p.name.trim() && Number(p.price) >= 5 && Number(p.delivery_days) >= 1);
  const save = async () => {
    if (status !== 'ready') { setShopOpen(true); return; }
    if (s.title.trim().length < 8 || !okPk) { say(t('se.fillSvc')); return; }
    setBusy(true);
    try { await S.saveService(s, pk); tap('Heavy'); say(t('se.saved')); nav('/seller/services', { replace: true }); } catch { say(t('p.err')); } finally { setBusy(false); }
  };
  const del = async () => { if (!window.confirm(t('se.delSure'))) return; try { await S.deleteService(id); nav('/seller/services', { replace: true }); } catch { say(t('p.err')); } };
  const setP = (i, k) => (e) => setPk((l) => l.map((p, j) => (j === i ? { ...p, [k]: e.target.value } : p)));
  return (
    <Screen title={isNew ? t('se.newService') : t('se.editService')} back>
      <div className="form pad">
        <Field label={t('se.svcTitle')}><input value={s.title} onChange={(e) => setS({ ...s, title: e.target.value })} maxLength={90} placeholder={t('se.svcTitlePh')} /></Field>
        <Field label={t('se.desc')}><textarea rows={4} value={s.description} onChange={(e) => setS({ ...s, description: e.target.value })} /></Field>
        <div className="fld"><span className="fld-l">{t('se.category')}</span><One items={S.SERVICE_CATEGORIES} value={s.category} onChange={(v) => setS({ ...s, category: v })} label={(c) => t(`se.sc.${c}`)} /></div>
        {pk.map((p, i) => (
          <div key={i} className="se-pkg">
            <div className="se-pkg-h"><b>{t('se.pkg', { n: i + 1 })}</b>{pk.length > 1 && <button type="button" className="icon-btn xs" aria-label={t('se.remove')} onClick={() => setPk((l) => l.filter((_, j) => j !== i))}><Trash2 size={15} /></button>}</div>
            <Field label={t('se.pkgName')}><input value={p.name} onChange={setP(i, 'name')} maxLength={30} /></Field>
            <div className="fld-3">
              <Field label={t('se.pkgPrice')}><input inputMode="decimal" value={p.price} onChange={setP(i, 'price')} /></Field>
              <Field label={t('se.pkgDays')}><input inputMode="numeric" value={p.delivery_days} onChange={setP(i, 'delivery_days')} /></Field>
              <Field label={t('se.pkgRev')}><input inputMode="numeric" value={p.revisions} onChange={setP(i, 'revisions')} /></Field>
            </div>
            <Field label={t('se.pkgWhat')}><input value={p.description} onChange={setP(i, 'description')} maxLength={120} /></Field>
          </div>
        ))}
        {pk.length < 3 && <button type="button" className="btn soft block" onClick={() => setPk((l) => [...l, { ...EMPTY_PKG, name: t(`se.pkg${l.length + 1}`) }])}><Plus size={17} />{t('se.addPkg')}</button>}
        <label className="se-check"><input type="checkbox" checked={s.status === 'published'} onChange={(e) => setS({ ...s, status: e.target.checked ? 'published' : 'draft' })} /><span>{t('se.svcLive')}</span></label>
      </div>
      <div className="se-actions">
        <button type="button" className="btn primary block" disabled={busy} onClick={save}>{t('se.save')}</button>
        {!isNew && <button type="button" className="btn ghost block danger-t" onClick={del}><Trash2 size={17} />{t('se.delete')}</button>}
      </div>
      <OpenShopSheet open={shopOpen} onClose={() => setShopOpen(false)} onDone={(x) => { setStatus(x); setShopOpen(false); }} />
    </Screen>
  );
}

/* ── Promo codes ── */
export function Promo() {
  const { t, lang } = useT();
  const { say } = useApp();
  const [rows, setRows] = useState(null);
  const [prods, setProds] = useState([]);
  const [open, setOpen] = useState(false);
  const [c, setC] = useState({ code: '', percent_off: '20', max_uses: '', expires_at: '', product_id: '' });
  const load = () => S.listCoupons().then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); S.myProducts().then(setProds).catch(() => {}); }, []);
  const save = async () => {
    if (!/^[A-Za-z0-9]{3,24}$/.test(c.code) || !(Number(c.percent_off) >= 5 && Number(c.percent_off) <= 90)) { say(t('se.codeBad')); return; }
    try { await S.saveCoupon({ ...c, expires_at: c.expires_at ? new Date(`${c.expires_at}T23:59:59`).toISOString() : null }); setOpen(false); setC({ code: '', percent_off: '20', max_uses: '', expires_at: '', product_id: '' }); load(); tap('Heavy'); }
    catch (e) { say(/duplicate|unique/i.test(e.message) ? t('se.codeTaken') : t('p.err')); }
  };
  const flip = async (x) => { try { await S.saveCoupon({ ...x, active: !x.active }); load(); } catch { say(t('p.err')); } };
  const del = async (x) => { if (!window.confirm(t('se.delSure'))) return; try { await S.deleteCoupon(x.id); load(); } catch { say(t('p.err')); } };
  return (
    <Screen title={t('se.promo')} back onRefresh={load}
      right={<button type="button" className="icon-btn" aria-label={t('se.newCode')} onClick={() => { tap(); setOpen(true); }}><Plus size={22} /></button>}>
      <p className="muted pad">{t('se.promoText')}</p>
      {rows && !rows.length ? <Empty icon={<Ticket size={32} />} title={t('se.noCodes')} action={t('se.newCode')} onAction={() => setOpen(true)} /> : (
        <div className="group">
          {(rows || []).map((x) => (
            <div key={x.id} className="item static se-code">
              <span className="item-ic"><Ticket size={18} /></span>
              <span className="item-l"><b className="mono">{x.code} · −{x.percent_off}%</b>
                <small>{t('se.used', { n: x.used_count || 0 })}{x.max_uses ? ` / ${x.max_uses}` : ''}{x.expires_at ? ` · ${t('se.until', { d: new Date(x.expires_at).toLocaleDateString(lang) })}` : ''}</small>
              </span>
              <span className={`switch ${x.active ? 'on' : ''}`} onClick={() => flip(x)} role="switch" aria-checked={x.active}><i /></span>
              <button type="button" className="icon-btn xs" aria-label={t('se.delete')} onClick={() => del(x)}><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={t('se.newCode')} footer={<button type="button" className="btn primary block" onClick={save}>{t('se.create')}</button>}>
        <div className="form">
          <Field label={t('se.code')} hint={t('se.codeHint')}><input value={c.code} onChange={(e) => setC({ ...c, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} maxLength={24} autoCapitalize="characters" /></Field>
          <div className="fld-2">
            <Field label={t('se.percent')}><input inputMode="numeric" value={c.percent_off} onChange={(e) => setC({ ...c, percent_off: e.target.value })} /></Field>
            <Field label={t('se.maxUses')}><input inputMode="numeric" value={c.max_uses} onChange={(e) => setC({ ...c, max_uses: e.target.value })} placeholder="∞" /></Field>
          </div>
          <Field label={t('se.ends')}><input type="date" value={c.expires_at} onChange={(e) => setC({ ...c, expires_at: e.target.value })} /></Field>
          <div className="fld"><span className="fld-l">{t('se.for')}</span>
            <One items={['', ...prods.map((p) => p.id)]} value={c.product_id} onChange={(v) => setC({ ...c, product_id: v })} label={(v) => (v ? title(prods.find((p) => p.id === v)?.title, lang) : t('se.allAssets'))} />
          </div>
        </div>
      </Sheet>
    </Screen>
  );
}

/* ── Payouts ── */
export function Payouts() {
  const { t, lang } = useT();
  const { say } = useApp();
  const [e, setE] = useState(null);
  const [p, setP] = useState(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => { S.earnings().then(setE).catch(() => {}); const x = await S.payoutSettings(); setP(x); setEmail(x.paypal_email || ''); };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const method = p?.method || 'stripe';
  const choose = async (m) => { tap(); setP({ ...p, method: m }); try { await S.savePayout({ method: m }); } catch { say(t('p.err')); } };
  const saveEmail = async () => { try { await S.savePayout({ email }); say(t('se.saved')); } catch (err) { say(err.message === 'bad_email' ? t('se.badEmail') : t('p.err')); } };
  const withdraw = async () => {
    setBusy(true);
    try {
      const r = await S.requestPayout(method);
      if (r?.demo) say(t('se.demoPay'));
      else if (r?.settled > 0 || r?.transferred > 0) { say(t('se.sent')); load(); }
      else if (r?.below_minimum) say(t('se.belowMin'));
      else if (r?.not_ready) say(t('se.stripeNotReady'));
      else if (r?.held_cents > 0) say(t('se.held', { d: new Date(r.next_release_at).toLocaleDateString(lang) }));
      else say(t('se.nothing'));
    } catch (err) { say(/no_paypal_email/.test(err.message) ? t('se.addPaypal') : t('p.err')); }
    finally { setBusy(false); }
  };
  const stripe = async () => { try { const { url } = await S.stripeLink(p?.stripe_account && p?.stripe_ready); await openUrl(url); } catch { say(t('p.err')); } };
  return (
    <Screen title={t('se.payouts')} back onRefresh={load}>
      <div className="se-money">
        <div><small>{t('se.pending')}</small><b>{e ? eur(e.pendingCents, lang) : '–'}</b></div>
        <div><small>{t('se.paid')}</small><b>{e ? eur(e.transferredCents, lang) : '–'}</b></div>
      </div>
      <h4 className="group-h">{t('se.method')}</h4>
      <div className="group pad">
        <div className="seg">
          {['stripe', 'paypal'].map((m) => <button key={m} type="button" className={method === m ? 'on' : ''} onClick={() => choose(m)}>{m === 'stripe' ? t('se.bank') : 'PayPal'}</button>)}
        </div>
        {method === 'paypal' ? (
          <div className="form">
            <Field label={t('se.paypalEmail')} hint={t('se.paypalHint')}><input type="email" value={email} onChange={(ev) => setEmail(ev.target.value)} autoCapitalize="none" /></Field>
            <button type="button" className="btn ghost block" onClick={saveEmail}>{t('se.save')}</button>
          </div>
        ) : (
          <button type="button" className="item se-stripe" onClick={stripe}>
            <span className="item-ic">{p?.stripe_ready ? <CheckCircle2 size={19} /> : <Wallet size={19} />}</span>
            <span className="item-l"><b>{p?.stripe_ready ? t('se.bankOk') : t('se.bankSet')}</b><small>{t('se.bankHint')}</small></span>
            <ExternalLink size={16} className="muted" />
          </button>
        )}
      </div>
      <div className="se-actions"><button type="button" className="btn primary block" disabled={busy || !e?.pendingCents} onClick={withdraw}>{t('se.withdraw')}</button>
        <p className="muted small-c">{t('se.holdNote')}</p></div>
    </Screen>
  );
}

/* ── My shop page ── */
export function ShopEdit() {
  const { t } = useT();
  const { say, profile } = useApp();
  const nav = useNavigate();
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const pic = useRef(null);
  useEffect(() => { S.getShop().then(setS).catch(() => setS({ name: '', bio: '', links: [] })); }, []);
  if (!s) return <Screen title={t('se.shop')} back><p className="muted pad">…</p></Screen>;
  const save = async () => { setBusy(true); try { await S.saveShop({ ...s, links: s.links.filter((l) => l.url) }); say(t('se.saved')); tap('Heavy'); } catch { say(t('p.err')); } finally { setBusy(false); } };
  const setL = (i, v) => setS({ ...s, links: s.links.map((l, j) => (j === i ? { ...l, url: v, platform: /tiktok/.test(v) ? 'tiktok' : /youtu/.test(v) ? 'youtube' : /instagram/.test(v) ? 'instagram' : /x\.com|twitter/.test(v) ? 'x' : 'website' } : l)) });
  return (
    <Screen title={t('se.shop')} back right={profile?.id && <button type="button" className="icon-btn" aria-label={t('se.view')} onClick={() => nav(`/u/${profile.id}`)}><Eye size={20} /></button>}>
      <div className="form pad">
        <div className="se-avatar">
          <button type="button" onClick={() => pic.current?.click()} aria-label={t('se.photo')}>
            {s.avatar_url ? <img src={s.avatar_url} alt="" /> : <Store size={28} />}
            <i><ImagePlus size={14} /></i>
          </button>
          <input ref={pic} type="file" accept="image/*" hidden onChange={async (ev) => { const f0 = ev.target.files?.[0]; if (!f0) return; try { const url = await S.uploadMedia(f0); setS((x) => ({ ...x, avatar_url: url })); } catch { say(t('se.upErr')); } }} />
        </div>
        <Field label={t('se.shopName')}><input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value.replace(/[<>]/g, '') })} maxLength={30} /></Field>
        <Field label={t('se.bio')}><textarea rows={4} value={s.bio} onChange={(e) => setS({ ...s, bio: e.target.value })} maxLength={200} /></Field>
        <div className="fld"><span className="fld-l">{t('se.links')}</span>
          {s.links.map((l, i) => (
            <div key={i} className="se-link"><Link2 size={16} /><input value={l.url} inputMode="url" autoCapitalize="none" placeholder="https://tiktok.com/@toi" onChange={(e) => setL(i, e.target.value)} />
              <button type="button" className="icon-btn xs" aria-label={t('se.remove')} onClick={() => setS({ ...s, links: s.links.filter((_, j) => j !== i) })}><Trash2 size={15} /></button></div>
          ))}
          {s.links.length < 6 && <button type="button" className="btn soft sm" onClick={() => setS({ ...s, links: [...s.links, { platform: 'tiktok', url: '' }] })}><Plus size={15} />{t('se.addLink')}</button>}
        </div>
      </div>
      <div className="se-actions"><button type="button" className="btn primary block" disabled={busy} onClick={save}>{t('se.save')}</button></div>
    </Screen>
  );
}

/* ── Orders list (bought + sold) ── */
export function OrdersList() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get('role') || 'buying');
  const [rows, setRows] = useState(null);
  const load = () => S.listOrders().then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  const list = (rows || []).filter((o) => o.role === role);
  return (
    <Screen title={t('o.title')} back onRefresh={load}>
      <div className="seg big">
        {['buying', 'selling'].map((r) => <button key={r} type="button" className={role === r ? 'on' : ''} onClick={() => { tap(); setRole(r); }}>{t(`o.${r}`)}<i>{(rows || []).filter((o) => o.role === r).length}</i></button>)}
      </div>
      {rows && !list.length ? <Empty icon={<Briefcase size={32} />} title={t('o.empty')} sub={role === 'buying' ? t('o.emptySub') : t('se.noSold')} action={role === 'buying' ? t('tab.home') : t('se.services')} onAction={() => nav(role === 'buying' ? '/' : '/seller/services')} /> : (
        <div className="group">
          {list.map((o) => (
            <button key={o.id} type="button" className="item" onClick={() => { tap(); nav(`/order/${o.id}`); }}>
              <span className="item-l"><b className="clamp1">{o.title}</b><small>@{(role === 'buying' ? o.seller_username : o.buyer_username) || '…'} · {o.package_name} · {eur(o.price_cents, lang)}</small></span>
              <small className={`st st-${o.status}`}>{t(`o.st.${o.status}`)}</small>
            </button>
          ))}
        </div>
      )}
    </Screen>
  );
}

/* ── One order: the conversation, delivery, revision, validation ── */
const EV_IC = { created: Send, paid: CheckCircle2, started: Play, delivery: Upload, revision: RotateCcw, accepted: CheckCircle2, dispute: Flag, auto_completed: CheckCircle2, message: null };
export function Order() {
  const { id } = useParams();
  const { t, lang } = useT();
  const { say } = useApp();
  const [d, setD] = useState(null);
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [mode, setMode] = useState('message');
  const endRef = useRef(null);
  const load = () => S.getOrder(id).then(setD);
  useEffect(() => { load(); return S.subscribeOrder(id, () => load()); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [d?.events?.length]);
  if (!d) return <Screen title="…" back><p className="muted pad">…</p></Screen>;
  const o = d.order;
  if (!o) return <Screen title={t('o.title')} back><Empty title={t('p.notFound')} /></Screen>;
  const seller = o.seller_id === d.me;
  const other = seller ? o.buyer_username : o.seller_username;
  const act = async (action, body = null, url = null) => {
    try { await S.orderAction(id, action, body, url, url ? url.split('/').pop() : null); tap('Medium'); setText(''); setLink(''); setMode('message'); load(); }
    catch (e) { say(e.message === 'no_revisions_left' ? t('se.noRev') : t('p.err')); }
  };
  const send = () => {
    if (mode === 'deliver') { if (!link.trim() && !text.trim()) return; act('deliver', text.trim() || null, link.trim() || null); return; }
    if (mode === 'revision') { if (!text.trim()) return; act('revision', text.trim()); return; }
    if (text.trim()) act('message', text.trim());
  };
  const canStart = seller && o.status === 'paid';
  const canDeliver = seller && ['paid', 'in_progress', 'revision_requested'].includes(o.status);
  const canAccept = !seller && o.status === 'delivered';
  const canRev = !seller && o.status === 'delivered' && (o.revisions_used || 0) < (o.revisions_allowed || 0);
  const open = !['completed', 'refunded', 'cancelled'].includes(o.status);
  return (
    <Screen title={`@${other || '…'}`} back className="order-screen">
      <div className="ord-head">
        <b className="clamp2">{o.title}</b>
        <small>{o.package_name} · {eur(o.price_cents, lang)} · <span className={`st st-${o.status}`}>{t(`o.st.${o.status}`)}</span></small>
        {o.due_at && open && <small className="muted">{t('se.due', { d: new Date(o.due_at).toLocaleDateString(lang, { day: 'numeric', month: 'long' }) })}</small>}
      </div>
      <div className="ord-feed">
        {d.events.map((ev) => {
          const mine = ev.actor_id === d.me;
          const Ic = EV_IC[ev.kind];
          if (Ic && ev.kind !== 'delivery') {
            return <div key={ev.id} className="ord-sys"><Ic size={14} />{t(`se.ev.${ev.kind}`)}{ev.body ? ` — ${ev.body}` : ''}</div>;
          }
          return (
            <div key={ev.id} className={`ord-msg ${mine ? 'me' : ''} ${ev.kind === 'delivery' ? 'deliv' : ''}`}>
              {ev.kind === 'delivery' && <span className="ord-tag"><Upload size={13} />{t('se.ev.delivery')}</span>}
              {ev.body && <p>{ev.body}</p>}
              {ev.attachment_url && <button type="button" className="ord-file" onClick={() => openUrl(ev.attachment_url)}><Link2 size={14} />{ev.attachment_name || t('se.openLink')}</button>}
              <time>{new Date(ev.created_at).toLocaleString(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      {(canStart || canAccept || canRev || canDeliver) && (
        <div className="ord-acts">
          {canStart && <button type="button" className="btn soft sm" onClick={() => act('start')}><Play size={15} />{t('se.start')}</button>}
          {canDeliver && <button type="button" className={`btn sm ${mode === 'deliver' ? 'primary' : 'soft'}`} onClick={() => setMode(mode === 'deliver' ? 'message' : 'deliver')}><Upload size={15} />{t('se.deliver')}</button>}
          {canAccept && <button type="button" className="btn primary sm" onClick={() => act('accept')}><CheckCircle2 size={15} />{t('se.accept')}</button>}
          {canRev && <button type="button" className={`btn sm ${mode === 'revision' ? 'primary' : 'soft'}`} onClick={() => setMode(mode === 'revision' ? 'message' : 'revision')}><RotateCcw size={15} />{t('se.revision', { n: (o.revisions_allowed || 0) - (o.revisions_used || 0) })}</button>}
          {!seller && ['delivered', 'in_progress', 'revision_requested'].includes(o.status) && <button type="button" className="btn ghost sm" onClick={() => { if (window.confirm(t('se.disputeSure'))) act('dispute', null); }}><Flag size={15} />{t('se.dispute')}</button>}
        </div>
      )}
      {open && (
        <form className="composer ord-comp" onSubmit={(e) => { e.preventDefault(); send(); }}>
          {mode === 'deliver' && <input className="ord-link" value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoCapitalize="none" placeholder={t('se.linkPh')} />}
          <div className="ord-row">
            <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === 'deliver' ? t('se.deliverPh') : mode === 'revision' ? t('se.revPh') : t('se.msgPh')} />
            <button type="submit" className={`send ${text.trim() || link.trim() ? 'on' : ''}`} aria-label={t('se.send')}><Send size={18} /></button>
          </div>
        </form>
      )}
    </Screen>
  );
}

/* ── A service, for buyers: packages, brief, pay in the browser ── */
export function ServiceView() {
  const { id } = useParams();
  const { t } = useT();
  const nav = useNavigate();
  const { user, say } = useApp();
  const [s, setS] = useState(null);
  const [pick, setPick] = useState(0);
  const [brief, setBrief] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { S.getService(id).then(setS); }, [id]);
  const pkg = useMemo(() => s?.packages?.[pick], [s, pick]);
  if (!s) return <Screen title="…" back><p className="muted pad">…</p></Screen>;
  const order = async () => {
    if (!user) { nav('/auth'); return; }
    if (brief.trim().length < 10) { say(t('se.briefShort')); return; }
    setBusy(true);
    try { const r = await S.orderService(pkg.id, brief.trim()); if (r?.demo) say(t('se.demoPay')); else if (r?.url) { await openUrl(r.url); say(t('se.payBack')); } }
    catch (e) { say(/own_service/.test(e.message) ? t('se.ownSvc') : t('p.err')); }
    finally { setBusy(false); }
  };
  return (
    <Screen title={s.title} back>
      <div className="svc-top pad">
        <h2>{s.title}</h2>
        <p className="muted">@{s.seller_username}{s.rating ? <> · <Star size={13} className="star" /> {Number(s.rating).toFixed(1)} ({s.reviews_count})</> : null}</p>
        {s.description && <p className="svc-desc">{s.description}</p>}
      </div>
      <div className="seg big">
        {(s.packages || []).map((p, i) => <button key={p.id || i} type="button" className={pick === i ? 'on' : ''} onClick={() => { tap(); setPick(i); }}>{p.name}</button>)}
      </div>
      {pkg && (
        <div className="group pad svc-pkg">
          <div className="svc-price"><b>{Number(pkg.price)} €</b><small>{t('se.pkgLine', { d: pkg.delivery_days, r: pkg.revisions })}</small></div>
          {pkg.description && <p>{pkg.description}</p>}
          <Field label={t('se.brief')} hint={t('se.briefHint')}><textarea rows={4} value={brief} onChange={(e) => setBrief(e.target.value)} /></Field>
        </div>
      )}
      <div className="se-actions">
        <button type="button" className="btn primary block" disabled={busy || !pkg} onClick={order}>{t('se.orderPay', { p: pkg ? `${Number(pkg.price)} €` : '' })}<ExternalLink size={16} /></button>
        <p className="muted small-c">{t('se.payNote')}</p>
      </div>
    </Screen>
  );
}
