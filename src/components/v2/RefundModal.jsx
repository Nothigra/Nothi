import { useState } from 'react';
import Modal from './Modal';
import useS from '../../lib/useS';
import { requestRefund } from '../../api/v2Api';
import LivingCapy from '../capy/LivingCapy';

/* Refund: automatic during the withdrawal period (not downloaded yet),
   otherwise a request Nothi looks at (broken file, not like the preview). */
export default function RefundModal({ purchase, onClose, onDone }) {
  const s = useS();
  const canWithdraw = purchase.withdrawal_waived === false && !purchase.first_download_at
    && purchase.withdrawal_deadline && new Date(purchase.withdrawal_deadline) > new Date();
  const [reason, setReason] = useState(canWithdraw ? 'withdrawal' : 'broken');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const send = async () => {
    setBusy(true); setError('');
    try {
      const res = await requestRefund(purchase.id, reason, details);
      if (res?.error) throw new Error(res.error);
      setResult(res); onDone?.(res);
    } catch (e) {
      setError(s(`refund.err.${e.message}`) === `refund.err.${e.message}` ? s('refund.err.generic') : s(`refund.err.${e.message}`));
    } finally { setBusy(false); }
  };

  if (result) {
    return (
      <Modal title={s('refund.title')} onClose={onClose} footer={<button className="btn btn-primary" onClick={onClose}>{s('common.ok')}</button>}>
        <div className="v2-center">
          <LivingCapy mood={result.refunded ? 'happy' : 'idle'} size={72} />
          <p>{result.refunded ? s('refund.doneRefunded') : s('refund.doneRequested')}</p>
        </div>
      </Modal>
    );
  }
  const reasons = canWithdraw ? ['withdrawal', 'broken', 'not_as_described', 'other'] : ['broken', 'not_as_described', 'other'];
  return (
    <Modal title={s('refund.title')} onClose={onClose} footer={<>
      <button className="btn btn-outline" onClick={onClose}>{s('common.cancel')}</button>
      <button className="btn btn-primary" onClick={send} disabled={busy || (reason !== 'withdrawal' && details.trim().length < 10)}>
        {reason === 'withdrawal' ? s('refund.refundNow') : s('refund.send')}
      </button></>}>
      {!canWithdraw && <p className="v2-muted">{s('refund.afterDownload')}</p>}
      <div className="v2-radio-list">
        {reasons.map((r) => (
          <label key={r} className={reason === r ? 'on' : ''}>
            <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} />
            <span><b>{s(`refund.r.${r}`)}</b><small>{s(`refund.rh.${r}`)}</small></span>
          </label>
        ))}
      </div>
      {reason !== 'withdrawal' && (
        <textarea className="v2-textarea" rows={4} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)}
          placeholder={s('refund.detailsPh')} />
      )}
      {error && <p className="v2-error">{error}</p>}
    </Modal>
  );
}
