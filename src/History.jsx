import { useEffect, useState } from 'react';
import { api } from './api.js';
import { useApp } from './App.jsx';
import Modal from './Modal.jsx';
import { timeAgo, uid } from './model.js';

export default function History({ book, restore, update }) {
  const { toast } = useApp();
  const [versions, setVersions] = useState(null);
  const [open, setOpen] = useState(null); // {meta, snapshot}
  const [itemId, setItemId] = useState(null);

  const load = () =>
    api.listVersions(book.id).then((r) => setVersions(r.versions)).catch((e) => {
      setVersions([]);
      toast(e.message);
    });
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  const view = async (v) => {
    try {
      const r = await api.getVersion(book.id, v.path);
      setOpen({ meta: v, snapshot: r.snapshot });
      const items = r.snapshot.kind === 'picture' ? r.snapshot.pages : (r.snapshot.chapters || []).filter((c) => c.type !== 'part');
      setItemId(items?.[0]?.id || null);
    } catch (e) {
      toast(e.message);
    }
  };

  const restoreAll = async () => {
    if (!confirm('Replace the whole book with this version? Your current book is saved in History first.')) return;
    await restore(open.snapshot);
    setOpen(null);
    toast('Version restored.');
    load();
  };

  const listName = open?.snapshot.kind === 'picture' ? 'pages' : 'chapters';
  const items = open ? (open.snapshot[listName] || []).filter((c) => c.type !== 'part') : [];
  const item = items.find((c) => c.id === itemId);

  const copyItem = () => {
    if (!item) return;
    const exists = (book[listName] || []).some((c) => c.id === item.id);
    if (exists && confirm(`Replace the current “${item.title || item.label}” with this older copy?\n\nOK = replace, Cancel = add it as a new copy`)) {
      update((b) => ({ ...b, [listName]: b[listName].map((c) => (c.id === item.id ? { ...item } : c)) }));
    } else {
      update((b) => ({ ...b, [listName]: [...(b[listName] || []), { ...item, id: uid(), title: item.title ? item.title + ' (restored)' : item.title, label: item.label ? item.label + ' (restored)' : item.label }] }));
    }
    toast('Copied into the book.');
  };

  return (
    <div className="view history">
      <div className="view-head">
        <div>
          <h2>History</h2>
          <p className="muted">A copy is kept automatically about every 20 minutes while you write, plus every version you name. Nothing is ever lost when two people edit at once.</p>
        </div>
        <button className="ghost" onClick={load}>Refresh</button>
      </div>
      {versions === null && <div className="loading">Loading history…</div>}
      {versions && versions.length === 0 && <div className="empty small">No saved versions yet. They appear as you write.</div>}
      <ul className="version-list">
        {(versions || []).map((v) => (
          <li key={v.path}>
            <button onClick={() => view(v)}>
              <span className={'v-dot' + (v.label ? ' named' : '')} />
              <span className="grow">
                <strong>{v.label || 'Automatic copy'}</strong>
                <span className="muted small"> · {new Date(v.at).toLocaleString()} ({timeAgo(v.at)}){v.by ? ` · ${v.by}` : ''}</span>
              </span>
              <span className="muted small">{Math.round(v.size / 1024)} KB</span>
            </button>
          </li>
        ))}
      </ul>

      {open && (
        <Modal title={open.meta.label || `Copy from ${new Date(open.meta.at).toLocaleString()}`} onClose={() => setOpen(null)} wide>
          <p className="muted small">
            “{open.snapshot.title}” · {(open.snapshot.words || 0).toLocaleString()} words then (now {(book.words || 0).toLocaleString()})
          </p>
          <div className="history-view">
            <ul className="history-items">
              {items.map((c) => (
                <li key={c.id}>
                  <button className={c.id === itemId ? 'on' : ''} onClick={() => setItemId(c.id)} dir="auto">
                    {c.title || c.label} <span className="muted small">{c.words || 0}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="history-preview prose" dir={open.snapshot.direction === 'rtl' ? 'rtl' : 'ltr'}>
              {item ? <div dangerouslySetInnerHTML={{ __html: item.html || '<p class="muted">(empty)</p>' }} /> : <p className="muted">Nothing here.</p>}
            </div>
          </div>
          <div className="modal-actions">
            <button className="ghost" disabled={!item} onClick={copyItem}>Bring back just this {listName === 'pages' ? 'page' : 'chapter'}</button>
            <button className="primary" onClick={restoreAll}>Restore whole book</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
