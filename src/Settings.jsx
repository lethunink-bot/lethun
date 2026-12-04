import { useRef, useState } from 'react';
import { api, fileUrl } from './api.js';
import { useApp, go } from './App.jsx';
import { BUILTIN_FONTS, COLORS, TRIMS } from './model.js';
import { prepareImage } from './images.js';
import { Cover } from './Library.jsx';

const FONT_GROUPS = [
  { script: 'latin', label: 'English' },
  { script: 'thaana', label: 'Dhivehi' },
  { script: 'arabic', label: 'Arabic' },
];

export function FontSelect({ value, onChange }) {
  const { teamFonts } = useApp();
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} style={{ fontFamily: `'${value}'` }}>
      {FONT_GROUPS.map((g) => {
        const list = BUILTIN_FONTS.filter((f) => f.script === g.script);
        const extra = g.script === 'thaana' ? teamFonts : [];
        return (list.length > 0 || extra.length > 0) && (
          <optgroup key={g.script} label={g.label}>
            {list.map((f) => <option key={f.family} value={f.family}>{f.label}</option>)}
            {extra.map((f) => <option key={f.path} value={f.family}>{f.family}</option>)}
          </optgroup>
        );
      })}
    </select>
  );
}

export default function Settings({ book, patch }) {
  const { toast, teamFonts, refreshFonts, user } = useApp();
  const coverRef = useRef(null);
  const fontRef = useRef(null);
  const [fontName, setFontName] = useState('');
  const [busy, setBusy] = useState('');
  const front = book.front || {};
  const font = book.font || {};
  const setFront = (k) => (e) => patch({ front: { ...front, [k]: e.target.value } });
  const setFont = (k, v) => patch({ font: { ...font, [k]: v } });
  const val = (k) => (e) => patch({ [k]: e.target.value });

  const uploadCover = async (file) => {
    if (!file) return;
    setBusy('cover');
    try {
      const img = await prepareImage(file, 3000);
      const path = await api.upload(`img/${book.id}`, img, { name: file.name, contentType: img.type });
      patch({ cover: path });
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy('');
    }
  };

  const uploadFont = async (file) => {
    if (!file) return;
    const family = (fontName || file.name.replace(/\.[^.]+$/, '')).trim();
    setBusy('font');
    try {
      await api.upload('fonts', file, { name: file.name, family, contentType: 'application/octet-stream' });
      await refreshFonts();
      setFontName('');
      toast(`“${family}” added. Pick it under Fonts.`);
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy('');
    }
  };

  const removeFont = async (f) => {
    if (!confirm(`Remove the font “${f.family}” for the whole team?`)) return;
    await api.deleteFile(f.path).catch((e) => toast(e.message));
    refreshFonts();
  };

  const backup = () => {
    const blob = new Blob([JSON.stringify(book, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(book.title || 'book').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'book'} backup ${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const remove = async () => {
    const typed = prompt(`This deletes “${book.title}”, its history and pictures for everyone.\nType DELETE to confirm.`);
    if (typed !== 'DELETE') return;
    try {
      const r = await api.deleteBook(book.id);
      if (r.left) toast('You left this book. Only its owner can delete it.');
      localStorage.removeItem(`qalam:draft:${book.id}`);
      go('');
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <div className="view settings">
      <div className="view-head">
        <div>
          <h2>Book settings</h2>
          <p className="muted">Details, page size, fonts and the extra pages at the front and back.</p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="panel form">
          <h3>Details</h3>
          <label>Title</label>
          <input dir="auto" value={book.title || ''} onChange={val('title')} />
          <label>Subtitle</label>
          <input dir="auto" value={book.subtitle || ''} onChange={val('subtitle')} />
          <label>Author</label>
          <input dir="auto" value={book.author || ''} onChange={val('author')} />
          <label>Series</label>
          <input dir="auto" value={book.series || ''} onChange={val('series')} />
          <label>Main direction</label>
          <select value={book.direction} onChange={val('direction')}>
            <option value="ltr">Left to right (English)</option>
            <option value="rtl">Right to left (Dhivehi / Arabic)</option>
          </select>
          <label>Language code (for ebooks)</label>
          <select value={book.language || (book.direction === 'rtl' ? 'dv' : 'en')} onChange={val('language')}>
            <option value="en">English</option>
            <option value="dv">Dhivehi</option>
            <option value="ar">Arabic</option>
          </select>
        </section>

        <section className="panel form">
          <h3>Cover</h3>
          <div className="cover-row">
            <Cover book={book} />
            <div>
              <button className="ghost small" onClick={() => coverRef.current?.click()} disabled={busy === 'cover'}>
                {busy === 'cover' ? 'Uploading…' : book.cover ? 'Replace cover' : 'Upload front cover'}
              </button>
              {book.cover && <button className="ghost small" onClick={() => patch({ cover: null })}>Remove</button>}
              <input ref={coverRef} type="file" accept="image/*" hidden onChange={(e) => { uploadCover(e.target.files[0]); e.target.value = ''; }} />
              <p className="hint">Used on the library shelf and in the ebook. Print covers (with spine) are made separately for the printer.</p>
              <label>Shelf colour</label>
              <div className="swatches">
                {COLORS.map((c) => (
                  <button key={c} className={'swatch' + (book.color === c ? ' on' : '')} style={{ background: c }} onClick={() => patch({ color: c })} aria-label={c} />
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="panel form">
          <h3>Page size &amp; layout</h3>
          <label>Trim size</label>
          <select value={book.trim} onChange={val('trim')}>
            {TRIMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            <option value="custom">Custom size…</option>
          </select>
          {book.trim === 'custom' && (
            <div className="row gap">
              <div>
                <label>Width (in)</label>
                <input type="number" step="0.01" min="3" max="14" value={book.customTrim?.w || 6} onChange={(e) => patch({ customTrim: { ...(book.customTrim || { h: 9 }), w: Number(e.target.value) } })} />
              </div>
              <div>
                <label>Height (in)</label>
                <input type="number" step="0.01" min="3" max="14" value={book.customTrim?.h || 9} onChange={(e) => patch({ customTrim: { ...(book.customTrim || { w: 6 }), h: Number(e.target.value) } })} />
              </div>
            </div>
          )}
          <label className="check">
            <input type="checkbox" checked={!!book.bleed} onChange={(e) => patch({ bleed: e.target.checked })} /> Pictures run to the edge (add bleed)
          </label>
          <label className="check">
            <input type="checkbox" checked={book.pageNumbers !== false} onChange={(e) => patch({ pageNumbers: e.target.checked })} /> Page numbers
          </label>
          {book.kind !== 'picture' && (
            <>
              <label className="check">
                <input type="checkbox" checked={!!book.chapterRight} onChange={(e) => patch({ chapterRight: e.target.checked })} /> Start each chapter on a right-hand page
              </label>
              <label className="check">
                <input type="checkbox" checked={!!book.dropCaps} onChange={(e) => patch({ dropCaps: e.target.checked })} /> Big first letter in each chapter (English)
              </label>
              <label className="check">
                <input type="checkbox" checked={book.toc !== false} onChange={(e) => patch({ toc: e.target.checked })} /> Table of contents
              </label>
            </>
          )}
        </section>

        <section className="panel form">
          <h3>Fonts</h3>
          <label>Body text</label>
          <FontSelect value={font.body || 'Literata'} onChange={(v) => setFont('body', v)} />
          <label>Titles &amp; headings</label>
          <FontSelect value={font.heading || 'Playfair Display'} onChange={(v) => setFont('heading', v)} />
          <div className="row gap">
            <div>
              <label>Print size (pt)</label>
              <input type="number" step="0.5" min="7" max="40" value={font.size || 11.5} onChange={(e) => setFont('size', Number(e.target.value) || 11.5)} />
            </div>
            <div>
              <label>Line spacing</label>
              <input type="number" step="0.05" min="1" max="2.5" value={font.lineHeight || 1.5} onChange={(e) => setFont('lineHeight', Number(e.target.value) || 1.5)} />
            </div>
          </div>
          <div className="font-preview">
            <span className="font-preview-tag">Headings preview</span>
            <div className="font-preview-heading" style={{ fontFamily: `'${font.heading || 'Playfair Display'}'` }}>
              <div dir="ltr">Chapter One: The Garden</div>
              <div dir="rtl">ފުރަތަމަ ބާބު: ބަގީޗާ</div>
              <div dir="rtl">الفصل الأول: الحديقة</div>
            </div>
          </div>
          <div className="font-preview">
            <span className="font-preview-tag">Body text preview</span>
            <div className="font-preview-body" style={{ fontFamily: `'${font.body || 'Literata'}'`, lineHeight: font.lineHeight || 1.5 }}>
              <p dir="ltr">The little bird sang a song in the garden, and the twins stopped to listen.</p>
              <p dir="rtl">ކުޑަ ދޫނި ލަވަ ކިޔައިފި.</p>
              <p dir="rtl">غرّد الطائر الصغير في الحديقة.</p>
            </div>
          </div>
        </section>

        <section className="panel form wide-panel">
          <h3>Front &amp; back pages</h3>
          <div className="two-col">
            <div>
              <label>Dedication</label>
              <textarea dir="auto" rows={3} value={front.dedication || ''} onChange={setFront('dedication')} placeholder="For my mother, Haseena…" />
              <label>Copyright page</label>
              <textarea dir="auto" rows={4} value={front.copyright || ''} onChange={setFront('copyright')} placeholder={`© ${new Date().getFullYear()} ${book.author || 'Author'}. All rights reserved.`} />
              <label>ISBN</label>
              <input value={front.isbn || ''} onChange={setFront('isbn')} placeholder="978-…" />
            </div>
            <div>
              <label>Acknowledgements</label>
              <textarea dir="auto" rows={4} value={front.acknowledgements || ''} onChange={setFront('acknowledgements')} />
              <label>About the author</label>
              <textarea dir="auto" rows={5} value={front.about || ''} onChange={setFront('about')} />
            </div>
          </div>
        </section>

        {user.admin && <section className="panel form wide-panel">
          <h3>Studio fonts</h3>
          <p className="muted small">Only you (the studio admin) see this. Fonts you upload here (TTF, OTF or WOFF) appear under Dhivehi in the font list for everyone.</p>
          <div className="row gap wrap">
            <input value={fontName} onChange={(e) => setFontName(e.target.value)} placeholder="Font name (e.g. MV Waheed)" />
            <button className="ghost" onClick={() => fontRef.current?.click()} disabled={busy === 'font'}>
              {busy === 'font' ? 'Uploading…' : 'Upload font file'}
            </button>
            <input ref={fontRef} type="file" accept=".ttf,.otf,.woff,.woff2" hidden onChange={(e) => { uploadFont(e.target.files[0]); e.target.value = ''; }} />
          </div>
          {teamFonts.length > 0 && (
            <ul className="font-list">
              {teamFonts.map((f) => (
                <li key={f.path}>
                  <span style={{ fontFamily: `'${f.family}'` }} dir="auto">{f.family} · ހަސީނާ · Aa</span>
                  <span className="muted small">added by {f.addedBy}</span>
                  <button className="icon-btn" title="Remove font" onClick={() => removeFont(f)}>✕</button>
                </li>
              ))}
            </ul>
          )}
        </section>}

        <section className="panel form wide-panel">
          <h3>Backup &amp; delete</h3>
          <div className="row gap wrap">
            <button className="ghost" onClick={backup}>Download backup (.json)</button>
            <button className="ghost danger" onClick={remove}>Delete this book</button>
          </div>
          <p className="hint">A backup can be imported again from the library. Pictures stay online and are linked from the backup.</p>
        </section>
      </div>
    </div>
  );
}

export { fileUrl };
