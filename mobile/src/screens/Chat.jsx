import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ChevronLeft, SendHorizontal, ChevronRight } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { supabase } from '../lib/supa';
import { fetchMessages, fetchProduct, markRead, peek, prime, sendMessage, text, thumbOf, useQuery } from '../lib/data';
import { goBack } from '../lib/back';
import { tap } from '../lib/native';
import { Avatar, Img, Price } from '../components/ui';

function dayLabel(d, t, lang) {
  const x = new Date(d); const n = new Date();
  const same = (a, b) => a.toDateString() === b.toDateString();
  if (same(x, n)) return t('in.today');
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if (same(x, y)) return t('in.yesterday');
  return x.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' });
}

export default function Chat() {
  const { partner, product } = useParams();
  const productId = product === 'general' ? null : product;
  const nav = useNavigate();
  const { t, lang } = useT();
  const { user, say } = useApp();
  const me = user?.id;
  const key = `msgs:${me}`;
  const q = useQuery(key, () => fetchMessages(me), { enabled: !!me });
  const pq = useQuery(`profile:${partner}`, async () => (await supabase.from('public_profiles').select('id,username,avatar_url').eq('id', partner).maybeSingle()).data);
  const prodQ = useQuery(`product:${productId}`, () => fetchProduct(productId), { enabled: !!productId });
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const end = useRef(null);
  const box = useRef(null);

  const msgs = useMemo(() => (q.data || []).filter((m) =>
    ((m.sender_id === me && m.receiver_id === partner) || (m.sender_id === partner && m.receiver_id === me))
    && (m.product_id || null) === productId), [q.data, me, partner, productId]);

  const unread = msgs.some((m) => m.receiver_id === me && !m.read_at);
  useEffect(() => {
    if (!me || !unread) return;
    markRead(me, partner, productId).then(() => {
      const cur = peek(key);
      if (cur) prime(key, cur.map((m) => (m.receiver_id === me && m.sender_id === partner && (m.product_id || null) === productId && !m.read_at ? { ...m, read_at: new Date().toISOString() } : m)));
    });
  }, [me, partner, productId, unread, key]);

  useLayoutEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  const send = async () => {
    const content = draft.trim();
    if (!content || sending) return;
    tap();
    setSending(true);
    setDraft('');
    const temp = { id: `tmp-${Date.now()}`, sender_id: me, receiver_id: partner, product_id: productId, content, created_at: new Date().toISOString(), pending: true };
    prime(key, [...(peek(key) || []), temp]);
    try {
      const saved = await sendMessage({ me, partnerId: partner, productId, content });
      prime(key, (peek(key) || []).map((m) => (m.id === temp.id ? saved : m)));
    } catch {
      prime(key, (peek(key) || []).filter((m) => m.id !== temp.id));
      setDraft(content);
      say(t('p.err'));
    } finally { setSending(false); }
  };

  const who = pq.data;
  const prod = prodQ.data;

  return (
    <div className="screen chat">
      <header className="bar is-scrolled chat-bar">
        <div className="bar-side"><button type="button" className="icon-btn" aria-label={t('common.back')} onClick={() => { tap(); goBack(nav); }}><ChevronLeft size={24} /></button></div>
        <button type="button" className="chat-who" onClick={() => nav(`/u/${partner}`)}>
          <Avatar src={who?.avatar_url} name={who?.username} size={34} />
          <b className="clamp1">{who?.username || '…'}</b>
        </button>
        <div className="bar-side right" />
      </header>

      {prod && (
        <button type="button" className="chat-prod" onClick={() => nav(`/p/${prod.id}`)}>
          <Img src={thumbOf(prod)} className="chat-prod-img" />
          <span className="grow"><small>{t('in.about')}</small><b className="clamp1">{text(prod.title, lang)}</b></span>
          <Price p={prod} />
          <ChevronRight size={18} className="muted" />
        </button>
      )}

      <div className="scroll chat-scroll" ref={box}>
        {!msgs.length && !q.loading && (
          <div className="chat-hello"><Avatar src={who?.avatar_url} name={who?.username} size={72} /><b>{who?.username}</b><p>{t('in.first')}</p></div>
        )}
        {msgs.map((m, i) => {
          const mine = m.sender_id === me;
          const day = new Date(m.created_at).toDateString();
          const prev = msgs[i - 1];
          const showDay = !prev || new Date(prev.created_at).toDateString() !== day;
          const next = msgs[i + 1];
          const tail = !next || next.sender_id !== m.sender_id || new Date(next.created_at).toDateString() !== day;
          return (
            <div key={m.id}>
              {showDay && <div className="chat-day">{dayLabel(m.created_at, t, lang)}</div>}
              <div className={`bubble-row ${mine ? 'mine' : ''}`}>
                <div className={`bubble ${tail ? 'tail' : ''} ${m.pending ? 'pending' : ''}`}>
                  {m.attachment_url && m.attachment_type?.startsWith('image') && <img src={m.attachment_url} alt="" className="bubble-img" />}
                  {m.attachment_url && !m.attachment_type?.startsWith('image') && <a href={m.attachment_url} target="_blank" rel="noreferrer">📎 fichier</a>}
                  {m.content && <span>{m.content}</span>}
                  <time>{new Date(m.created_at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}</time>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={end} style={{ height: 8 }} />
      </div>

      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea rows={1} value={draft} placeholder={t('in.write')} maxLength={2000}
          onChange={(e) => { setDraft(e.target.value); e.target.style.height = 'auto'; e.target.style.height = `${Math.min(120, e.target.scrollHeight)}px`; }}
          onFocus={() => setTimeout(() => end.current?.scrollIntoView({ block: 'end' }), 300)} />
        <button type="submit" className={`send ${draft.trim() ? 'on' : ''}`} aria-label="send" disabled={!draft.trim()}><SendHorizontal size={20} /></button>
      </form>
    </div>
  );
}
