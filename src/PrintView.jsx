import { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { trimOf } from './model.js';
import { PageFace, SpreadHalf } from './PageCanvas.jsx';
import { printPlan, pageNumbersOf } from './spreads.js';
import { CoverSheet, coverPageCss } from './CoverPrint.jsx';
import { chapterLabel } from './cover.js';
import './themes.css';

/* A print-ready page built with CSS paged media. Chrome / Edge "Save as PDF"
   uses the @page size below, so the PDF comes out at the exact trim size. */
export default function PrintView({ id, query }) {
  const [book, setBook] = useState(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const mode = query.get('mode') || 'book';
  const opts = {
    front: query.get('front') !== '0',
    bleed: query.get('bleed') === '1',
  };

  useEffect(() => {
    api.getBook(id).then((r) => setBook(r.book)).catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    if (!book) return;
    let cancelled = false;
    (async () => {
      await document.fonts.ready;
      const imgs = [...document.querySelectorAll('.print-root img')];
      await Promise.all(imgs.map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; }))));
      await new Promise((r) => setTimeout(r, 300));
      if (cancelled) return;
      setReady(true);
      if (query.get('auto') === '1') window.print();
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book]);

  const css = useMemo(() => (book ? pageCss(book, mode, opts) : ''), [book, mode, opts.bleed]);

  if (error) return <div className="empty"><h2>{error}</h2></div>;
  if (!book) return <div className="loading">Preparing pages…</div>;

  return (
    <div className="print-page">
      <style>{css}</style>
      <div className="print-bar no-print">
        <div>
          <strong>{mode === 'brief' ? 'Illustration brief' : mode === 'cover' ? 'Full cover PDF' : 'Print-ready PDF'}</strong>
          <span className="muted small">
            {' '}· In the print window choose <b>Save as PDF</b>, Margins <b>None</b>, and tick <b>Background graphics</b>. Works best in Chrome or Edge on a computer.
          </span>
        </div>
        <button className="primary" disabled={!ready} onClick={() => window.print()}>{ready ? 'Save as PDF / Print' : 'Loading pictures and fonts…'}</button>
      </div>
      <div className={'print-root ' + mode} lang={book.language || (book.direction === 'rtl' ? 'dv' : 'en')} dir={book.direction === 'rtl' ? 'rtl' : 'ltr'}>
        {mode === 'cover' ? <CoverSheet book={book} /> : mode === 'brief' ? <Brief book={book} /> : book.kind === 'picture' ? <PicturePrint book={book} opts={opts} /> : <ChapterPrint book={book} opts={opts} />}
      </div>
    </div>
  );
}

function pageCss(book, mode, opts) {
  const t = trimOf(book);
  const f = book.font || {};
  const rtl = book.direction === 'rtl';
  if (mode === 'cover') return coverPageCss(book) + ' .print-root.cover { display: flex; justify-content: center; }';
  if (mode === 'brief') {
    return `@page { size: A4; margin: 15mm; } .print-root { font-family: 'Inter', var(--fallback-fonts); }`;
  }
  if (book.kind === 'picture') {
    const bleed = opts.bleed ? 0.125 : 0;
    return `
      @page { size: ${t.w + bleed}in ${t.h + bleed * 2}in; margin: 0; }
      @page textpage { size: ${t.w + bleed}in ${t.h + bleed * 2}in; margin: ${0.6 + bleed}in; }
      @media print { .picture-print .text-pp { height: ${(t.h + bleed * 2 - 2 * (0.6 + bleed) - 0.02).toFixed(3)}in; } }
      .picture-print { font-family: '${f.body || 'Andika'}', var(--fallback-fonts); }
    `;
  }
  // chapter book margins grow a little with page count for the gutter
  const inner = 0.8;
  const outer = 0.6;
  const left = rtl ? inner : outer;
  const right = rtl ? outer : inner;
  const num = book.pageNumbers === false ? 'none' : 'counter(page)';
  const font = `'${f.body || 'Literata'}', var(--fallback-fonts)`;
  // running heads: author on left-hand pages, title on right-hand pages (swapped for right-to-left books)
  const q = (v) => `"${String(v || '').replace(/["\\]/g, '\\$&').replace(/\s+/g, ' ').trim()}"`;
  const headStyle = `font-family: ${font}; font-size: ${Math.max(7.5, (f.size || 11.5) - 3)}pt; color: #555; letter-spacing: .08em; vertical-align: bottom; padding-bottom: .15in;`;
  const heads = book.style?.heads === false ? '' : `
    @page :left { @top-center { content: ${q(rtl ? book.title : book.author)}; ${headStyle} } }
    @page :right { @top-center { content: ${q(rtl ? book.author : book.title)}; ${headStyle} } }
    @page front { @top-center { content: none; } }`;
  // fit the front pages inside the page so small trims don't get blank pages
  const inside = t.h - 0.75 - 0.8 - 0.08;
  const fit = `@media print {
      .title-page, .copyright-page { height: ${inside.toFixed(2)}in !important; }
      .dedication-page { height: ${(inside * 0.75).toFixed(2)}in !important; }
      .part-page { height: ${(inside * 0.9).toFixed(2)}in !important; }
      .ch-head { margin-top: ${Math.min(1.2, inside * 0.18).toFixed(2)}in; }
    }`;
  return heads + fit + `
    @page { size: ${t.w}in ${t.h}in; margin: 0.75in 0.6in 0.8in;
      @bottom-center { content: ${num}; font-family: ${font}; font-size: ${Math.max(8, (f.size || 11.5) - 2)}pt; color: #444; } }
    @page :left { margin-left: ${left}in; margin-right: ${right}in; }
    @page :right { margin-left: ${right}in; margin-right: ${left}in; }
    @page front { @bottom-center { content: none; } }
    .print-root.book { font-family: ${font}; font-size: ${f.size || 11.5}pt; line-height: ${f.lineHeight || 1.5}; color: #111; }
    .print-root.book h1, .print-root.book h2, .print-root.book h3, .print-root.book .ch-title, .print-root.book .tp-title {
      font-family: '${f.heading || f.body || 'Playfair Display'}', var(--fallback-fonts); }
  `;
}

function FrontMatter({ book }) {
  const front = book.front || {};
  const year = new Date().getFullYear();
  return (
    <>
      <section className="fm title-page">
        <div className="tp-title" dir="auto">{book.title}</div>
        {book.subtitle && <div className="tp-sub" dir="auto">{book.subtitle}</div>}
        <div className="tp-author" dir="auto">{book.author}</div>
      </section>
      <section className="fm copyright-page">
        <div className="cp" dir="auto">
          {(front.copyright || `© ${year} ${book.author || ''}. All rights reserved.`).split('\n').map((l, i) => <p key={i} dir="auto">{l}</p>)}
          {front.isbn && <p>ISBN {front.isbn}</p>}
        </div>
      </section>
      {front.dedication && (
        <section className="fm dedication-page">
          <div dir="auto">{front.dedication.split('\n').map((l, i) => <p key={i} dir="auto">{l}</p>)}</div>
        </section>
      )}
    </>
  );
}

function BackMatter({ book }) {
  const front = book.front || {};
  return (
    <>
      {front.acknowledgements && (
        <section className="chapter back">
          <h2 className="ch-title">{book.direction === 'rtl' ? 'ޝުކުރު' : 'Acknowledgements'}</h2>
          {front.acknowledgements.split('\n').filter(Boolean).map((l, i) => <p key={i} dir="auto">{l}</p>)}
        </section>
      )}
      {front.about && (
        <section className="chapter back">
          <h2 className="ch-title">{book.direction === 'rtl' ? 'ލިޔުންތެރިޔާގެ ތަޢާރުފު' : 'About the author'}</h2>
          {front.about.split('\n').filter(Boolean).map((l, i) => <p key={i} dir="auto">{l}</p>)}
        </section>
      )}
    </>
  );
}

function ChapterPrint({ book, opts }) {
  const chapters = book.chapters || [];
  let n = 0;
  return (
    <div
      className={'book-print theme-' + (book.style?.theme || 'classic') + (book.chapterRight ? ' recto' : '') + (book.dropCaps ? ' dropcaps' : '')}
      style={{ '--scene': `'${book.style?.ornament || '⁂'}'` }}
    >
      {opts.front && <FrontMatter book={book} />}
      {opts.front && book.toc !== false && (
        <section className="fm toc-page">
          <h2 className="ch-title">{book.direction === 'rtl' ? 'ފިހުރިސްތު' : 'Contents'}</h2>
          <ol>
            {chapters.map((c) => (c.type === 'part' ? <li key={c.id} className="toc-part" dir="auto">{c.title}</li> : <li key={c.id} dir="auto">{c.title}</li>))}
          </ol>
        </section>
      )}
      {chapters.map((c) => {
        if (c.type === 'part') {
          return (
            <section key={c.id} className="part-page fm">
              <div className="ch-title" dir="auto">{c.title}</div>
            </section>
          );
        }
        n++;
        return (
          <section key={c.id} className="chapter">
            <div className="ch-head">
              <div className="ch-num">{chapterLabel(book, n)}</div>
              <h2 className="ch-title" dir="auto">{c.title}</h2>
            </div>
            <div className="ch-body" dangerouslySetInnerHTML={{ __html: c.html || '' }} />
          </section>
        );
      })}
      {opts.front && <BackMatter book={book} />}
    </div>
  );
}

function PicturePrint({ book, opts }) {
  const trim = trimOf(book);
  const bleed = opts.bleed ? 0.125 : 0;
  const front = book.front || {};
  return (
    <div className="picture-print">
      {opts.front && (
        <>
          <section className="pp text-pp">
            <div className="tp-title" dir="auto" style={{ fontFamily: `'${book.font?.heading || 'Fredoka'}'` }}>{book.title}</div>
            {book.subtitle && <div className="tp-sub" dir="auto">{book.subtitle}</div>}
            <div className="tp-author" dir="auto">{book.author}</div>
          </section>
          <section className="pp text-pp cp-pp">
            <div dir="auto">
              {(front.copyright || `© ${new Date().getFullYear()} ${book.author || ''}. All rights reserved.`).split('\n').map((l, i) => <p key={i} dir="auto">{l}</p>)}
              {front.isbn && <p>ISBN {front.isbn}</p>}
              {front.dedication && <p className="ded" dir="auto">{front.dedication}</p>}
            </div>
          </section>
        </>
      )}
      {printPlan(book, { front: opts.front }).pages.map((pp) => (
        <section className="pp" key={pp.item.id + ':' + pp.half}>
          {pp.half === null ? (
            <PageFace page={pp.item} book={book} trim={trim} bleed={bleed} pageNumber={pp.num} />
          ) : (
            <SpreadHalf page={pp.item} book={book} trim={trim} bleed={bleed} half={pp.half} />
          )}
        </section>
      ))}
    </div>
  );
}

function Brief({ book }) {
  const pages = book.pages || [];
  const cards = (book.board?.cards || []).filter((c) => c.type === 'character' || c.type === 'place');
  const t = trimOf(book);
  const plan = printPlan(book);
  return (
    <div className="brief">
      <h1 dir="auto">{book.title}: illustration brief</h1>
      <p>{plan.total} printed pages · {t.w} × {t.h} in{book.bleed ? ' + 0.125 in bleed' : ''} · single-page art about {Math.round((t.w + 0.125) * 300)} × {Math.round((t.h + 0.25) * 300)} px, two-page spreads about {Math.round((t.w * 2 + 0.25) * 300)} × {Math.round((t.h + 0.25) * 300)} px at 300 dpi · no text in the art.</p>
      {book.coverBrief && (
        <>
          <h2>Cover</h2>
          <p dir="auto">{book.coverBrief}</p>
        </>
      )}
      {cards.length > 0 && (
        <>
          <h2>Characters &amp; places</h2>
          {cards.map((c) => (
            <div key={c.id} className="brief-card">
              <strong dir="auto">{c.title}</strong>
              {Object.entries(c.fields || {}).filter(([, v]) => v).map(([k, v]) => <div key={k} dir="auto"><em>{k}:</em> {v}</div>)}
              {c.body && <div dir="auto">{c.body}</div>}
            </div>
          ))}
        </>
      )}
      <h2>Pages</h2>
      <table>
        <thead><tr><th>Pages</th><th>Text on the page</th><th>What the picture shows</th></tr></thead>
        <tbody>
          {pages.map((p) => (
            <tr key={p.id}>
              <td>{pageNumbersOf(plan, p.id)}</td>
              <td dir="auto" dangerouslySetInnerHTML={{ __html: p.html || '<em>(no text)</em>' }} />
              <td dir="auto">{p.brief || <em>(no brief yet)</em>}<div className="small">{p.spread ? 'Two-page spread · ' : ''}{p.layout}</div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
