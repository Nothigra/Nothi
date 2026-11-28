import { useState } from 'react';
import Modal from './Modal';
import useS from '../../lib/useS';
import { addProductVideo, videoPlatform } from '../../api/v2Api';
import LivingCapy from '../capy/LivingCapy';

/* "Made with this pack": a buyer shares the TikTok / YouTube / Instagram edit they made. */
export default function ShareEditModal({ productId, onClose, onAdded }) {
  const s = useS();
  const [url, setUrl] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const ok = !!videoPlatform(url) && /^https:\/\//.test(url);
  const send = async () => {
    setError('');
    try { await addProductVideo(productId, url.trim()); setDone(true); onAdded?.(); }
    catch { setError(s('share.err')); }
  };
  return (
    <Modal title={s('share.title')} onClose={onClose} footer={done
      ? <button className="btn btn-primary" onClick={onClose}>{s('common.ok')}</button>
      : <><button className="btn btn-outline" onClick={onClose}>{s('common.cancel')}</button>
          <button className="btn btn-primary" disabled={!ok} onClick={send}>{s('share.send')}</button></>}>
      {done ? (
        <div className="v2-center"><LivingCapy mood="happy" size={72} /><p>{s('share.done')}</p></div>
      ) : (
        <>
          <p className="v2-muted">{s('share.desc')}</p>
          <input className="v2-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.tiktok.com/@toi/video/…" />
          {error && <p className="v2-error">{error}</p>}
        </>
      )}
    </Modal>
  );
}
