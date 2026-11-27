import { useEffect, useState } from 'react';
import { useInstallApp } from '../../lib/installApp';
import { useTranslation } from 'react-i18next';
import { X, Share, PlusSquare, Download } from 'lucide-react';
import './InstallApp.css';

const DISMISS_KEY = 'nothi-install-dismissed';

/** Sheet explaining the two taps on iPhone (Safari has no install button). */
export function IosInstallSheet({ onClose }) {
  const { t } = useTranslation();
  return (
    <div className="ia-scrim" onClick={onClose}>
      <div className="ia-sheet" role="dialog" aria-modal="true" aria-label={t('app.installTitle', 'Install the Nothi app')} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ia-x" onClick={onClose} aria-label={t('common.close', 'Close')}><X size={18} /></button>
        <img src="/app/icon-192.png" alt="" className="ia-icon" />
        <h3>{t('app.installTitle', 'Install the Nothi app')}</h3>
        <p>{t('app.iosIntro', 'Two taps in Safari and Nothi is on your home screen, full screen like an app.')}</p>
        <ol>
          <li><span className="ia-n">1</span>{t('app.ios1', 'Tap Share')}<Share size={18} className="ia-ic" /></li>
          <li><span className="ia-n">2</span>{t('app.ios2', 'Choose "Add to Home Screen"')}<PlusSquare size={18} className="ia-ic" /></li>
          <li><span className="ia-n">3</span>{t('app.ios3', 'Tap Add')}</li>
        </ol>
        <button type="button" className="btn btn-primary ia-ok" onClick={onClose}>{t('app.gotIt', 'Got it')}</button>
      </div>
    </div>
  );
}

/**
 * A small card on phones (once, a few seconds after arriving) offering to install the app.
 * Never shown inside the installed app, and not again once closed.
 */
export default function InstallApp() {
  const { t } = useTranslation();
  const { canInstall, ios, install } = useInstallApp();
  const [show, setShow] = useState(false);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    let dismissed = false;
    try { dismissed = localStorage.getItem(DISMISS_KEY) === '1'; } catch { /* ignore */ }
    const phone = matchMedia('(max-width: 899px)').matches;
    if (dismissed || !phone) return undefined;
    const id = setTimeout(() => setShow(true), 8000);
    return () => clearTimeout(id);
  }, []);

  const close = () => {
    setShow(false);
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* ignore */ }
  };
  const go = async () => {
    const r = await install();
    if (r === 'ios') setSheet(true);
    close();
  };

  return (
    <>
      {show && canInstall && (
        <div className="ia-card" role="dialog" aria-label={t('app.installTitle', 'Install the Nothi app')}>
          <img src="/app/icon-192.png" alt="" className="ia-card-ic" />
          <div className="ia-card-t">
            <b>{t('app.cardTitle', 'Nothi on your home screen')}</b>
            <small>{t('app.cardText', 'Opens full screen, faster, like an app.')}</small>
          </div>
          <button type="button" className="btn btn-primary btn-sm ia-card-go" onClick={go}>
            {ios ? t('app.how', 'How?') : <><Download size={15} />{t('app.install', 'Install')}</>}
          </button>
          <button type="button" className="ia-card-x" onClick={close} aria-label={t('common.close', 'Close')}><X size={16} /></button>
        </div>
      )}
      {sheet && <IosInstallSheet onClose={() => setSheet(false)} />}
    </>
  );
}
