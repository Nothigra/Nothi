/* Ideas: everyone suggests improvements, the community votes, the best rise. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ChevronUp, MessageCircle, Plus, Lightbulb, Send, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useS from '../../lib/useS';
import LivingCapy from '../../components/capy/LivingCapy';
import Modal from '../../components/v2/Modal';
import { capySay } from '../../components/capy/CapyToastHost';
import {
  listIdeas, myIdeaVotes, voteIdea, createIdea, findSimilarIdeas, listIdeaComments, addIdeaComment,
  setIdeaStatus, amIAdmin, IDEA_CATEGORIES, IDEA_STATUSES,
} from '../../api/v2Api';
import './v2pages.css';

const timeAgo = (d, lang) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (s < 3600) return rtf.format(-Math.max(1, Math.round(s / 60)), 'minute');
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  return rtf.format(-Math.round(s / 86400), 'day');
};

function VoteButton({ idea, voted, onVote }) {
  return (
    <button type="button" className={`idea-vote ${voted ? 'on' : ''}`} onClick={(e) => { e.stopPropagation(); onVote(idea); }}
      aria-pressed={voted} aria-label={`${idea.vote_count}`}>
      <ChevronUp size={18} strokeWidth={2.6} />
      <b>{idea.vote_count}</b>
    </button>
  );
}

export default function IdeasPage() {
  const s = useS();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { id: openId } = useParams();
  const [sort, setSort] = useState('trending');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('open');
  const [ideas, setIdeas] = useState(null);
  const [votes, setVotes] = useState(new Set());
  const [composer, setComposer] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const load = () => listIdeas({ sort, category, status }).then(setIdeas);
  useEffect(() => { load(); }, [sort, category, status]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (isAuthenticated) { myIdeaVotes().then(setVotes); amIAdmin().then(setIsAdmin); } }, [isAuthenticated]);

  const [roadmap, setRoadmap] = useState({});
  useEffect(() => {
    listIdeas({ status: 'all', sort: 'top' }).then((all) => {
      const by = {};
      for (const st of ['planned', 'in_progress', 'done']) by[st] = all.filter((i) => i.status === st).slice(0, 3);
      setRoadmap(by);
    });
  }, [ideas]);

  const onVote = async (idea) => {
    if (!isAuthenticated) { navigate('/login'); return; }
    const on = !votes.has(idea.id);
    const next = new Set(votes); on ? next.add(idea.id) : next.delete(idea.id); setVotes(next);
    setIdeas((list) => list.map((i) => (i.id === idea.id ? { ...i, vote_count: i.vote_count + (on ? 1 : -1) } : i)));
    try { await voteIdea(idea.id, on); if (on) capySay('hop', s('ideas.voted'), 1200); }
    catch { load(); }
  };

  const open = useMemo(() => ideas?.find((i) => i.id === openId) ?? null, [ideas, openId]);

  return (
    <div className="v2page container">
      <header className="v2page-head">
        <div>
          <span className="v2page-kicker"><Lightbulb size={14} /> {s('ideas.kicker')}</span>
          <h1>{s('ideas.title')}</h1>
          <p>{s('ideas.subtitle')}</p>
        </div>
        <button className="btn btn-primary" onClick={() => (isAuthenticated ? setComposer(true) : navigate('/login'))}>
          <Plus size={18} /> {s('ideas.new')}
        </button>
      </header>

      <div className="ideas-layout">
        <section>
          <div className="v2page-toolbar">
            <div className="v2-chips" role="tablist">
              {['trending', 'top', 'new'].map((k) => (
                <button key={k} role="tab" aria-selected={sort === k} className={`v2-chip ${sort === k ? 'on' : ''}`} onClick={() => setSort(k)}>{s(`ideas.sort.${k}`)}</button>
              ))}
            </div>
            <select className="v2-select v2-select-sm" value={status} onChange={(e) => setStatus(e.target.value)} aria-label={s('ideas.statusFilter')}>
              <option value="open">{s('ideas.st.open')}</option>
              {IDEA_STATUSES.map((st) => <option key={st} value={st}>{s(`ideas.st.${st}`)}</option>)}
              <option value="all">{s('ideas.st.all')}</option>
            </select>
          </div>
          <div className="v2-chips" style={{ marginBottom: 16 }}>
            <button className={`v2-chip ${category === 'all' ? 'on' : ''}`} onClick={() => setCategory('all')}>{s('ideas.cat.all')}</button>
            {IDEA_CATEGORIES.map((c) => (
              <button key={c} className={`v2-chip ${category === c ? 'on' : ''}`} onClick={() => setCategory(c)}>{s(`ideas.cat.${c}`)}</button>
            ))}
          </div>

          {ideas === null ? (
            <div className="ideas-list">{[1, 2, 3].map((i) => <div key={i} className="idea-row skeleton" style={{ height: 92 }} />)}</div>
          ) : ideas.length === 0 ? (
            <div className="v2-empty"><LivingCapy mood="sleep" size={80} /><h3>{s('ideas.emptyTitle')}</h3><p>{s('ideas.emptyText')}</p></div>
          ) : (
            <div className="ideas-list">
              {ideas.map((idea, i) => (
                <article key={idea.id} className="idea-row" onClick={() => navigate(`/ideas/${idea.id}`)} tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && navigate(`/ideas/${idea.id}`)} style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}>
                  <VoteButton idea={idea} voted={votes.has(idea.id)} onVote={onVote} />
                  <div className="idea-main">
                    <h3>{idea.title}</h3>
                    {idea.body && <p>{idea.body}</p>}
                    <div className="idea-meta">
                      {idea.status !== 'proposed' && <span className={`v2-pill s-${idea.status}`}>{s(`ideas.st.${idea.status}`)}</span>}
                      <span>{s(`ideas.cat.${idea.category}`)}</span>
                      <span>·</span>
                      <span>{idea.author_username ? `@${idea.author_username}` : 'Nothi'}</span>
                      <span>·</span>
                      <span>{timeAgo(idea.created_at, s.lang)}</span>
                      <span className="idea-comments"><MessageCircle size={13} /> {idea.comment_count}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <aside className="ideas-roadmap">
          <h2>{s('ideas.roadmap')}</h2>
          {['in_progress', 'planned', 'done'].map((st) => (
            <div key={st} className="roadmap-col">
              <h4><span className={`v2-pill s-${st}`}>{s(`ideas.st.${st}`)}</span></h4>
              {(roadmap[st] || []).length === 0 ? <p className="v2-muted" style={{ fontSize: 13 }}>—</p> : roadmap[st].map((i) => (
                <Link key={i.id} to={`/ideas/${i.id}`} className="roadmap-item"><span>{i.title}</span><b>{i.vote_count}</b></Link>
              ))}
            </div>
          ))}
          <p className="v2-muted" style={{ fontSize: 12.5 }}>{s('ideas.rules')}</p>
        </aside>
      </div>

      {composer && <IdeaComposer onClose={() => setComposer(false)} onCreated={(idea) => {
        setComposer(false); setVotes((v) => new Set(v).add(idea.id)); capySay('happy', s('ideas.posted')); setSort('new'); setStatus('open'); load();
      }} />}
      {open && <IdeaDetail idea={open} voted={votes.has(open.id)} onVote={onVote} isAdmin={isAdmin}
        onClose={() => navigate('/ideas')} onChanged={load} />}
    </div>
  );
}

function IdeaComposer({ onClose, onCreated }) {
  const s = useS();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('buyer');
  const [similar, setSimilar] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const t = setTimeout(() => { if (title.length > 6) findSimilarIdeas(title).then(setSimilar); else setSimilar([]); }, 350);
    return () => clearTimeout(t);
  }, [title]);
  const submit = async () => {
    setBusy(true); setError('');
    try { onCreated(await createIdea({ title: title.trim(), body: body.trim(), category })); }
    catch (e) { setError(/idea_limit/.test(e.message) ? s('ideas.limit') : s('refund.err.generic')); }
    finally { setBusy(false); }
  };
  return (
    <Modal title={s('ideas.new')} onClose={onClose} width={520} footer={<>
      <button className="btn btn-outline" onClick={onClose}>{s('common.cancel')}</button>
      <button className="btn btn-primary" disabled={busy || title.trim().length < 4} onClick={submit}><Send size={16} /> {s('ideas.post')}</button></>}>
      <label className="v2-label">{s('ideas.fTitle')}
        <input className="v2-input" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder={s('ideas.fTitlePh')} autoFocus />
      </label>
      {similar.length > 0 && (
        <div className="idea-similar">
          <b>{s('ideas.similar')}</b>
          {similar.map((i) => <Link key={i.id} to={`/ideas/${i.id}`} onClick={onClose}>{i.title} <span>▲ {i.vote_count}</span></Link>)}
        </div>
      )}
      <label className="v2-label">{s('ideas.fBody')} <small>{s('ideas.fBodyHint')}</small>
        <textarea className="v2-textarea" rows={4} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      <div className="v2-chips">
        {IDEA_CATEGORIES.map((c) => <button key={c} type="button" className={`v2-chip ${category === c ? 'on' : ''}`} onClick={() => setCategory(c)}>{s(`ideas.cat.${c}`)}</button>)}
      </div>
      {error && <p className="v2-error">{error}</p>}
    </Modal>
  );
}

function IdeaDetail({ idea, voted, onVote, onClose, isAdmin, onChanged }) {
  const s = useS();
  const { isAuthenticated } = useAuth();
  const [comments, setComments] = useState([]);
  const [text, setText] = useState('');
  const [adminStatus, setAdminStatus] = useState(idea.status);
  const [note, setNote] = useState(idea.official_note || '');
  useEffect(() => { listIdeaComments(idea.id).then(setComments); }, [idea.id]);
  const send = async () => {
    if (!text.trim()) return;
    const c = await addIdeaComment(idea.id, text.trim());
    setComments((l) => [...l, { ...c, username: c.username || 'toi' }]); setText(''); onChanged?.();
  };
  return (
    <Modal title={s('ideas.detail')} onClose={onClose} width={600}>
      <div className="idea-detail-top">
        <VoteButton idea={idea} voted={voted} onVote={onVote} />
        <div>
          <h2>{idea.title}</h2>
          <div className="idea-meta">
            <span className={`v2-pill s-${idea.status}`}>{s(`ideas.st.${idea.status}`)}</span>
            <span>{s(`ideas.cat.${idea.category}`)}</span>
          </div>
        </div>
      </div>
      {idea.body && <p className="idea-body">{idea.body}</p>}
      {idea.official_note && <div className="idea-official"><ShieldCheck size={16} /> <span><b>Nothi</b> · {idea.official_note}</span></div>}
      {isAdmin && (
        <div className="idea-admin">
          <select className="v2-select" value={adminStatus} onChange={(e) => setAdminStatus(e.target.value)}>
            {IDEA_STATUSES.map((st) => <option key={st} value={st}>{s(`ideas.st.${st}`)}</option>)}
          </select>
          <input className="v2-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={s('ideas.adminNote')} />
          <button className="btn btn-outline btn-sm" onClick={async () => { await setIdeaStatus(idea.id, adminStatus, note); onChanged?.(); }}>{s('common.save')}</button>
        </div>
      )}
      <h4 className="idea-comments-title">{s('ideas.comments')} ({comments.length})</h4>
      <div className="idea-thread">
        {comments.map((c) => (
          <div key={c.id} className={`idea-comment ${c.is_official ? 'official' : ''}`}>
            <b>{c.is_official ? 'Nothi' : `@${c.username || '…'}`}</b>
            <p>{c.body}</p>
          </div>
        ))}
        {comments.length === 0 && <p className="v2-muted">{s('ideas.noComments')}</p>}
      </div>
      {isAuthenticated && (
        <div className="idea-reply">
          <input className="v2-input" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()} placeholder={s('ideas.replyPh')} />
          <button className="btn btn-primary btn-sm" onClick={send} aria-label={s('ideas.send')}><Send size={16} /></button>
        </div>
      )}
    </Modal>
  );
}
