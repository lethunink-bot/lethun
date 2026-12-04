import { useLayoutEffect, useRef, useState } from 'react';
import { fileUrl } from './api.js';

const DPI = 96;

function TextBlock({ page, book, boxed }) {
  return (
    <div
      className={'pf-text' + (boxed ? ' boxed' : '')}
      style={{
        color: page.textColor || '#1A1334',
        fontSize: `${page.textSize || 22}pt`,
        textAlign: page.align || 'center',
        fontFamily: `'${book.font?.body || 'Andika'}', var(--fallback-fonts)`,
        lineHeight: book.font?.lineHeight || 1.4,
      }}
      dangerouslySetInnerHTML={{ __html: page.html }}
    />
  );
}

/* Renders one picture-book page at true size (96 px per inch) and scales it
   to fit its box, so the editor preview matches the printed page exactly. */
export function PageFace({ page, book, trim, bleed = 0, pageNumber }) {
  const W = (trim.w + bleed) * DPI;
  const H = (trim.h + bleed * 2) * DPI;
  const safe = 0.5 * DPI + bleed * DPI;
  const layout = page.layout || 'full-bottom';
  const showImage = layout !== 'text-only' && page.image;
  const showText = layout !== 'image-only' && page.html;
  const full = layout.startsWith('full');
  const pos = layout === 'full-top' ? 'flex-start' : layout === 'full-middle' ? 'center' : 'flex-end';

  return (
    <div
      className="page-face"
      dir={book.direction === 'rtl' ? 'rtl' : 'ltr'}
      style={{ width: W, height: H, background: page.bg || '#fff' }}
    >
      {showImage && full && <img className="pf-full" src={fileUrl(page.image)} alt="" />}
      {layout === 'image-top' && (
        <div className="pf-top" style={{ height: '64%' }}>
          {page.image && <img src={fileUrl(page.image)} alt="" />}
        </div>
      )}
      {showText && (
        <div
          className="pf-text-wrap"
          style={{
            justifyContent: full ? pos : layout === 'image-top' ? 'flex-start' : 'center',
            padding: safe,
            paddingTop: layout === 'image-top' ? H * 0.64 + 24 : safe,
          }}
        >
          <TextBlock page={page} book={book} boxed={page.textBox && full} />
        </div>
      )}
      {pageNumber != null && book.pageNumbers && (
        <div className="pf-num" style={{ bottom: 0.3 * DPI + bleed * DPI, fontFamily: `'${book.font?.body || 'Andika'}'` }}>{pageNumber}</div>
      )}
    </div>
  );
}

/* A two-page spread drawn as one wide picture. bleed is added on the two
   outer edges only; the middle (the fold) has none. */
export function SpreadFace({ page, book, trim, bleed = 0, guides = false }) {
  const half = (trim.w + bleed) * DPI;
  const H = (trim.h + bleed * 2) * DPI;
  const outer = 0.5 * DPI + bleed * DPI;
  const inner = 0.6 * DPI; // keep words away from the fold
  const edge = 0.5 * DPI + bleed * DPI;
  const layout = page.layout || 'wide-first';
  const wide = layout.startsWith('wide');
  const textHalf = layout === 'wide-first' || layout === 'split-text-first' ? 0 : layout === 'wide-none' ? -1 : 1;
  const picHalf = layout === 'split-pic-first' ? 0 : layout === 'split-text-first' ? 1 : -1;
  const pos = page.textPos === 'top' ? 'flex-start' : page.textPos === 'middle' ? 'center' : 'flex-end';

  const halfStyle = (i) => ({
    width: half,
    height: H,
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: wide ? pos : 'center',
    paddingTop: edge,
    paddingBottom: edge,
    paddingInlineStart: i === 0 ? outer : inner,
    paddingInlineEnd: i === 0 ? inner : outer,
  });

  return (
    <div
      className="spread-face"
      dir={book.direction === 'rtl' ? 'rtl' : 'ltr'}
      style={{ width: half * 2, height: H, background: page.bg || '#fff', position: 'relative', display: 'flex', overflow: 'hidden' }}
    >
      {wide && page.image && <img className="pf-full" src={fileUrl(page.image)} alt="" />}
      {[0, 1].map((i) => (
        <div key={i} style={halfStyle(i)}>
          {picHalf === i && page.image && <img className="pf-full" src={fileUrl(page.image)} alt="" />}
          {textHalf === i && page.html && <TextBlock page={page} book={book} boxed={wide && page.textBox} />}
        </div>
      ))}
      {guides && <div className="fold-line" />}
    </div>
  );
}

/* One printed page cut from a spread. half 0 = first in reading order. */
export function SpreadHalf({ page, book, trim, bleed = 0, half }) {
  const w = (trim.w + bleed) * DPI;
  const H = (trim.h + bleed * 2) * DPI;
  const rtl = book.direction === 'rtl';
  const physicalRight = rtl ? half === 0 : half === 1;
  return (
    <div style={{ width: w, height: H, overflow: 'hidden', position: 'relative' }}>
      <div style={{ position: 'absolute', top: 0, left: physicalRight ? -w : 0 }}>
        <SpreadFace page={page} book={book} trim={trim} bleed={bleed} />
      </div>
    </div>
  );
}

export default function PageCanvas({ page, book, trim, maxHeight, className = '', pageNumber, guides = false }) {
  const box = useRef(null);
  const [scale, setScale] = useState(0.2);
  const spread = !!page.spread;
  const W = trim.w * DPI * (spread ? 2 : 1);
  const H = trim.h * DPI;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      let s = w / W;
      if (maxHeight && H * s > maxHeight) s = maxHeight / H;
      setScale(s);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [W, H, maxHeight]);

  return (
    <div ref={box} className={'page-canvas ' + className} dir="ltr">
      <div style={{ width: W * scale, height: H * scale, overflow: 'hidden', margin: '0 auto', borderRadius: 4 }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          {spread ? (
            <SpreadFace page={page} book={book} trim={trim} guides={guides} />
          ) : (
            <PageFace page={page} book={book} trim={trim} pageNumber={pageNumber} />
          )}
        </div>
      </div>
    </div>
  );
}
