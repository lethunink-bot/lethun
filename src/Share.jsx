import { useEffect, useState } from 'react';
import { api } from './api.js';
import { useApp, go } from './App.jsx';
import Modal from './Modal.jsx';

export default function ShareModal({ id, title, onClose }) {
  const { toast } = useApp();
  const [s, setS] = useState(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    api.sharing(id).then((r) => setS(r.sharing)).catch((e) => toast(e.message));
  }, [id, toast]);

  const invite = async (e) => {
    e.preventDefault();
    setBusy(true);
    setNote('');
    try {
      const r = await api.invite(id, email);
      setS(r.sharing);
      setNote(
        r.result === 'added'
          ? `${email} already has a Lethun Ink account. The book is now in their library.`
          : `${email} doesn't have an account yet. Let them know to sign up at ${window.location.origin} with this email, and the book will be waiting for them.`
      );
      setEmail('');
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (who) => {
    try {
      const r = await api.unshare(id, who);
      setS(r.sharing);
    } catch (err) {
      toast(err.message);
    }
  };

  const transfer = async (m) => {
    if (!confirm(`Make ${m.name} the owner of this book?\n\nThey will be able to invite people and delete the book. You stay on it and can still write, and you can leave it whenever you like.`)) return;
    try {
      const r = await api.transferBook(id, m.id);
      setS(r.sharing);
      toast(`${m.name} now owns this book.`);
    } catch (err) {
      toast(err.message);
    }
  };

  const leave = async () => {
    if (!confirm('Leave this book? It will be removed from your library. The owner can invite you again.')) return;
    try {
      await api.deleteBook(id);
      go('');
    } catch (err) {
      toast(err.message);
    }
  };

  return (
    <Modal title={`Share “${title}”`} onClose={onClose}>
      {!s && <div className="loading">Loading…</div>}
      {s && (
        <div className="form share">
          {s.isOwner && (
            <form className="row gap" onSubmit={invite}>
              <input type="email" className="grow" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Their email address" required />
              <button className="primary" disabled={busy}>{busy ? 'Inviting…' : 'Invite'}</button>
            </form>
          )}
          {note && <p className="note small">{note}</p>}
          <ul className="people">
            <li>
              <span className="avatar small-av">{(s.owner.name || '?').slice(0, 1).toUpperCase()}</span>
              <span className="grow"><strong dir="auto">{s.owner.name}</strong> <span className="muted small">{s.owner.email}</span></span>
              <span className="muted small">Owner</span>
            </li>
            {s.members.map((m) => (
              <li key={m.id}>
                <span className="avatar small-av">{(m.name || '?').slice(0, 1).toUpperCase()}</span>
                <span className="grow"><strong dir="auto">{m.name}</strong> <span className="muted small">{m.email}</span></span>
                {s.isOwner ? (
                  <span className="row gap">
                    <button className="ghost small" onClick={() => transfer(m)}>Make owner</button>
                    <button className="ghost small" onClick={() => remove({ uid: m.id })}>Remove</button>
                  </span>
                ) : <span className="muted small">Can edit</span>}
              </li>
            ))}
            {s.invites.map((i) => (
              <li key={i.email}>
                <span className="avatar small-av pending">✉</span>
                <span className="grow">{i.email} <span className="muted small">invited, no account yet</span></span>
                {s.isOwner && <button className="ghost small" onClick={() => remove({ email: i.email })}>Cancel</button>}
              </li>
            ))}
          </ul>
          <p className="muted small">Everyone here can open, write and edit this book. Only the owner can invite people or delete the book.</p>
          {!s.isOwner && <div className="row"><button className="ghost small danger" onClick={leave}>Leave this book</button></div>}
        </div>
      )}
    </Modal>
  );
}
