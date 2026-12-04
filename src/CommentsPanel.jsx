import { useState } from 'react';
import { useApp } from './App.jsx';
import { timeAgo, uid } from './model.js';
import { unwrapComment, applySuggestion } from './comments.js';

/* Comments for one chapter. `pending` is a selection waiting for a new comment. */
export default function CommentsPanel({ book, chapter, update, patchItem, pending, setPending, editorRef, active, setActive }) {
  const { user, toast } = useApp();
  const [text, setText] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [reply, setReply] = useState({});
  const all = (book.comments || []).filter((c) => c.chapterId === chapter.id);
  const open = all.filter((c) => !c.resolved);
  const done = all.filter((c) => c.resolved);

  const setComments = (fn) => update((b) => ({ ...b, comments: fn(b.comments || []) }));
  const patchComment = (id, p) => setComments((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)));

  const save = () => {
    if (!text.trim() && !suggestion.trim()) return;
    const ed = editorRef.current;
    const id = uid();
    if (ed && !ed.isDestroyed) {
      ed.chain().focus().setTextSelection({ from: pending.from, to: pending.to }).setMark('comment', { cid: id }).run();
    }
    setComments((cs) => [
      ...cs,
      { id, chapterId: chapter.id, quote: pending.quote, text: text.trim(), suggestion: suggestion.trim(), by: user.name, at: Date.now(), resolved: false, replies: [] },
    ]);
    setPending(null);
    setText('');
    setSuggestion('');
    setActive(id);
  };

  const removeMark = (id) => patchItem('chapters', chapter.id, (ch) => ({ html: unwrapComment(ch.html, id) }));

  const resolve = (c) => {
    removeMark(c.id);
    patchComment(c.id, { resolved: true, resolvedBy: user.name, resolvedAt: Date.now() });
  };
  const accept = (c) => {
    patchItem('chapters', chapter.id, (ch) => ({ html: applySuggestion(ch.html, c.id, c.suggestion) }));
    patchComment(c.id, { resolved: true, accepted: true, resolvedBy: user.name, resolvedAt: Date.now() });
    toast('Suggestion accepted.');
  };
  const remove = (c) => {
    if (!confirm('Delete this comment?')) return;
    removeMark(c.id);
    setComments((cs) => cs.filter((x) => x.id !== c.id));
  };
  const addReply = (c) => {
    const t = (reply[c.id] || '').trim();
    if (!t) return;
    patchComment(c.id, { replies: [...(c.replies || []), { by: user.name, text: t, at: Date.now() }] });
    setReply((r) => ({ ...r, [c.id]: '' }));
  };
  const focus = (c) => {
    setActive(c.id);
    const el = document.querySelector(`.write-main .prose [data-c="${CSS.escape(c.id)}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="comments">
      {pending && (
        <div className="comment new">
          <div className="quote" dir="auto">“{pending.quote.slice(0, 160)}{pending.quote.length > 160 ? '…' : ''}”</div>
          <textarea autoFocus dir="auto" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Your comment…" />
          <label>Suggest new wording (optional)</label>
          <textarea dir="auto" rows={2} value={suggestion} onChange={(e) => setSuggestion(e.target.value)} placeholder="What the words could say instead" />
          <div className="row gap">
            <button className="ghost small" onClick={() => setPending(null)}>Cancel</button>
            <button className="primary small" onClick={save}>Add comment</button>
          </div>
        </div>
      )}
      {!pending && open.length === 0 && (
        <p className="muted small">Select some words in the chapter and tap 💬 to leave a comment or suggest new wording.</p>
      )}
      {open.map((c) => (
        <div key={c.id} className={'comment' + (active === c.id ? ' on' : '')} onClick={() => focus(c)}>
          <div className="c-head">
            <span className="c-avatar">{c.by.slice(0, 1)}</span>
            <strong>{c.by}</strong>
            <span className="muted small">{timeAgo(c.at)}</span>
          </div>
          <div className="quote" dir="auto">“{c.quote.slice(0, 120)}{c.quote.length > 120 ? '…' : ''}”</div>
          {c.text && <p dir="auto">{c.text}</p>}
          {c.suggestion && (
            <div className="suggest">
              <span className="muted small">Suggested wording</span>
              <p dir="auto">{c.suggestion}</p>
              <button className="primary small" onClick={(e) => { e.stopPropagation(); accept(c); }}>Accept suggestion</button>
            </div>
          )}
          {(c.replies || []).map((r, i) => (
            <div key={i} className="reply">
              <strong>{r.by}</strong> <span className="muted small">{timeAgo(r.at)}</span>
              <p dir="auto">{r.text}</p>
            </div>
          ))}
          <div className="row gap" onClick={(e) => e.stopPropagation()}>
            <input dir="auto" value={reply[c.id] || ''} onChange={(e) => setReply((r) => ({ ...r, [c.id]: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && addReply(c)} placeholder="Reply…" />
            <button className="ghost small" onClick={() => addReply(c)}>Reply</button>
          </div>
          <div className="row gap c-actions" onClick={(e) => e.stopPropagation()}>
            <button className="ghost small" onClick={() => resolve(c)}>✓ Resolve</button>
            <button className="ghost small danger" onClick={() => remove(c)}>Delete</button>
          </div>
        </div>
      ))}
      {done.length > 0 && (
        <button className="ghost small wide" onClick={() => setShowDone(!showDone)}>
          {showDone ? 'Hide' : 'Show'} {done.length} resolved
        </button>
      )}
      {showDone &&
        done.map((c) => (
          <div key={c.id} className="comment done">
            <span className="muted small">{c.accepted ? 'Suggestion accepted' : 'Resolved'} by {c.resolvedBy} · {timeAgo(c.resolvedAt)}</span>
            <div className="quote" dir="auto">“{c.quote.slice(0, 80)}”</div>
            {c.text && <p dir="auto">{c.text}</p>}
          </div>
        ))}
    </div>
  );
}
