import { useState } from 'react';
import { useApp, go } from './App.jsx';
import { useBook } from './useBook.js';
import { timeAgo } from './model.js';
import TopBar from './TopBar.jsx';
import Modal from './Modal.jsx';
import Plan from './Plan.jsx';
import Write from './Write.jsx';
import Board from './Board.jsx';
import Pages from './Pages.jsx';
import Goals from './Goals.jsx';
import History from './History.jsx';
import Export from './Export.jsx';
import Settings from './Settings.jsx';
import Timeline from './Timeline.jsx';
import Design from './Design.jsx';
import ShareModal from './Share.jsx';
import { useEffect } from 'react';

const STATUS_TEXT = {
  loading: 'Loading…',
  saved: 'Saved',
  unsaved: 'Saved on this device',
  saving: 'Saving…',
  offline: 'Offline · saved on this device',
  conflict: 'Needs your choice',
  error: 'Not saved',
};

export default function BookShell({ id, view, sub }) {
  const { toast } = useApp();
  const b = useBook(id, toast);
  const { book, status, conflict, loadError } = b;
  const [naming, setNaming] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    const label = { plan: 'Plan', pages: 'Pages', board: 'Story board', timeline: 'Timeline', goals: 'Goals', history: 'History', design: 'Design', export: 'Export', settings: 'Settings' }[view];
    if (label) b.setWhere(label);
  }, [view, b.setWhere]);

  if (loadError) {
    return (
      <div className="page">
        <TopBar />
        <div className="empty">
          <h2>{loadError}</h2>
          <button className="primary" onClick={() => go('')}>Back to library</button>
        </div>
      </div>
    );
  }
  if (!book) {
    return (
      <div className="page">
        <TopBar />
        <div className="loading">Opening your book…</div>
      </div>
    );
  }

  const picture = book.kind === 'picture';
  const tabs = picture
    ? [['pages', 'Pages'], ['board', 'Story board'], ['timeline', 'Timeline'], ['goals', 'Goals'], ['history', 'History'], ['design', 'Design'], ['export', 'Export'], ['settings', 'Settings']]
    : [['plan', 'Plan'], ['write', 'Write'], ['timeline', 'Timeline'], ['board', 'Story board'], ['goals', 'Goals'], ['history', 'History'], ['design', 'Design'], ['export', 'Export'], ['settings', 'Settings']];
  const current = tabs.some(([k]) => k === view) ? view : picture ? 'pages' : 'write';

  const props = { ...b, sub };
  let content;
  if (current === 'plan') content = <Plan {...props} />;
  else if (current === 'write') content = <Write {...props} />;
  else if (current === 'pages') content = <Pages {...props} />;
  else if (current === 'board') content = <Board {...props} />;
  else if (current === 'goals') content = <Goals {...props} />;
  else if (current === 'history') content = <History {...props} />;
  else if (current === 'export') content = <Export {...props} />;
  else if (current === 'timeline') content = <Timeline {...props} />;
  else if (current === 'design') content = <Design {...props} />;
  else content = <Settings {...props} />;

  return (
    <div className="page book-page">
      <TopBar
        left={
          <div className="book-title" dir="auto" title={book.title}>
            {book.title}
          </div>
        }
      >
        <div className="save-area">
          {b.others.length > 0 && (
            <div className="presence" title={b.others.map((o) => `${o.name}${o.where ? ' · ' + o.where : ''}`).join('\n')}>
              {b.others.map((o) => (
                <span key={o.name} className="avatar small-av">{o.name.slice(0, 1).toUpperCase()}</span>
              ))}
              <span className="muted small hide-sm">{b.others.map((o) => o.name).join(', ')} here</span>
            </div>
          )}
          <button
            className={'save-pill ' + status}
            onClick={() => b.save({ force: true })}
            title={`Last saved by ${book.updatedBy || '—'} ${timeAgo(book.updatedAt)}. Click to save now (Ctrl+S).`}
          >
            <span className="dot" />
            <span className="save-text">{STATUS_TEXT[status] || status}</span>
          </button>
          <button className="ghost small hide-sm" onClick={() => setNaming(true)}>Save version</button>
          <button className="primary small" onClick={() => setSharing(true)}>Share</button>
        </div>
      </TopBar>
      <nav className="tabs book-tabs" aria-label="Book sections">
        {tabs.map(([k, l]) => (
          <a key={k} href={`#/book/${id}/${k}`} className={current === k ? 'on' : ''}>{l}</a>
        ))}
      </nav>
      <div className="book-body">{content}</div>

      {sharing && <ShareModal id={id} title={book.title} onClose={() => setSharing(false)} />}
      {naming && <NameVersion onClose={() => setNaming(false)} onSave={async (label) => {
        await b.saveNamedVersion(label);
        toast('Version saved in History.');
        setNaming(false);
      }} />}

      {conflict && (
        <Modal title="This book changed somewhere else">
          <p>
            {conflict.fromDraft
              ? 'This device has changes that were not uploaded, and the book has also been changed online'
              : `${conflict.theirs?.updatedBy || 'Someone on the team'} saved changes to this book while you were editing`}
            {conflict.theirs?.updatedAt ? ` (${timeAgo(conflict.theirs.updatedAt)})` : ''}.
          </p>
          {conflict.conflicts?.length > 0 && (
            <p>
              You both changed: <strong>{conflict.conflicts.join(', ')}</strong>. Everything else you each changed has been combined.
            </p>
          )}
          <p className="muted">Whichever you choose, the other version is kept in History, so nothing is lost.</p>
          <div className="modal-actions">
            <button className="ghost" onClick={() => b.resolveConflict('theirs')}>Use the newest online version</button>
            <button className="primary" onClick={() => b.resolveConflict('mine')}>Keep my version</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function NameVersion({ onClose, onSave }) {
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Save a version" onClose={onClose}>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await onSave(label.trim() || 'Saved version');
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="muted">A named copy you can go back to any time, such as “First draft done” or “Sent to editor”.</p>
        <input autoFocus value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Name this version" />
        <div className="modal-actions">
          <button type="button" className="ghost" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save version'}</button>
        </div>
      </form>
    </Modal>
  );
}
