import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Download, Heart, Loader2, Library as LibIcon } from 'lucide-react';
import { useApp } from '../lib/app';
import { useT } from '../lib/i18n';
import { callFn } from '../lib/supa';
import { fetchPurchases, useQuery } from '../lib/data';
import { openUrl, tap } from '../lib/native';
import { Empty, Row, Screen, Tile } from '../components/ui';

function DownloadBtn({ id }) {
  const { say } = useApp();
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="icon-btn soft" aria-label={t('p.download')} disabled={busy}
      onClick={async (e) => {
        e.stopPropagation(); tap('Medium'); setBusy(true);
        try { const { downloadUrl } = await callFn('generate-download-url', { productId: id }); await openUrl(downloadUrl); }
        catch (err) { say(err.message === 'demo' ? t('common.demo') : t('p.err')); } finally { setBusy(false); }
      }}>
      {busy ? <Loader2 size={19} className="spin" /> : <Download size={19} />}
    </button>
  );
}

export default function Library() {
  const nav = useNavigate();
  const { t, lang } = useT();
  const { user, favs } = useApp();
  const me = user?.id;
  const [tab, setTab] = useState('bought');
  const q = useQuery(`purchases:${me}`, () => fetchPurchases(me), { enabled: !!me });

  return (
    <Screen title={t('lib.title')} onRefresh={me ? q.reload : undefined}>
      <div className="seg big">
        <button type="button" className={tab === 'bought' ? 'on' : ''} onClick={() => { tap(); setTab('bought'); }}>{t('lib.bought')}{me && q.data?.length ? <i>{q.data.length}</i> : null}</button>
        <button type="button" className={tab === 'saved' ? 'on' : ''} onClick={() => { tap(); setTab('saved'); }}>{t('lib.saved')}{favs.length ? <i>{favs.length}</i> : null}</button>
      </div>

      {tab === 'bought' && (!me ? (
        <Empty icon={<LibIcon size={34} />} title={t('me.guest')} sub={t('lib.emptySub')} action={t('auth.login')} onAction={() => nav('/auth')} />
      ) : q.loading && !q.data ? (
        <div className="rows">{[0, 1, 2].map((i) => <div key={i} className="row sk-row"><div className="sk row-img" /><div className="grow"><div className="sk sk-line" /><div className="sk sk-line short" /></div></div>)}</div>
      ) : q.data?.length ? (
        <div className="rows">
          {q.data.map((b) => (
            <Row key={b.id} p={b.product}
              sub={t('lib.on', { d: new Date(b.purchased_at).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }) })}
              right={<DownloadBtn id={b.product_id} />} />
          ))}
        </div>
      ) : (
        <Empty icon={<LibIcon size={34} />} title={t('lib.empty')} sub={t('lib.emptySub')} action={t('lib.browse')} onAction={() => nav('/explore')} />
      ))}

      {tab === 'saved' && (favs.length
        ? <div className="grid">{favs.map((p) => <Tile key={p.id} p={p} />)}</div>
        : <Empty icon={<Heart size={34} />} title={t('lib.emptySaved')} sub={t('lib.emptySavedSub')} action={t('lib.browse')} onAction={() => nav('/explore')} />)}
    </Screen>
  );
}
