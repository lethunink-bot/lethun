import { useEffect, useRef, useState } from 'react';
import Editor from './Editor.jsx';
import { StatusDot } from './Plan.jsx';
import { newChapter, STATUSES, today, CARD_TYPES } from './model.js';
import { go, useApp } from './App.jsx';
import CommentsPanel from './CommentsPanel.jsx';
import AIPanel from './AIPanel.jsx';
import GrammarPanel from './GrammarPanel.jsx';
import './features.css';

export default function Write({ book, update, patchItem, sub, rev, setWhere, others = [] }) {
  const { toast, user } = useApp();
  const chapters = book.chapters || [];
  const writable = chapters.filter((c) => c.type !== 'part');
  const chapter = writable.find((c) => c.id === sub) || writable[0];
  const [focus, setFocus] = useState(false);
  const [showNav, setShowNav] = useState(() => window.innerWidth > 900);
  const [side, setSide] = useState(() => (window.innerWidth > 1200 ? 'notes' : '')); // '', notes, comments, ai
  const [split, setSplit] = useState(''); // '', chapter id, 'board'
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem('qalam:zoom') || 19));
  const [pending, setPending] = useState(null);
  const [activeComment, setActiveComment] = useState(null);
  const editorRef = useRef(null);
  const rtl = book.direction === 'rtl';

  useEffect(() => localStorage.setItem('qalam:zoom', String(zoom)), [zoom]);
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && setFocus(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  useEffect(() => {
    setWhere?.(chapter ? chapter.title : 'Write');
  }, [chapter?.id, chapter?.title, setWhere]);
  useEffect(() => setPending(null), [chapter?.id]);

  if (!chapter) {
    return (
      <div className="empty">
        <h2>No chapters yet</h2>
        <button className="primary" onClick={() => update((b) => ({ ...b, chapters: [...(b.chapters || []), newChapter(1)] }))}>
          ＋ Add the first chapter
        </button>
      </div>
    );
  }

  const idx = writable.findIndex((c) => c.id === chapter.id);
  const prev = writable[idx - 1];
  const next = writable[idx + 1];
  const day = book.stats?.days?.[today()];
  const todayWords = day ? Math.max(0, day.end - day.start) : 0;
  const daily = book.goals?.daily || 0;
  const target = chapter.target || 0;
  const openComments = (book.comments || []).filter((c) => c.chapterId === chapter.id && !c.resolved).length;
  const sameChapter = others.filter((o) => o.where === chapter.title);

  const addChapter = () => {
    const c = newChapter(writable.length + 1);
    update((b) => ({ ...b, chapters: [...b.chapters, c] }));
    go(`book/${book.id}/write/${c.id}`);
  };

  const startComment = (ed) => {
    const { from, to } = ed.state.selection;
    if (from === to) {
      toast('Select the words you want to comment on first.');
      return;
    }
    setPending({ from, to, quote: ed.state.doc.textBetween(from, to, ' ') });
    setSide('comments');
  };

  const characters = (book.board?.cards || []).filter((c) => c.type === 'character' || c.type === 'place');
  const splitChapter = writable.find((c) => c.id === split);
  const cls =
    'write' +
    (focus ? ' focus' : '') +
    (showNav ? ' with-nav' : '') +
    (side ? ' with-side' : '') +
    (split ? ' with-split' : '');

  return (
    <div className={cls}>
      {activeComment && <style>{`.write .prose span[data-c="${activeComment}"]{background:#FFD66B;box-shadow:0 0 0 2px #FFD66B}`}</style>}
      {showNav && !focus && (
        <aside className="chapter-nav">
          <div className="nav-head">
            <strong>Chapters</strong>
            <button className="icon-btn" title="Add chapter" onClick={addChapter}>＋</button>
          </div>
          <ol>
            {chapters.map((c) =>
              c.type === 'part' ? (
                <li key={c.id} className="nav-part" dir="auto">{c.title}</li>
              ) : (
                <li key={c.id}>
                  <a href={`#/book/${book.id}/write/${c.id}`} className={c.id === chapter.id ? 'on' : ''}>
                    <StatusDot status={c.status} />
                    <span className="t" dir="auto">{c.title}</span>
                    {others.some((o) => o.where === c.title) && <span className="here" title="Someone else is here">●</span>}
                    <span className="w">{c.words || 0}</span>
                  </a>
                </li>
              )
            )}
          </ol>
        </aside>
      )}

      <section className="write-main">
        <div className="write-bar">
          {!focus && <button className="icon-btn" title="Chapter list" onClick={() => setShowNav(!showNav)}>☰</button>}
          <span className="muted small">
            {(chapter.words || 0).toLocaleString()}{target ? ` / ${target.toLocaleString()}` : ''} words
            <span className="hide-sm"> · today {todayWords.toLocaleString()}{daily ? ` / ${daily.toLocaleString()}` : ''}</span>
          </span>
          {daily > 0 && (
            <span className="mini-progress hide-sm" title="Today's goal">
              <span style={{ width: `${Math.min(100, (todayWords / daily) * 100)}%` }} />
            </span>
          )}
          <span className="grow" />
          <button className="icon-btn hide-sm" title="Smaller text" onClick={() => setZoom((z) => Math.max(13, z - 1))}>A−</button>
          <button className="icon-btn hide-sm" title="Bigger text" onClick={() => setZoom((z) => Math.min(30, z + 1))}>A+</button>
          {!focus && (
            <button className={'icon-btn' + (split ? ' on' : '')} title="Side by side" onClick={() => setSplit(split ? '' : next?.id || prev?.id || 'board')}>⫼</button>
          )}
          <button className={'icon-btn' + (focus ? ' on' : '')} title="Focus mode (Esc to leave)" onClick={() => setFocus(!focus)}>◎</button>
          {!focus && (
            <>
              <button className={'icon-btn' + (side === 'notes' ? ' on' : '')} title="Notes" onClick={() => setSide(side === 'notes' ? '' : 'notes')}>✎</button>
              <button className={'icon-btn' + (side === 'comments' ? ' on' : '')} title="Comments" onClick={() => setSide(side === 'comments' ? '' : 'comments')}>
                💬{openComments ? <span className="badge">{openComments}</span> : null}
              </button>
              <button className={'icon-btn' + (side === 'grammar' ? ' on' : '')} title="Check grammar & spelling" onClick={() => setSide(side === 'grammar' ? '' : 'grammar')}>✓</button>
              {user.admin && <button className={'icon-btn' + (side === 'ai' ? ' on' : '')} title="AI help" onClick={() => setSide(side === 'ai' ? '' : 'ai')}>✦</button>}
            </>
          )}
        </div>
        {sameChapter.length > 0 && (
          <div className="presence-note">
            {sameChapter.map((o) => o.name).join(' and ')} {sameChapter.length > 1 ? 'are' : 'is'} also in this chapter. Your changes are combined when you both edit different parts of the book; if you both change this chapter you'll be asked which to keep.
          </div>
        )}

        <div className="sheet" dir={rtl ? 'rtl' : 'ltr'}>
          <input
            className="chapter-heading"
            dir="auto"
            value={chapter.title}
            onChange={(e) => patchItem('chapters', chapter.id, { title: e.target.value })}
            style={{ fontFamily: `'${book.font?.heading || 'Playfair Display'}', var(--fallback-fonts)` }}
          />
          <Editor
            key={chapter.id + ':' + rev}
            bookId={book.id}
            html={chapter.html}
            direction={book.direction}
            font={book.font?.body}
            size={zoom}
            lineHeight={1.7}
            placeholder={rtl ? 'ލިޔަން ފަށާ…' : 'Once upon a time…'}
            onChange={(html, words) => patchItem('chapters', chapter.id, { html, words })}
            onReady={(ed) => (editorRef.current = ed)}
            onComment={startComment}
            onAI={user.admin ? () => setSide('ai') : undefined}
          />
          <div className="chapter-pager">
            {prev ? <a href={`#/book/${book.id}/write/${prev.id}`} dir="auto">← {prev.title}</a> : <span />}
            {next ? <a href={`#/book/${book.id}/write/${next.id}`} dir="auto">{next.title} →</a> : <button className="ghost small" onClick={addChapter}>＋ Next chapter</button>}
          </div>
        </div>
      </section>

      {split && !focus && (
        <section className="split-pane">
          <div className="split-head">
            <select value={split} onChange={(e) => setSplit(e.target.value)}>
              <option value="board">Story board</option>
              {writable.map((c) => (
                <option key={c.id} value={c.id} disabled={c.id === chapter.id}>{c.title}</option>
              ))}
            </select>
            <button className="icon-btn" title="Close" onClick={() => setSplit('')}>✕</button>
          </div>
          {split === 'board' ? (
            <div className="split-board">
              {(book.board?.cards || []).length === 0 && <p className="muted small">No story board cards yet.</p>}
              {(book.board?.cards || []).map((c) => (
                <div key={c.id} className="quick-card" style={{ '--c': c.color || CARD_TYPES.find((t) => t.id === c.type)?.color }}>
                  <strong dir="auto">{c.title || 'Untitled'}</strong>
                  {Object.entries(c.fields || {}).filter(([, v]) => v).map(([k, v]) => (
                    <div key={k} className="small" dir="auto"><span className="muted">{k}:</span> {v}</div>
                  ))}
                  {c.body && <div className="small" dir="auto">{c.body}</div>}
                </div>
              ))}
            </div>
          ) : splitChapter ? (
            <div className="sheet split-sheet" dir={rtl ? 'rtl' : 'ltr'}>
              <h3 dir="auto">{splitChapter.title}</h3>
              <Editor
                key={'split:' + splitChapter.id + ':' + rev}
                bookId={book.id}
                html={splitChapter.html}
                direction={book.direction}
                font={book.font?.body}
                size={Math.max(14, zoom - 3)}
                lineHeight={1.6}
                onChange={(html, words) => patchItem('chapters', splitChapter.id, { html, words })}
              />
            </div>
          ) : (
            <p className="muted small">Choose a chapter to show next to this one.</p>
          )}
        </section>
      )}

      {side && !focus && (
        <aside className="side-panel">
          <div className="side-tabs">
            <button className={side === 'notes' ? 'on' : ''} onClick={() => setSide('notes')}>Notes</button>
            <button className={side === 'comments' ? 'on' : ''} onClick={() => setSide('comments')}>Comments{openComments ? ` (${openComments})` : ''}</button>
            <button className={side === 'grammar' ? 'on' : ''} onClick={() => setSide('grammar')}>Grammar</button>
            {user.admin && <button className={side === 'ai' ? 'on' : ''} onClick={() => setSide('ai')}>AI help</button>}
          </div>
          {side === 'notes' && (
            <>
              <label>Status</label>
              <select value={chapter.status} onChange={(e) => patchItem('chapters', chapter.id, { status: e.target.value })}>
                {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <label>Synopsis</label>
              <textarea dir="auto" rows={4} value={chapter.synopsis || ''} placeholder="What happens here?" onChange={(e) => patchItem('chapters', chapter.id, { synopsis: e.target.value })} />
              <label>Notes for this chapter</label>
              <textarea dir="auto" rows={6} value={chapter.notes || ''} placeholder="Ideas, things to fix, research…" onChange={(e) => patchItem('chapters', chapter.id, { notes: e.target.value })} />
              <label>Word target</label>
              <input type="number" min="0" value={chapter.target || ''} onChange={(e) => patchItem('chapters', chapter.id, { target: Number(e.target.value) || 0 })} />
              {characters.length > 0 && (
                <>
                  <label>Characters &amp; places</label>
                  <div className="quick-cards">
                    {characters.map((c) => (
                      <details key={c.id} className="quick-card" style={{ '--c': c.color || CARD_TYPES.find((t) => t.id === c.type)?.color }}>
                        <summary dir="auto">{c.title || 'Untitled'}</summary>
                        <div dir="auto" className="small">{c.body}</div>
                      </details>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {side === 'comments' && (
            <CommentsPanel
              book={book}
              chapter={chapter}
              update={update}
              patchItem={patchItem}
              pending={pending}
              setPending={setPending}
              editorRef={editorRef}
              active={activeComment}
              setActive={setActiveComment}
            />
          )}
          {side === 'grammar' && <GrammarPanel chapter={chapter} editorRef={editorRef} rtl={rtl} />}
          {side === 'ai' && user.admin && <AIPanel book={book} chapter={chapter} patchItem={patchItem} editorRef={editorRef} />}
        </aside>
      )}
    </div>
  );
}
