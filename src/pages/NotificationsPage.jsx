import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Bell, ShoppingBag, Heart, Package, Lightbulb, Briefcase, Store, UserPlus, RefreshCw, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import useS from '../lib/useS';
import LivingCapy from '../components/capy/LivingCapy';
import { listNotifications, markNotificationsRead, subscribeNotifications } from '../api/v2Api';
import { notifText } from '../components/v2/notifText';
import './NotificationsPage.css';
import './v2/v2pages.css';

const ICONS = { sales: ShoppingBag, price_drops: Heart, follows: UserPlus, updates: RefreshCw, ideas: Lightbulb, orders: Briefcase, shop: Store };

export default function NotificationsPage() {
  const s = useS();
  const { profile } = useAuth();
  const [rows, setRows] = useState(null);
  useEffect(() => {
    listNotifications().then(setRows);
    return subscribeNotifications(profile?.id, (n) => setRows((l) => [n, ...(l || [])]));
  }, [profile?.id]);
  const unread = (rows || []).filter((n) => !n.read_at).length;
  const markAll = async () => { await markNotificationsRead(); setRows((l) => l.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() }))); };
  const rtf = new Intl.RelativeTimeFormat(s.lang, { numeric: 'auto' });
  const when = (d) => { const m = (Date.now() - new Date(d)) / 60000; return m < 60 ? rtf.format(-Math.max(1, Math.round(m)), 'minute') : m < 1440 ? rtf.format(-Math.round(m / 60), 'hour') : rtf.format(-Math.round(m / 1440), 'day'); };
  return (
    <div className="container py-2xl max-w-3xl">
      <div className="flex justify-between items-center mb-2xl" style={{ gap: 12, flexWrap: 'wrap' }}>
        <h1 className="page-title flex items-center gap-md"><Bell size={28} /> {s('notif.title')}</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to="/dashboard/settings?tab=notifications" className="btn btn-outline btn-sm"><Settings size={15} /> {s('notif.choose')}</Link>
          {unread > 0 && <button className="btn btn-outline btn-sm" onClick={markAll}>{s('notif.markAll')}</button>}
        </div>
      </div>
      {rows === null ? <div className="skeleton" style={{ height: 200, borderRadius: 18 }} />
        : rows.length === 0 ? <div className="v2-empty"><LivingCapy mood="sleep" size={84} /><h3>{s('notif.emptyTitle')}</h3><p>{s('notif.emptyText')}</p></div>
          : (
            <div className="notifications-list flex flex-col gap-md">
              {rows.map((n) => {
                const Icon = ICONS[n.category] || Package;
                const { text, link } = notifText(n, s.lang);
                return (
                  <Link key={n.id} to={link} className={`notification-card glass-card ${!n.read_at ? 'unread' : ''}`}
                    onClick={() => !n.read_at && markNotificationsRead([n.id])}>
                    {!n.read_at && <div className="unread-indicator" />}
                    <div className="notif-icon-wrapper"><Icon size={20} /></div>
                    <div className="notif-content flex-1">
                      <p className="text-sm" style={{ margin: 0, color: 'var(--color-text-primary)' }}>{text}</p>
                      <span className="text-xs text-muted">{when(n.created_at)}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
    </div>
  );
}
