/* Which notifications and sounds a person wants. Everything is on by default. */
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import useS from '../../lib/useS';
import { NOTIF_DEFAULTS, saveNotifPrefs } from '../../api/v2Api';
import './v2.css';

export const PREF_GROUPS = [
  { title: 'push', keys: ['sales', 'messages', 'orders', 'follows', 'price_drops', 'updates', 'ideas'] },
  { title: 'sound', keys: ['sounds', 'live_sound'] },
  { title: 'email', keys: ['email_receipts', 'email_weekly'] },
];

export default function NotificationPrefs({ onSaved }) {
  const s = useS();
  const { profile, isMockMode, updateProfile } = useAuth();
  const [prefs, setPrefs] = useState({ ...NOTIF_DEFAULTS, ...(profile?.notif_prefs || {}) });
  const [saved, setSaved] = useState(false);
  const flip = async (k) => {
    const next = { ...prefs, [k]: !prefs[k] };
    setPrefs(next); setSaved(false);
    try {
      if (isMockMode) await updateProfile({ notif_prefs: next });
      else await saveNotifPrefs({ [k]: next[k] });
      setSaved(true); onSaved?.(next);
    } catch { setPrefs(prefs); }
  };
  return (
    <div className="notif-prefs">
      {PREF_GROUPS.map((g) => (
        <div key={g.title} className="v2-card" style={{ marginBottom: 14 }}>
          <h3 style={{ fontSize: 15, margin: '0 0 4px' }}>{s(`prefs.g.${g.title}`)}</h3>
          <div className="v2-toggle-list">
            {g.keys.map((k) => (
              <label key={k} className="v2-toggle-row">
                <span><b>{s(`prefs.k.${k}`)}</b><small>{s(`prefs.h.${k}`)}</small></span>
                <span className="v2-switch"><input type="checkbox" checked={prefs[k] !== false} onChange={() => flip(k)} /><span /></span>
              </label>
            ))}
          </div>
        </div>
      ))}
      <p className="v2-muted" style={{ fontSize: 12.5, minHeight: 18 }}>{saved ? s('prefs.saved') : s('prefs.note')}</p>
    </div>
  );
}
