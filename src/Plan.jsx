import { useState } from 'react';
import { SortableArea, SortableItem } from './dnd.jsx';
import { newChapter, STATUSES, uid } from './model.js';

export function StatusDot({ status }) {
  const s = STATUSES.find((x) => x.id === status) || STATUSES[0];
  return <span className="status-dot" style={{ background: s.color }} title={s.label} />;
}

export default function Plan({ book, update, patchItem }) {
  const [mode, setMode] = useState(() => localStorage.getItem('qalam:planMode') || 'list');
  const [open, setOpen] = useState(null);
  const chapters = book.chapters || [];

  const setModeSaved = (m) => {
    setMode(m);
    localStorage.setItem('qalam:planMode', m);
  };

  const add = (type) =>
    update((b) => {
      const n = (b.chapters || []).filter((c) => c.type === type).length + 1;
      return { ...b, chapters: [...(b.chapters || []), newChapter(n, type)] };
    });

  const remove = (c) => {
    if (c.words > 0 && !confirm(`Delete “${c.title}” and its ${c.words} words? (Older copies stay in History.)`)) return;
    update((b) => ({ ...b, chapters: b.chapters.filter((x) => x.id !== c.id) }));
  };

  const duplicate = (c) =>
    update((b) => {
      const i = b.chapters.findIndex((x) => x.id === c.id);
      const copy = { ...c, id: uid(), title: c.title + ' (copy)' };
      const list = [...b.chapters];
      list.splice(i + 1, 0, copy);
      return { ...b, chapters: list };
    });

  const reorder = (list) => update((b) => ({ ...b, chapters: list }));
  const real = chapters.filter((c) => c.type !== 'part');
  const done = real.filter((c) => c.status === 'final').length;

  let chapterNo = 0;
  return (
    <div className="view plan">
      <div className="view-head">
        <div>
          <h2>Plan</h2>
          <p className="muted">
            {real.length} chapters · {done} final · drag <span className="handle-hint">⋮⋮</span> to reorder
          </p>
        </div>
        <div className="row gap wrap">
          <div className="seg">
            <button className={mode === 'list' ? 'on' : ''} onClick={() => setModeSaved('list')}>Outline</button>
            <button className={mode === 'cards' ? 'on' : ''} onClick={() => setModeSaved('cards')}>Corkboard</button>
          </div>
          <button className="ghost" onClick={() => add('part')}>＋ Part</button>
          <button className="primary" onClick={() => add('chapter')}>＋ Chapter</button>
        </div>
      </div>

      <div className="legend">
        {STATUSES.map((s) => (
          <span key={s.id}><StatusDot status={s.id} /> {s.label}</span>
        ))}
      </div>

      {chapters.length === 0 && <div className="empty small">No chapters yet. Add your first one.</div>}

      <SortableArea items={chapters} onReorder={reorder} grid={mode === 'cards'}>
        <div className={mode === 'cards' ? 'corkboard' : 'outline'}>
          {chapters.map((c) => {
            if (c.type !== 'part') chapterNo++;
            const no = chapterNo;
            if (c.type === 'part') {
              return (
                <SortableItem key={c.id} id={c.id} className={'part-row' + (mode === 'cards' ? ' span-all' : '')}>
                  {(h) => (
                    <>
                      <span className="handle" {...h}>⋮⋮</span>
                      <input className="part-title" dir="auto" value={c.title} onChange={(e) => patchItem('chapters', c.id, { title: e.target.value })} />
                      <button className="icon-btn" title="Delete part" onClick={() => remove(c)}>✕</button>
                    </>
                  )}
                </SortableItem>
              );
            }
            if (mode === 'cards') {
              return (
                <SortableItem key={c.id} id={c.id} className="index-card">
                  {(h) => (
                    <>
                      <div className="card-top" {...h}>
                        <StatusDot status={c.status} />
                        <span className="muted small">#{no}</span>
                        <span className="grow" />
                        <span className="muted small">{(c.words || 0).toLocaleString()} w</span>
                      </div>
                      <input className="card-title" dir="auto" value={c.title} onChange={(e) => patchItem('chapters', c.id, { title: e.target.value })} />
                      <textarea dir="auto" value={c.synopsis || ''} placeholder="What happens in this chapter?" onChange={(e) => patchItem('chapters', c.id, { synopsis: e.target.value })} />
                      <div className="card-foot">
                        <select value={c.status} onChange={(e) => patchItem('chapters', c.id, { status: e.target.value })}>
                          {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                        </select>
                        <a className="link" href={`#/book/${book.id}/write/${c.id}`}>Write →</a>
                      </div>
                    </>
                  )}
                </SortableItem>
              );
            }
            const isOpen = open === c.id;
            return (
              <SortableItem key={c.id} id={c.id} className={'chapter-row' + (isOpen ? ' open' : '')}>
                {(h) => (
                  <>
                    <div className="chapter-line">
                      <span className="handle" {...h} title="Drag to reorder">⋮⋮</span>
                      <StatusDot status={c.status} />
                      <span className="num muted">{no}</span>
                      <input className="chapter-title" dir="auto" value={c.title} onChange={(e) => patchItem('chapters', c.id, { title: e.target.value })} />
                      <span className="muted small hide-sm">{(c.words || 0).toLocaleString()} words</span>
                      <button className="icon-btn" title="Details" onClick={() => setOpen(isOpen ? null : c.id)}>{isOpen ? '▴' : '▾'}</button>
                      <a className="ghost small btn" href={`#/book/${book.id}/write/${c.id}`}>Write</a>
                    </div>
                    {isOpen && (
                      <div className="chapter-details">
                        <label>Synopsis</label>
                        <textarea dir="auto" value={c.synopsis || ''} placeholder="What happens in this chapter?" onChange={(e) => patchItem('chapters', c.id, { synopsis: e.target.value })} />
                        <div className="row gap wrap">
                          <div>
                            <label>Status</label>
                            <select value={c.status} onChange={(e) => patchItem('chapters', c.id, { status: e.target.value })}>
                              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                            </select>
                          </div>
                          <div>
                            <label>Point of view / main character</label>
                            <input dir="auto" value={c.pov || ''} onChange={(e) => patchItem('chapters', c.id, { pov: e.target.value })} />
                          </div>
                          <div>
                            <label>Word target</label>
                            <input type="number" min="0" value={c.target || ''} onChange={(e) => patchItem('chapters', c.id, { target: Number(e.target.value) || 0 })} />
                          </div>
                        </div>
                        <div className="row gap">
                          <button className="ghost small" onClick={() => duplicate(c)}>Duplicate</button>
                          <button className="ghost small danger" onClick={() => remove(c)}>Delete</button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </SortableItem>
            );
          })}
        </div>
      </SortableArea>
    </div>
  );
}
