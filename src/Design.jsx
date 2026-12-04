import { useLayoutEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { useApp } from './App.jsx';
import { COLORS } from './model.js';
import { prepareImage } from './images.js';
import { PAPERS, THEMES, ORNAMENTS, coverSpec, estimatePages, chapterLabel } from './cover.js';
import { CoverSheet } from './CoverPrint.jsx';
import { printUrl } from './exporters.js';
import './features.css';
import './themes.css';

function Scaled({ width, height, children, max = 560 }) {
  const ref = useRef(null);
  const [scale, setScale] = useState(0.3);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const m = () => setScale(Math.min(el.clientWidth / width, max / height));
    m();
    const ro = new ResizeObserver(m);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height, max]);
  return (
    <div ref={ref} className="scaled" dir="ltr">
      <div style={{ width: width * scale, height: height * scale, overflow: 'hidden', margin: '0 auto' }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>{children}</div>
      </div>
    </div>
  );
}

export default function Design({ book, patch, save }) {
  const { toast } = useApp();
  const fileRef = useRef(null);
  const backRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const style = book.style || {};
  const cs = book.coverSpec || {};
  const s = coverSpec(book);
  const picture = book.kind === 'picture';
  const setStyle = (p) => patch({ style: { ...style, ...p } });
  const setCover = (p) => patch({ coverSpec: { ...cs, ...p } });
  const rtl = book.direction === 'rtl';

  const upload = async (file, side = 'front') => {
    if (!file) return;
    setBusy(side);
    try {
      const img = await prepareImage(file, 3600);
      const path = await api.upload(`img/${book.id}`, img, { name: file.name, contentType: img.type });
      if (side === 'back') setCover({ backImage: path });
      else patch({ cover: path });
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };

  const openCover = async () => {
    const win = window.open('', '_blank');
    try {
      await save({ force: true });
    } catch {}
    const url = `${window.location.origin}${window.location.pathname}${printUrl(book, { mode: 'cover' })}`;
    if (win) win.location.href = url;
    else window.location.href = url;
  };

  return (
    <div className="view design">
      <div className="view-head">
        <div>
          <h2>Design</h2>
          <p className="muted">How the printed book looks inside, and the full cover for the printer.</p>
        </div>
      </div>

      {!picture && (
        <section className="panel">
          <h3>Book style</h3>
          <div className="theme-grid">
            {THEMES.map((t) => (
              <button key={t.id} className={'theme-card' + ((style.theme || 'classic') === t.id ? ' on' : '')} onClick={() => setStyle({ theme: t.id })}>
                <div className="theme-preview">
                  <div className={`book-print theme-${t.id}`} style={{ '--scene': `'${style.ornament || '⁂'}'` }} dir={rtl ? 'rtl' : 'ltr'}>
                    <div className="chapter">
                      <div className="ch-head">
                        <div className="ch-num">{chapterLabel(book, 1) || ' '}</div>
                        <h2 className="ch-title">{(book.chapters || []).find((c) => c.type !== 'part')?.title || 'The Garden'}</h2>
                      </div>
                      <div className="ch-body">
                        <p>It was a sunny morning, and the garden was full of flowers.</p>
                        <hr />
                        <p>Later that day, the butterflies came.</p>
                      </div>
                    </div>
                  </div>
                </div>
                <strong>{t.label}</strong>
                <span className="muted small">{t.note}</span>
              </button>
            ))}
          </div>
          <div className="row gap wrap">
            <div>
              <label>Scene break</label>
              <div className="ornaments">
                {ORNAMENTS.map((o) => (
                  <button key={o} className={'ornament' + ((style.ornament || '⁂') === o ? ' on' : '')} onClick={() => setStyle({ ornament: o })}>{o}</button>
                ))}
              </div>
            </div>
            <div>
              <label>Chapter numbers</label>
              <select value={style.numbers || 'number'} onChange={(e) => setStyle({ numbers: e.target.value })}>
                <option value="number">1, 2, 3</option>
                <option value="word">{rtl ? 'ބާބު 1' : 'Chapter One'}</option>
                <option value="none">No number</option>
              </select>
            </div>
          </div>
          <label className="check">
            <input type="checkbox" checked={style.heads !== false} onChange={(e) => setStyle({ heads: e.target.checked })} /> Book title and author at the top of each page (not on the title, copyright, dedication or contents pages)
          </label>
          <p className="hint">Scene breaks are the ⁂ button in the editor toolbar. More print settings (page size, fonts, drop caps) are in Settings.</p>
        </section>
      )}

      <section className="panel">
        <h3>Full cover for printing</h3>
        <p className="muted small">
          Back, spine and front in one sheet, sized for KDP and IngramSpark: {s.width} × {s.height} in, spine {s.spine} in for {s.pages} pages
          {s.estimated ? ' (estimated)' : ''}.{rtl ? ' Dhivehi and Arabic books open from the right, so the front is on the left.' : ''}
        </p>
        <div className="cover-layout">
          <div className="cover-preview">
            <Scaled width={s.width * 96} height={s.height * 96} max={420}>
              <CoverSheet book={book} guides />
            </Scaled>
            <p className="hint center">Dotted line: trim edge. Dashed lines: spine folds. Keep words inside the trim edge.</p>
            <button className="primary" onClick={openCover}>Open cover PDF</button>
          </div>
          <div className="form cover-form">
            <label>Front cover picture</label>
            <div className="row gap wrap">
              <button className="ghost small" onClick={() => fileRef.current?.click()} disabled={!!busy}>{busy === 'front' ? 'Uploading…' : book.cover ? 'Replace picture' : 'Upload picture'}</button>
              {book.cover && <button className="ghost small" onClick={() => patch({ cover: null })}>Remove</button>}
            </div>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files[0]); e.target.value = ''; }} />
            <p className="hint">About {Math.round((s.t.w + 0.125) * 300)} × {Math.round((s.t.h + 0.25) * 300)} px.</p>
            <label className="check">
              <input type="checkbox" checked={cs.titleOnFront ?? !book.cover} onChange={(e) => setCover({ titleOnFront: e.target.checked })} /> Print the title and author on the front
            </label>
            <label>Back cover picture</label>
            <div className="row gap wrap">
              <button className="ghost small" onClick={() => backRef.current?.click()} disabled={!!busy}>{busy === 'back' ? 'Uploading…' : cs.backImage ? 'Replace back picture' : 'Upload back picture'}</button>
              {cs.backImage && <button className="ghost small" onClick={() => setCover({ backImage: null })}>Remove</button>}
            </div>
            <input ref={backRef} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files[0], 'back'); e.target.value = ''; }} />
            <p className="hint">Optional. A finished back cover design, same size as the front. Leave it empty to use a plain colour with your blurb.</p>
            {cs.backImage && (
              <label className="check">
                <input type="checkbox" checked={!!cs.textOnBack} onChange={(e) => setCover({ textOnBack: e.target.checked })} /> Also print the blurb on top of the back picture
              </label>
            )}
            <label>Back cover text (blurb)</label>
            <textarea dir="auto" rows={5} value={cs.blurb || ''} onChange={(e) => setCover({ blurb: e.target.value })} placeholder="A short, warm description of the story…" />
            <label>About the author (short)</label>
            <textarea dir="auto" rows={2} value={cs.bio || ''} onChange={(e) => setCover({ bio: e.target.value })} />
            <label>Cover colour</label>
            <div className="swatches">
              {COLORS.map((c) => (
                <button key={c} className={'swatch' + ((cs.bg || book.color) === c ? ' on' : '')} style={{ background: c }} onClick={() => setCover({ bg: c, backBg: c, spineBg: c })} aria-label={c} />
              ))}
            </div>
            <label>Text colour</label>
            <div className="swatches">
              {['#FFFFFF', '#1A1334', '#FCBF54', '#FFF8EC'].map((c) => (
                <button key={c} className={'swatch' + ((cs.ink || '#FFFFFF') === c ? ' on' : '')} style={{ background: c }} onClick={() => setCover({ ink: c })} aria-label={c} />
              ))}
            </div>
            <label>Paper</label>
            <select value={s.paper.id} onChange={(e) => setCover({ paper: e.target.value })}>
              {PAPERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <label>Number of pages</label>
            <input type="number" min="24" step="2" value={cs.pages || ''} placeholder={`About ${estimatePages(book)} (estimate)`} onChange={(e) => setCover({ pages: Number(e.target.value) || 0 })} />
            <p className="hint">Type the real page count from your interior PDF before you order. The spine width depends on it.</p>
            {!s.spineText && <p className="hint">Books under 79 pages are too thin for words on the spine, so the spine stays plain.</p>}
            <label className="check">
              <input type="checkbox" checked={cs.barcode !== false} onChange={(e) => setCover({ barcode: e.target.checked })} /> Leave space for the barcode
            </label>
          </div>
        </div>
      </section>
    </div>
  );
}
