/* The monthly editing contest: one theme, everyone posts an edit, the community votes. */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Trophy, ChevronUp, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useS from '../../lib/useS';
import LivingCapy from '../../components/capy/LivingCapy';
import { currentContest, enterContest, voteContest, videoPlatform } from '../../api/v2Api';
import './v2pages.css';

export default function ContestPage() {
  const s = useS();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [c, setC] = useState(undefined);
  const [url, setUrl] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => currentContest().then(setC);
  useEffect(() => { load(); }, []);
  if (c === undefined) return <div className="v2page container"><div className="skeleton" style={{ height: 260, borderRadius: 24 }} /></div>;
  const daysLeft = c ? Math.max(0, Math.ceil((new Date(c.ends_at) - Date.now()) / 86400000)) : 0;
  return (
    <div className="v2page container">
      <header className="v2page-head"><div>
        <span className="v2page-kicker"><Trophy size={14} /> {s('contest.kicker')}</span>
        <h1>{c ? c.title : s('contest.none')}</h1>
        <p>{c ? c.theme : s('contest.noneText')}</p>
      </div><LivingCapy mood={c ? 'happy' : 'sleep'} size={80} /></header>
      {c && (<>
        <div className="contest-strip">
          <div><span>{s('contest.left')}</span><b>{s('contest.days', { n: daysLeft })}</b></div>
          <div><span>{s('contest.prize')}</span><b>{c.prize}</b></div>
          <div><span>{s('contest.entries')}</span><b>{c.entries.length}</b></div>
        </div>
        <div className="v2-card contest-enter">
          <b>{s('contest.enterTitle')}</b>
          <div className="idea-reply">
            <input className="v2-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.tiktok.com/@toi/video/…" />
            <button className="btn btn-primary btn-sm" disabled={!videoPlatform(url)} onClick={async () => {
              if (!isAuthenticated) { navigate('/login'); return; }
              try { await enterContest(c.id, url.trim()); setUrl(''); setMsg(s('contest.entered')); load(); } catch { setMsg(s('contest.already')); }
            }}><Send size={15} /></button>
          </div>
          {msg && <p className="v2-muted">{msg}</p>}
        </div>
        {c.entries.length === 0 ? <div className="v2-empty"><h3>{s('contest.first')}</h3></div> : (
          <div className="ideas-list">
            {c.entries.map((e, i) => (
              <div key={e.id} className="idea-row">
                <button className="idea-vote" onClick={() => (isAuthenticated ? voteContest(c.id, e.id).then(load) : navigate('/login'))}><ChevronUp size={18} /><b>{e.vote_count}</b></button>
                <div className="idea-main"><h3>#{i + 1} · @{e.username}</h3><a href={e.video_url} target="_blank" rel="noreferrer">{e.video_url}</a></div>
              </div>
            ))}
          </div>
        )}
      </>)}
    </div>
  );
}
