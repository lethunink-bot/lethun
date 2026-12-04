import { useEffect, useRef, useState } from 'react';
import { api, fileUrl } from './api.js';
import { useApp, go } from './App.jsx';
import { newBook, TRIMS, timeAgo } from './model.js';
import TopBar from './TopBar.jsx';
import Modal from './Modal.jsx';
import ImportModal from './ImportModal.jsx';

export function Cover({ book, small }) {
  const rtl = book.direction === 'rtl';
  if (book.cover) {
    return (
      <div className={'cover' + (small ? ' small' : '')}>
        <img src={fileUrl(book.cover)} alt="" loading="lazy" />
      </div>
    );
  }
  return (
    <div className={'cover generated' + (small ? ' small' : '')} style={{ '--c': book.color || '#710461' }} dir={rtl ? 'rtl' : 'ltr'}>
      <div className="cover-title">{book.title || 'Untitled'}</div>
      {book.author && <div className="cover-author">{book.author}</div>}
    </div>
  );
}

export default function Library() {
  const { user, toast } = useApp();
  const [books, setBooks] = useState(null);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const importRef = useRef(null);

  const load = () =>
    api.listBooks().then((r) => setBooks(r.books)).catch((e) => {
      setBooks([]);
      toast(e.message);
    });

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const importBackup = async (file) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || (!data.chapters && !data.pages)) throw new Error('This is not a Lethun Ink backup file.');
      const { id, createdAt, updatedAt, ...rest } = data;
      const r = await api.createBook({ ...rest, title: (rest.title || 'Imported book') + ' (imported)' });
      toast('Backup imported.');
      go(`book/${r.book.id}`);
    } catch (e) {
      toast(e.message);
    }
  };

  const shown = (books || []).filter(
    (b) =>
      (filter === 'all' || b.kind === filter) &&
      (!q || `${b.title} ${b.subtitle} ${b.author} ${b.series}`.toLowerCase().includes(q.toLowerCase()))
  );
  const series = [...new Set(shown.map((b) => b.series || ''))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)));

  return (
    <div className="page">
      <TopBar />
      <main className="library">
        <div className="lib-head">
          <div>
            <h1>Your books</h1>
            <p className="muted">Hello {user.name}. Your own books and the ones shared with you.</p>
          </div>
          <div className="row gap">
            <button className="ghost" onClick={() => setImporting(true)}>Import manuscript</button>
            <button className="ghost hide-sm" onClick={() => importRef.current?.click()}>Import backup</button>
            <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={(e) => { importBackup(e.target.files[0]); e.target.value = ''; }} />
            <button className="primary" onClick={() => setCreating(true)}>＋ New book</button>
          </div>
        </div>
        <div className="lib-tools">
          <div className="seg">
            {[['all', 'All'], ['chapter', 'Chapter books'], ['picture', 'Picture books']].map(([k, l]) => (
              <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>
            ))}
          </div>
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search books…" />
        </div>

        {books === null && <div className="loading">Loading your library…</div>}
        {books && books.length === 0 && (
          <div className="empty">
            <div className="logo-mark big" />
            <h2>No books yet</h2>
            <p className="muted">Start your first book. You can plan, write and export it here.</p>
            <button className="primary" onClick={() => setCreating(true)}>＋ Start a book</button>
          </div>
        )}
        {series.map((s) => (
          <section key={s || '_'}>
            {series.length > 1 && <h3 className="series-title">{s || 'Other books'}</h3>}
            <div className="book-grid">
              {shown.filter((b) => (b.series || '') === s).map((b) => (
                <a key={b.id} className="book-card" href={`#/book/${b.id}`}>
                  <Cover book={b} />
                  <div className="book-meta">
                    <strong dir="auto">{b.title}</strong>
                    <span className="muted small">
                      {b.kind === 'picture' ? 'Picture book' : 'Chapter book'} · {(b.words || 0).toLocaleString()} words
                    </span>
                    <span className="muted small">Edited {timeAgo(b.updatedAt)}{b.updatedBy ? ` by ${b.updatedBy}` : ''}</span>
                    {!b.mine ? <span className="tag-shared small">Shared by {b.ownerName || 'someone'}</span> : b.shared ? <span className="tag-shared small">Shared</span> : null}
                  </div>
                </a>
              ))}
            </div>
          </section>
        ))}
      </main>
      {creating && <NewBookModal onClose={() => setCreating(false)} />}
      {importing && (
        <ImportModal
          onClose={() => setImporting(false)}
          onDone={(n) => {
            setImporting(false);
            toast(`${n} book${n === 1 ? '' : 's'} created from your manuscript.`);
            load();
          }}
        />
      )}
    </div>
  );
}

function NewBookModal({ onClose }) {
  const { user, toast } = useApp();
  const [f, setF] = useState({ title: '', author: user.penName || user.name, kind: 'chapter', lang: 'en', series: '', trim: '6x9' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const pickKind = (kind) => setF((p) => ({ ...p, kind, trim: kind === 'picture' ? '8.5x8.5' : '6x9' }));

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const rtl = f.lang !== 'en';
      const book = newBook({ ...f, direction: rtl ? 'rtl' : 'ltr' });
      if (f.lang === 'ar') book.font = { ...book.font, body: 'Amiri', heading: 'Amiri' };
      book.language = f.lang;
      const r = await api.createBook(book);
      go(`book/${r.book.id}`);
    } catch (err) {
      toast(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Start a new book" onClose={onClose}>
      <form onSubmit={create} className="form">
        <label>Title</label>
        <input autoFocus dir="auto" value={f.title} onChange={set('title')} placeholder="e.g. The Garden Adventure" required />
        <label>Author name on the book</label>
        <input dir="auto" value={f.author} onChange={set('author')} />
        <label>What kind of book?</label>
        <div className="choice-row">
          <button type="button" className={'choice' + (f.kind === 'chapter' ? ' on' : '')} onClick={() => pickKind('chapter')}>
            <strong>Chapter book</strong>
            <span>Novels, teen books, poems, non-fiction</span>
          </button>
          <button type="button" className={'choice' + (f.kind === 'picture' ? ' on' : '')} onClick={() => pickKind('picture')}>
            <strong>Picture book</strong>
            <span>Page-by-page pictures with text, for little ones</span>
          </button>
        </div>
        <label>Main language</label>
        <select value={f.lang} onChange={set('lang')}>
          <option value="en">English (left to right)</option>
          <option value="dv">Dhivehi · ދިވެހި (right to left)</option>
          <option value="ar">Arabic · العربية (right to left)</option>
        </select>
        <p className="hint">You can mix languages in any book. Each paragraph flows the right way by itself.</p>
        <label>Series (optional)</label>
        <input dir="auto" value={f.series} onChange={set('series')} placeholder="e.g. Haseena's Little Stars" />
        <label>Page size</label>
        <select value={f.trim} onChange={set('trim')}>
          {TRIMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <div className="modal-actions">
          <button type="button" className="ghost" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? 'Creating…' : 'Create book'}</button>
        </div>
      </form>
    </Modal>
  );
}
