import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { MessageCircle } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { ago, fetchMessages, text, thumbOf, toConversations, useQuery } from '../lib/data';
import { tap } from '../lib/native';
import { Avatar, Empty, Img, Screen } from '../components/ui';

export default function Inbox() {
  const nav = useNavigate();
  const { t, lang } = useT();
  const { user } = useApp();
  const me = user?.id;
  const q = useQuery(`msgs:${me}`, () => fetchMessages(me), { enabled: !!me });
  const convs = useMemo(() => (q.data && me ? toConversations(q.data, me) : []), [q.data, me]);

  return (
    <Screen back title={t('in.title')} onRefresh={me ? q.reload : undefined}>
      {!me ? (
        <Empty icon={<MessageCircle size={34} />} title={t('me.guest')} sub={t('in.emptySub')} action={t('auth.login')} onAction={() => nav('/auth')} />
      ) : q.loading && !q.data ? (
        <div className="rows">{[0, 1, 2, 3].map((i) => <div key={i} className="conv sk-row"><div className="sk round" style={{ width: 52, height: 52 }} /><div className="grow"><div className="sk sk-line" /><div className="sk sk-line short" /></div></div>)}</div>
      ) : convs.length ? (
        <div className="convs">
          {convs.map((c) => {
            const mine = c.last.sender_id === me;
            return (
              <button key={c.id} type="button" className={`conv ${c.unread ? 'unread' : ''}`}
                onClick={() => { tap(); nav(`/chat/${c.partnerId}/${c.productId || 'general'}`); }}>
                <span className="conv-av">
                  <Avatar src={c.partner?.avatar_url} name={c.partner?.username} size={52} />
                  {c.product && <Img src={thumbOf(c.product)} className="conv-prod" />}
                </span>
                <span className="conv-body">
                  <span className="conv-top"><b className="clamp1">{c.partner?.username || '—'}</b><small>{ago(c.last.created_at, lang)}</small></span>
                  {c.product && <small className="conv-about clamp1">{text(c.product.title, lang)}</small>}
                  <span className="conv-last clamp1">{mine ? t('in.you') : ''}{c.last.content || '📎'}</span>
                </span>
                {c.unread > 0 && <i className="dot">{c.unread}</i>}
              </button>
            );
          })}
        </div>
      ) : (
        <Empty icon={<MessageCircle size={34} />} title={t('in.empty')} sub={t('in.emptySub')} action={t('lib.browse')} onAction={() => nav('/explore')} />
      )}
    </Screen>
  );
}
