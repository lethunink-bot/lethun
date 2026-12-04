import { useRef, useState } from 'react';
import { SortableArea, SortableItem } from './dnd.jsx';
import { CARD_TYPES, COLORS, uid } from './model.js';
import { api, fileUrl } from './api.js';
import { prepareImage } from './images.js';
import Modal from './Modal.jsx';
import { useApp } from './App.jsx';

const FIELDS = {
  character: ['Role in the story', 'Age', 'How they look', 'Personality', 'What they want / fear', 'How they talk'],
  place: ['Where it is', 'What you see, hear and smell', 'Why it matters'],
  plot: ['Chapter / page', 'What happens', 'Why it matters'],
  note: [],
  research: ['Source / link'],
};

export default function Board({ book, update }) {
  const cards = book.board?.cards || [];
  const [editing, setEditing] = useState(null);
  const [only, setOnly] = useState('all');

  const setCards = (fn) => update((b) => ({ ...b, board: { ...(b.board || {}), cards: fn(b.board?.cards || []) } }));

  const add = (type) => {
    const t = CARD_TYPES.find((x) => x.id === type);
    const card = { id: uid(), type, title: '', body: '', fields: {}, color: t.color, image: null };
    setCards((cs) => [...cs, card]);
    setEditing(card.id);
  };

  const reorderType = (type, list) =>
    setCards((cs) => {
      const others = cs.filter((c) => c.type !== type);
      return [...others, ...list];
    });

  const types = only === 'all' ? CARD_TYPES : CARD_TYPES.filter((t) => t.id === only);
  const card = cards.find((c) => c.id === editing);

  return (
    <div className="view board">
      <div className="view-head">
        <div>
          <h2>Story board</h2>
          <p className="muted">Characters, places, plot points and ideas, all in one place.</p>
        </div>
        <div className="seg wrap">
          <button className={only === 'all' ? 'on' : ''} onClick={() => setOnly('all')}>All</button>
          {CARD_TYPES.map((t) => (
            <button key={t.id} className={only === t.id ? 'on' : ''} onClick={() => setOnly(t.id)}>{t.label}</button>
          ))}
        </div>
      </div>
      <div className="columns">
        {types.map((t) => {
          const list = cards.filter((c) => c.type === t.id);
          return (
            <div className="column" key={t.id}>
              <div className="column-head" style={{ '--c': t.color }}>
                <span className="col-icon">{t.icon}</span>
                <strong>{t.label}</strong>
                <span className="muted small">{list.length}</span>
                <span className="grow" />
                <button className="icon-btn" title={`Add to ${t.label}`} onClick={() => add(t.id)}>＋</button>
              </div>
              <SortableArea items={list} onReorder={(l) => reorderType(t.id, l)}>
                <div className="column-cards">
                  {list.map((c) => (
                    <SortableItem key={c.id} id={c.id} className="story-card" style={{ '--c': c.color || t.color }}>
                      {(h) => (
                        <div {...h} onClick={() => setEditing(c.id)} role="button" tabIndex={0}>
                          {c.image && <img src={fileUrl(c.image)} alt="" loading="lazy" />}
                          <strong dir="auto">{c.title || 'Untitled'}</strong>
                          {(c.fields?.[FIELDS[c.type]?.[0]] || c.body) && (
                            <p dir="auto" className="small">{c.fields?.[FIELDS[c.type]?.[0]] || c.body}</p>
                          )}
                        </div>
                      )}
                    </SortableItem>
                  ))}
                  {list.length === 0 && (
                    <button className="add-card" onClick={() => add(t.id)}>＋ Add {t.label.toLowerCase()}</button>
                  )}
                </div>
              </SortableArea>
            </div>
          );
        })}
      </div>
      {card && (
        <CardEditor
          book={book}
          card={card}
          onChange={(p) => setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, ...p } : c)))}
          onDelete={() => {
            if (!confirm('Delete this card?')) return;
            setCards((cs) => cs.filter((c) => c.id !== card.id));
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function CardEditor({ book, card, onChange, onDelete, onClose }) {
  const { toast } = useApp();
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const fields = FIELDS[card.type] || [];

  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const img = await prepareImage(file, 1600);
      const path = await api.upload(`img/${book.id}`, img, { name: file.name, contentType: img.type });
      onChange({ image: path });
    } catch (e) {
      toast(e.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal title={CARD_TYPES.find((t) => t.id === card.type)?.label.replace(/s$/, '') || 'Card'} onClose={onClose} wide>
      <div className="card-editor">
        <div className="card-editor-img">
          {card.image ? (
            <img src={fileUrl(card.image)} alt="" />
          ) : (
            <div className="img-placeholder" style={{ background: card.color }}>{CARD_TYPES.find((t) => t.id === card.type)?.icon}</div>
          )}
          <div className="row gap">
            <button className="ghost small" onClick={() => fileRef.current?.click()} disabled={uploading}>
              {uploading ? 'Uploading…' : card.image ? 'Change picture' : 'Add picture'}
            </button>
            {card.image && <button className="ghost small" onClick={() => onChange({ image: null })}>Remove</button>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files[0]); e.target.value = ''; }} />
          <label>Colour</label>
          <div className="swatches">
            {COLORS.map((c) => (
              <button key={c} className={'swatch' + (card.color === c ? ' on' : '')} style={{ background: c }} onClick={() => onChange({ color: c })} aria-label={c} />
            ))}
          </div>
          <label>Type</label>
          <select value={card.type} onChange={(e) => onChange({ type: e.target.value })}>
            {CARD_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
        <div className="form grow">
          <label>Name / title</label>
          <input autoFocus dir="auto" value={card.title} onChange={(e) => onChange({ title: e.target.value })} />
          {fields.map((f) => (
            <div key={f}>
              <label>{f}</label>
              <input dir="auto" value={card.fields?.[f] || ''} onChange={(e) => onChange({ fields: { ...(card.fields || {}), [f]: e.target.value } })} />
            </div>
          ))}
          <label>Notes</label>
          <textarea dir="auto" rows={7} value={card.body || ''} onChange={(e) => onChange({ body: e.target.value })} />
          <div className="modal-actions">
            <button className="ghost danger" onClick={onDelete}>Delete card</button>
            <button className="primary" onClick={onClose}>Done</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
