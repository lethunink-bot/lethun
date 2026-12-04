import { COLORS, uid } from './model.js';
import { StatusDot } from './Plan.jsx';
import './features.css';

/* Plot timeline: one row per story thread, one column per chapter (or page). */
export default function Timeline({ book, update }) {
  const picture = book.kind === 'picture';
  const cols = picture ? (book.pages || []).map((p, i) => ({ id: p.id, title: p.label || `Page ${i + 1}` })) : (book.chapters || []).filter((c) => c.type !== 'part');
  const tl = book.timeline || { lines: [], cells: {} };

  const setTl = (fn) => update((b) => ({ ...b, timeline: fn(b.timeline || { lines: [], cells: {} }) }));
  const addLine = () =>
    setTl((t) => ({
      ...t,
      lines: [...t.lines, { id: uid(), name: t.lines.length ? `Thread ${t.lines.length + 1}` : 'Main story', color: COLORS[(t.lines.length * 3) % COLORS.length] }],
    }));
  const setLine = (id, p) => setTl((t) => ({ ...t, lines: t.lines.map((l) => (l.id === id ? { ...l, ...p } : l)) }));
  const removeLine = (l) => {
    const used = Object.values(tl.cells[l.id] || {}).some((v) => v && v.trim());
    if (used && !confirm(`Delete “${l.name}” and its notes?`)) return;
    setTl((t) => {
      const cells = { ...t.cells };
      delete cells[l.id];
      return { ...t, lines: t.lines.filter((x) => x.id !== l.id), cells };
    });
  };
  const moveLine = (i, d) =>
    setTl((t) => {
      const lines = [...t.lines];
      const j = i + d;
      if (j < 0 || j >= lines.length) return t;
      [lines[i], lines[j]] = [lines[j], lines[i]];
      return { ...t, lines };
    });
  const setCell = (lineId, colId, v) =>
    setTl((t) => ({ ...t, cells: { ...t.cells, [lineId]: { ...(t.cells[lineId] || {}), [colId]: v } } }));

  return (
    <div className="view timeline">
      <div className="view-head">
        <div>
          <h2>Plot timeline</h2>
          <p className="muted">Each row is a story thread, such as the main plot, a character's journey or a lesson. Each column is a {picture ? 'page' : 'chapter'}.</p>
        </div>
        <button className="primary" onClick={addLine}>＋ Story thread</button>
      </div>

      {cols.length === 0 && <div className="empty small">Add {picture ? 'pages' : 'chapters'} first.</div>}
      {cols.length > 0 && tl.lines.length === 0 && (
        <div className="empty small">
          <p>No story threads yet.</p>
          <button className="ghost" onClick={addLine}>＋ Add the main story</button>
        </div>
      )}

      {cols.length > 0 && tl.lines.length > 0 && (
        <div className="tl-scroll">
          <table className="tl-grid">
            <thead>
              <tr>
                <th className="tl-corner" />
                {cols.map((c, i) => (
                  <th key={c.id} dir="auto">
                    <span className="muted small">{i + 1}</span>
                    {!picture && <StatusDot status={c.status} />} {c.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tl.lines.map((l, i) => (
                <tr key={l.id}>
                  <th className="tl-line" style={{ '--c': l.color }}>
                    <input dir="auto" value={l.name} onChange={(e) => setLine(l.id, { name: e.target.value })} />
                    <div className="row gap">
                      <div className="swatches mini">
                        {COLORS.slice(0, 6).map((c) => (
                          <button key={c} className={'swatch' + (l.color === c ? ' on' : '')} style={{ background: c }} onClick={() => setLine(l.id, { color: c })} aria-label={c} />
                        ))}
                      </div>
                    </div>
                    <div className="row gap">
                      <button className="icon-btn" title="Move up" onClick={() => moveLine(i, -1)}>↑</button>
                      <button className="icon-btn" title="Move down" onClick={() => moveLine(i, 1)}>↓</button>
                      <button className="icon-btn" title="Delete thread" onClick={() => removeLine(l)}>✕</button>
                    </div>
                  </th>
                  {cols.map((c) => {
                    const v = tl.cells[l.id]?.[c.id] || '';
                    return (
                      <td key={c.id} className={v ? 'filled' : ''} style={{ '--c': l.color }}>
                        <textarea dir="auto" value={v} placeholder="…" onChange={(e) => setCell(l.id, c.id, e.target.value)} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
