import { fileUrl } from './api.js';
import { coverSpec } from './cover.js';

const DPI = 96;

/* The whole printed cover: back + spine + front, with bleed all round.
   Dhivehi and Arabic books open the other way, so the front is on the left. */
export function CoverSheet({ book, guides = false }) {
  const s = coverSpec(book);
  const c = book.coverSpec || {};
  const rtl = book.direction === 'rtl';
  const W = s.width * DPI;
  const H = s.height * DPI;
  const panel = (s.t.w + s.bleed) * DPI; // each cover panel including its outer bleed
  const spineW = s.spine * DPI;
  const safe = 0.375 * DPI;
  const bg = c.bg || book.color || '#710461';
  const ink = c.ink || '#FFFFFF';
  const font = `'${book.font?.heading || 'Playfair Display'}', var(--fallback-fonts)`;
  const body = `'${book.font?.body || 'Literata'}', var(--fallback-fonts)`;

  const front = (
    <div className="cv-panel cv-front" style={{ width: panel, height: H, background: bg }}>
      {book.cover && <img src={fileUrl(book.cover)} alt="" />}
      {(c.titleOnFront ?? !book.cover) && (
        <div className="cv-front-text" dir="auto" style={{ padding: safe + s.bleed * DPI, color: ink, fontFamily: font }}>
          <div className="cv-title">{book.title}</div>
          {book.subtitle && <div className="cv-sub">{book.subtitle}</div>}
          <div className="grow" />
          <div className="cv-author">{book.author}</div>
        </div>
      )}
    </div>
  );

  const back = (
    <div className="cv-panel cv-back" style={{ width: panel, height: H, background: c.backBg || bg, color: ink }}>
      {c.backImage && <img className="cv-back-img" src={fileUrl(c.backImage)} alt="" />}
      {(!c.backImage || c.textOnBack) && <div className="cv-back-text" dir="auto" style={{ padding: safe + s.bleed * DPI, fontFamily: body }}>
        {(c.blurb || '').split('\n').filter(Boolean).map((p, i) => (
          <p key={i} dir="auto">{p}</p>
        ))}
        {c.bio && <p className="cv-bio" dir="auto">{c.bio}</p>}
      </div>}
      {c.barcode !== false && (
        <div
          className="cv-barcode"
          style={{
            width: 2 * DPI,
            height: 1.2 * DPI,
            bottom: safe + s.bleed * DPI,
            [rtl ? 'left' : 'right']: safe,
          }}
        >
          {guides ? 'Barcode space' : ''}
        </div>
      )}
    </div>
  );

  const spine = (
    <div className="cv-spine" style={{ width: spineW, height: H, background: c.spineBg || bg, color: ink, fontFamily: font }}>
      {s.spineText && c.spineText !== false && (
        <div className="cv-spine-text" style={{ fontSize: Math.min(spineW * 0.45, 22) }}>
          <span>{book.title}</span>
          <span className="cv-spine-author">{book.author}</span>
        </div>
      )}
    </div>
  );

  return (
    <div className="cover-sheet" style={{ width: W, height: H }}>
      {rtl ? [front, spine, back].map((x, i) => <div key={i} style={{ display: 'contents' }}>{x}</div>) : [back, spine, front].map((x, i) => <div key={i} style={{ display: 'contents' }}>{x}</div>)}
      {guides && (
        <>
          <div className="cv-guide" style={{ inset: s.bleed * DPI }} />
          <div className="cv-fold" style={{ left: panel }} />
          <div className="cv-fold" style={{ left: panel + spineW }} />
        </>
      )}
    </div>
  );
}

export function coverPageCss(book) {
  const s = coverSpec(book);
  return `@page { size: ${s.width}in ${s.height}in; margin: 0; }
    @media print {
      html, body, #root { height: auto !important; min-height: 0 !important; }
      .print-page { min-height: 0 !important; }
      .print-root.cover { height: ${s.height}in !important; overflow: hidden; padding: 0 !important; }
    }`;
}
