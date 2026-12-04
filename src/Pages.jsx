import { useRef, useState } from 'react';
import { SortableArea, SortableItem } from './dnd.jsx';
import PageCanvas from './PageCanvas.jsx';
import Editor from './Editor.jsx';
import { newPage, PAGE_LAYOUTS, trimOf, uid, COLORS } from './model.js';
import { SPREAD_LAYOUTS, printPlan, pageNumbersOf } from './spreads.js';
import { api } from './api.js';
import { prepareImage } from './images.js';
import { useApp } from './App.jsx';
import './extra.css';

const TEXT_COLORS = ['#1A1334', '#FFFFFF', '#710461', '#022B7A', '#077353', '#EC0E47', '#FCBF54'];

export default function Pages({ book, update, patchItem, sub, rev }) {
  const { toast } = useApp();
  const pages = book.pages || [];
  const [selected, setSelected] = useState(sub || pages[0]?.id);
  const page = pages.find((p) => p.id === selected) || pages[0];
  const trim = trimOf(book);
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const rtl = book.direction === 'rtl';
  const plan = printPlan(book);
  const problemCount = Object.keys(plan.problems).length;

  const add = (spread = false) => {
    const p = newPage(pages.length + 1);
    if (spread) Object.assign(p, { spread: true, layout: 'wide-first', label: `Spread ${pages.filter((x) => x.spread).length + 1}` });
    update((b) => ({ ...b, pages: [...(b.pages || []), p] }));
    setSelected(p.id);
  };
  const duplicate = () => {
    const copy = { ...page, id: uid(), label: page.label + ' copy' };
    update((b) => {
      const i = b.pages.findIndex((x) => x.id === page.id);
      const list = [...b.pages];
      list.splice(i + 1, 0, copy);
      return { ...b, pages: list };
    });
    setSelected(copy.id);
  };
  const remove = () => {
    if (!confirm('Delete this page? (Older copies stay in History.)')) return;
    const i = pages.findIndex((x) => x.id === page.id);
    update((b) => ({ ...b, pages: b.pages.filter((x) => x.id !== page.id) }));
    setSelected(pages[i + 1]?.id || pages[i - 1]?.id);
  };
  const set = (p) => patchItem('pages', page.id, p);
  const setSpread = (on) =>
    set(on ? { spread: true, layout: 'wide-first' } : { spread: false, layout: 'full-bottom' });

  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const img = await prepareImage(file, page.spread ? 6000 : 3600);
      const path = await api.upload(`img/${book.id}`, img, { name: file.name, contentType: img.type });
      set({ image: path });
    } catch (e) {
      toast(e.message);
    } finally {
      setUploading(false);
    }
  };

  if (!page) {
    return (
      <div className="empty">
        <h2>No pages yet</h2>
        <button className="primary" onClick={() => add()}>＋ Add the first page</button>
      </div>
    );
  }

  const layouts = page.spread ? SPREAD_LAYOUTS : PAGE_LAYOUTS;
  const hasText = page.spread ? page.layout !== 'wide-none' : page.layout !== 'image-only';
  const artW = Math.round((trim.w * (page.spread ? 2 : 1) + (page.spread ? 0.25 : 0.125)) * 300);
  const artH = Math.round((trim.h + 0.25) * 300);

  return (
    <div className="pages-view">
      <aside className="page-strip">
        <div className="nav-head">
          <strong>{plan.total} printed pages</strong>
          <button className="icon-btn" title="Add page" onClick={() => add()}>＋</button>
        </div>
        {problemCount > 0 && <p className="warn">{problemCount} spread{problemCount > 1 ? 's' : ''} won't face each other. They're marked in red.</p>}
        <SortableArea items={pages} onReorder={(list) => update((b) => ({ ...b, pages: list }))} grid>
          <div className="thumbs" dir={rtl ? 'rtl' : 'ltr'}>
            {pages.map((p) => (
              <SortableItem
                key={p.id}
                id={p.id}
                className={'thumb' + (p.id === page.id ? ' on' : '') + (p.spread ? ' spread' : '') + (plan.problems[p.id] ? ' bad' : '')}
              >
                {(h) => (
                  <div {...h} onClick={() => setSelected(p.id)} role="button" tabIndex={0} title={p.label}>
                    <PageCanvas page={p} book={book} trim={trim} guides={p.spread} />
                    <span className="thumb-label">
                      {pageNumbersOf(plan, p.id)}
                      {!p.image && p.layout !== 'text-only' ? ' · needs art' : ''}
                    </span>
                  </div>
                )}
              </SortableItem>
            ))}
          </div>
        </SortableArea>
        <div className="row gap">
          <button className="ghost small grow" onClick={() => add(false)}>＋ Page</button>
          <button className="ghost small grow" onClick={() => add(true)}>＋ Spread</button>
        </div>
        <p className="hint">Pages 1–2 of the printed book are the title and copyright pages.</p>
      </aside>

      <section className="page-stage">
        {plan.problems[page.id] && <p className="warn">{plan.problems[page.id]}</p>}
        <PageCanvas
          page={page}
          book={book}
          trim={trim}
          guides={page.spread}
          maxHeight={Math.min(page.spread ? 520 : 640, window.innerHeight - 220)}
          className="stage-canvas"
          pageNumber={plan.pages.find((x) => x.item.id === page.id)?.num}
        />
        <p className="muted small center">
          {page.spread ? 'Two-page spread' : 'Single page'} · printed {pageNumbersOf(plan, page.id)} · {trim.w} × {trim.h} in{page.spread ? ' each' : ''} · text stays inside the safe area
          {page.spread && ' · the dashed line is the fold'}
        </p>
      </section>

      <aside className="page-controls">
        <label>Page type</label>
        <div className="kind-toggle">
          <button className={!page.spread ? 'on' : ''} onClick={() => setSpread(false)}>Single page</button>
          <button className={page.spread ? 'on' : ''} onClick={() => setSpread(true)}>Two-page spread</button>
        </div>

        <label>Name</label>
        <input dir="auto" value={page.label || ''} onChange={(e) => set({ label: e.target.value })} />

        <label>Illustration</label>
        <div className="row gap wrap">
          <button className="ghost small" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? 'Uploading…' : page.image ? 'Replace picture' : 'Upload picture'}
          </button>
          {page.image && <button className="ghost small" onClick={() => set({ image: null })}>Remove</button>}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files[0]); e.target.value = ''; }} />
        <p className="hint">
          For sharp printing use about {artW} × {artH} pixels
          {page.spread && page.layout?.startsWith('wide') ? ' (one wide picture for both pages; keep faces away from the middle fold)' : ''}.
        </p>

        <label>Layout</label>
        <select value={page.layout} onChange={(e) => set({ layout: e.target.value })}>
          {layouts.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </select>

        {hasText && (
          <>
            <label>Text on this {page.spread ? 'spread' : 'page'}</label>
            <Editor
              key={page.id + ':' + rev}
              compact
              bookId={book.id}
              html={page.html}
              direction={book.direction}
              font={book.font?.body}
              size={16}
              placeholder={rtl ? 'މި ސަފްހާގައި ލިޔާ…' : 'Words on this page…'}
              onChange={(html, words) => set({ html, words })}
            />
            <div className="row gap wrap">
              <div>
                <label>Text size</label>
                <input type="number" min="10" max="60" value={page.textSize || 22} onChange={(e) => set({ textSize: Number(e.target.value) || 22 })} />
              </div>
              <div>
                <label>Align</label>
                <select value={page.align || 'center'} onChange={(e) => set({ align: e.target.value })}>
                  <option value="start">Start</option>
                  <option value="center">Centre</option>
                  <option value="end">End</option>
                </select>
              </div>
              {page.spread && page.layout?.startsWith('wide') && (
                <div>
                  <label>Text position</label>
                  <select value={page.textPos || 'bottom'} onChange={(e) => set({ textPos: e.target.value })}>
                    <option value="top">Top</option>
                    <option value="middle">Middle</option>
                    <option value="bottom">Bottom</option>
                  </select>
                </div>
              )}
            </div>
            <label>Text colour</label>
            <div className="swatches">
              {TEXT_COLORS.map((c) => (
                <button key={c} className={'swatch' + (page.textColor === c ? ' on' : '')} style={{ background: c }} onClick={() => set({ textColor: c })} aria-label={c} />
              ))}
            </div>
            {(page.spread ? page.layout?.startsWith('wide') : page.layout?.startsWith('full')) && (
              <label className="check">
                <input type="checkbox" checked={!!page.textBox} onChange={(e) => set({ textBox: e.target.checked })} /> Soft white box behind text
              </label>
            )}
          </>
        )}
        <label>Background colour</label>
        <div className="swatches">
          {['#FFFFFF', '#FFF8EC', '#F3EEFB', '#EAF7F1', ...COLORS.slice(0, 6)].map((c) => (
            <button key={c} className={'swatch' + ((page.bg || '#FFFFFF') === c ? ' on' : '')} style={{ background: c }} onClick={() => set({ bg: c })} aria-label={c} />
          ))}
        </div>

        <label>Illustration brief (for the artist or AI tool)</label>
        <textarea dir="auto" rows={4} value={page.brief || ''} placeholder="What should the picture show? Characters, setting, mood, colours…" onChange={(e) => set({ brief: e.target.value })} />

        <label>Notes (not printed)</label>
        <textarea dir="auto" rows={3} value={page.notes || ''} placeholder="Pause & Play prompts, reminders…" onChange={(e) => set({ notes: e.target.value })} />

        <div className="row gap">
          <button className="ghost small" onClick={duplicate}>Duplicate</button>
          <button className="ghost small danger" onClick={remove}>Delete</button>
        </div>
      </aside>
    </div>
  );
}
