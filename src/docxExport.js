/* A real Word document (.docx): headings, bold/italic/underline, right-to-left
   paragraphs for Dhivehi and Arabic, a page break before each chapter. */
import { chapterLabel } from './cover.js';

const RTL_CHARS = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
const LTR_CHARS = /[A-Za-z]/;

function isRtl(el, text, bookRtl) {
  const d = el.getAttribute && el.getAttribute('dir');
  if (d === 'rtl') return true;
  if (d === 'ltr') return false;
  const first = text.match(/[A-Za-z֐-ࣿיִ-﷿ﹰ-﻿]/);
  if (first) return RTL_CHARS.test(first[0]);
  return bookRtl;
}

function safeName(s) {
  return (s || 'book').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) || 'book';
}

export async function exportDocx(book) {
  const d = await import('docx');
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, PageBreak } = d;
  const bookRtl = book.direction === 'rtl';
  let font = book.font?.body || (bookRtl ? 'Faruma' : 'Georgia');
  if (font === 'Noto Sans Thaana') font = 'Faruma';
  const headFont = book.font?.heading === 'Noto Sans Thaana' ? 'Faruma' : book.font?.heading || font;

  const runsOf = (node, fmt, rtl, out) => {
    node.childNodes.forEach((c) => {
      if (c.nodeType === 3) {
        if (c.textContent) out.push(new TextRun({ text: c.textContent, bold: fmt.b, italics: fmt.i, underline: fmt.u ? {} : undefined, font, rightToLeft: rtl }));
      } else if (c.nodeType === 1) {
        const t = c.tagName;
        if (t === 'BR') out.push(new TextRun({ break: 1 }));
        else runsOf(c, { b: fmt.b || t === 'STRONG' || t === 'B', i: fmt.i || t === 'EM' || t === 'I', u: fmt.u || t === 'U' }, rtl, out);
      }
    });
    return out;
  };

  const align = (el, rtl) => {
    const a = (el.getAttribute && el.getAttribute('style')) || '';
    if (/center/.test(a)) return AlignmentType.CENTER;
    if (/justify/.test(a)) return AlignmentType.JUSTIFIED;
    if (/text-align:\s*right/.test(a)) return rtl ? AlignmentType.LEFT : AlignmentType.RIGHT;
    return undefined;
  };

  const htmlToParas = (html) => {
    const doc = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html');
    const paras = [];
    const walk = (el) => {
      for (const c of el.children) {
        const tag = c.tagName;
        const text = c.textContent || '';
        if (tag === 'HR') {
          paras.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200, after: 200 }, children: [new TextRun({ text: book.style?.ornament || '⁂', font })] }));
        } else if (/^H[1-6]$/.test(tag)) {
          const rtl = isRtl(c, text, bookRtl);
          paras.push(new Paragraph({ heading: tag === 'H2' ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3, bidirectional: rtl, children: runsOf(c, { b: true }, rtl, []) }));
        } else if (tag === 'P' || tag === 'LI') {
          const rtl = isRtl(c, text, bookRtl);
          paras.push(
            new Paragraph({
              bidirectional: rtl,
              alignment: align(c, rtl),
              bullet: tag === 'LI' && c.parentElement?.tagName === 'UL' ? { level: 0 } : undefined,
              spacing: { line: 360, after: 120 },
              children: runsOf(c, {}, rtl, []),
            })
          );
        } else if (tag === 'BLOCKQUOTE' || tag === 'UL' || tag === 'OL' || tag === 'DIV') {
          walk(c);
        }
      }
    };
    walk(doc.body);
    return paras;
  };

  const center = (text, opts = {}) =>
    new Paragraph({
      alignment: AlignmentType.CENTER,
      bidirectional: bookRtl,
      spacing: { after: 240 },
      children: [new TextRun({ text, font: opts.font || font, size: opts.size, bold: opts.bold, italics: opts.italics, rightToLeft: bookRtl })],
    });

  const children = [];
  children.push(new Paragraph({ spacing: { before: 2400 }, children: [] }));
  children.push(center(book.title || 'Untitled', { size: 56, bold: true, font: headFont }));
  if (book.subtitle) children.push(center(book.subtitle, { size: 30, italics: true }));
  children.push(center(book.author || '', { size: 28 }));
  const front = book.front || {};
  if (front.dedication) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(new Paragraph({ spacing: { before: 2400 }, children: [] }));
    front.dedication.split('\n').filter(Boolean).forEach((l) => children.push(center(l, { italics: true })));
  }

  if (book.kind === 'picture') {
    (book.pages || []).forEach((p, i) => {
      children.push(new Paragraph({ children: [new PageBreak()] }));
      children.push(new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: p.label || `Page ${i + 1}`, font })] }));
      children.push(...htmlToParas(p.html));
      if (p.brief) children.push(new Paragraph({ children: [new TextRun({ text: `Picture: ${p.brief}`, italics: true, color: '777777', font })] }));
      if (p.notes) children.push(new Paragraph({ bidirectional: bookRtl, children: [new TextRun({ text: `Note: ${p.notes}`, italics: true, color: '777777', font, rightToLeft: bookRtl })] }));
    });
  } else {
    let n = 0;
    for (const c of book.chapters || []) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
      if (c.type === 'part') {
        children.push(new Paragraph({ spacing: { before: 2400 }, children: [] }));
        children.push(center(c.title, { size: 44, bold: true, font: headFont }));
        continue;
      }
      n++;
      const label = chapterLabel(book, n);
      if (label) children.push(center(label, { size: 24 }));
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.CENTER,
          bidirectional: bookRtl,
          spacing: { after: 400 },
          children: [new TextRun({ text: c.title, font: headFont, rightToLeft: bookRtl })],
        })
      );
      children.push(...htmlToParas(c.html));
    }
  }
  for (const [key, title] of [['acknowledgements', bookRtl ? 'ޝުކުރު' : 'Acknowledgements'], ['about', bookRtl ? 'ލިޔުންތެރިޔާގެ ތަޢާރުފު' : 'About the author']]) {
    if (!front[key]) continue;
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, bidirectional: bookRtl, children: [new TextRun({ text: title, font: headFont, rightToLeft: bookRtl })] }));
    front[key].split('\n').filter(Boolean).forEach((l) =>
      children.push(new Paragraph({ bidirectional: bookRtl, spacing: { after: 120 }, children: [new TextRun({ text: l, font, rightToLeft: bookRtl })] }))
    );
  }

  const doc = new Document({
    creator: book.author || 'Qalam',
    title: book.title,
    styles: { default: { document: { run: { font, size: 24 } } } },
    sections: [{ properties: { page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } }, children }],
  });
  const blob = await Packer.toBlob(doc);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${safeName(book.title)}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
