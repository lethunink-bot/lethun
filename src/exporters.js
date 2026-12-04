import JSZip from 'jszip';
import { escapeHtml, trimOf } from './model.js';

const FILE_RE = /\/api\/file\?p=([^"'&\s)]+)/;

function safeName(s) {
  return (s || 'book').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) || 'book';
}

function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* Turn editor HTML into well-formed XHTML for the ebook */
function toXhtml(html) {
  const doc = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html');
  const ser = new XMLSerializer();
  return [...doc.body.childNodes]
    .map((n) => ser.serializeToString(n))
    .join('\n')
    .replace(/ xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/g, '');
}

function xhtmlPage(title, body, { lang, dir, css = 'style.css', extraHead = '' }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}" dir="${dir}">
<head><meta charset="UTF-8"/><title>${escapeHtml(title)}</title><link rel="stylesheet" type="text/css" href="${css}"/>${extraHead}</head>
<body dir="${dir}">
${body}
</body>
</html>`;
}

export async function exportEpub(book, teamFonts = [], onProgress = () => {}) {
  const zip = new JSZip();
  const lang = book.language || (book.direction === 'rtl' ? 'dv' : 'en');
  const dir = book.direction === 'rtl' ? 'rtl' : 'ltr';
  const uid = `urn:uuid:${book.id}-${Date.now()}`;
  const manifest = [];
  const spine = [];
  const navItems = [];
  const images = new Map(); // path -> epub file name
  let imgNo = 0;

  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`
  );

  const useImage = (path) => {
    if (!images.has(path)) {
      const ext = (path.split('.').pop() || 'jpg').toLowerCase();
      images.set(path, `images/img${++imgNo}.${ext === 'jpeg' ? 'jpg' : ext}`);
    }
    return images.get(path);
  };
  const swapImages = (html) =>
    (html || '').replace(new RegExp(FILE_RE.source, 'g'), (_, enc) => useImage(decodeURIComponent(enc)));

  // fonts: embed team fonts the book uses
  const f = book.font || {};
  const fontFaces = [];
  const BUNDLED = { Faruma: 'https://cdn.jsdelivr.net/npm/@javaabu/onu@0.4.0/src/styles/fonts/faruma.woff2', 'MV Faseyha': 'https://cdn.jsdelivr.net/npm/@javaabu/onu@0.4.0/src/styles/fonts/mv-faseyha.woff2' };
  for (const fam of new Set([f.body, f.heading, book.direction === 'rtl' ? 'Faruma' : null])) {
    const tf = teamFonts.find((x) => x.family === fam);
    const url = tf ? `/api/file?p=${encodeURIComponent(tf.path)}` : BUNDLED[fam];
    if (!url) continue;
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const ext = (tf ? tf.path : url).split('.').pop().toLowerCase();
      const name = `fonts/font${fontFaces.length + 1}.${ext}`;
      zip.file(`OEBPS/${name}`, await res.arrayBuffer());
      const mt = { ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' }[ext] || 'application/font-sfnt';
      manifest.push(`<item id="font${fontFaces.length + 1}" href="${name}" media-type="${mt}"/>`);
      fontFaces.push(`@font-face { font-family: '${fam}'; src: url('${name}'); }`);
    } catch {}
  }

  const picture = book.kind === 'picture';
  const css = `${fontFaces.join('\n')}
body { font-family: '${f.body || 'serif'}', serif; line-height: ${f.lineHeight || 1.5}; margin: 0 5%; }
h1, h2, h3, .title { font-family: '${f.heading || f.body || 'serif'}', serif; }
h1.chapter { text-align: center; margin: 2em 0 1.2em; font-size: 1.6em; }
.chnum { text-align: center; font-size: .9em; letter-spacing: .2em; margin-top: 3em; color: #666; }
p { margin: 0; text-indent: 1.3em; }
h1 + p, .chnum + h1 + p, hr + p, p:first-child, blockquote p { text-indent: 0; }
hr { border: 0; text-align: center; margin: 1.2em 0; height: 1em; }
hr:after { content: '⁂'; }
blockquote { margin: 1em 1.5em; font-style: italic; }
img { max-width: 100%; height: auto; display: block; margin: 1em auto; }
.title-page { text-align: center; margin-top: 30%; }
.title-page .title { font-size: 2em; margin-bottom: .4em; }
.title-page .author { font-size: 1.2em; margin-top: 2em; }
.center { text-align: center; }
.small { font-size: .85em; }
.pic-page { text-align: center; page-break-after: always; }
.pic-page img { max-height: 70vh; }
.pic-page p { text-indent: 0; font-size: 1.2em; }
[dir="rtl"] p { text-align: right; }
`;
  zip.file('OEBPS/style.css', css);
  manifest.push('<item id="css" href="style.css" media-type="text/css"/>');

  const add = (id, file, title, body, inNav = true) => {
    zip.file(`OEBPS/${file}`, xhtmlPage(title, body, { lang, dir }));
    manifest.push(`<item id="${id}" href="${file}" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="${id}"/>`);
    if (inNav) navItems.push(`<li><a href="${file}">${escapeHtml(title)}</a></li>`);
  };

  let coverName = null;
  if (book.cover) {
    coverName = useImage(book.cover);
    add('coverpage', 'cover.xhtml', 'Cover', `<div class="center"><img src="${coverName}" alt="${escapeHtml(book.title)}"/></div>`, false);
  }

  const front = book.front || {};
  add(
    'titlepage', 'title.xhtml', book.title,
    `<div class="title-page"><div class="title" dir="auto">${escapeHtml(book.title)}</div>${book.subtitle ? `<div dir="auto">${escapeHtml(book.subtitle)}</div>` : ''}<div class="author" dir="auto">${escapeHtml(book.author || '')}</div></div>`,
    false
  );
  const cpText = front.copyright || `© ${new Date().getFullYear()} ${book.author || ''}. All rights reserved.`;
  add(
    'copyright', 'copyright.xhtml', 'Copyright',
    `<div class="small" style="margin-top:40%">${cpText.split('\n').map((l) => `<p dir="auto">${escapeHtml(l)}</p>`).join('')}${front.isbn ? `<p>ISBN ${escapeHtml(front.isbn)}</p>` : ''}</div>`,
    false
  );
  if (front.dedication) {
    add('dedication', 'dedication.xhtml', 'Dedication', `<div class="center" style="margin-top:35%"><p dir="auto"><em>${escapeHtml(front.dedication).replace(/\n/g, '<br/>')}</em></p></div>`, false);
  }

  if (picture) {
    (book.pages || []).forEach((p, i) => {
      const img = p.image && p.layout !== 'text-only' ? `<img src="${useImage(p.image)}" alt=""/>` : '';
      const text = p.layout !== 'image-only' ? toXhtml(swapImages(p.html)) : '';
      add(`p${i + 1}`, `page${i + 1}.xhtml`, p.label || `Page ${i + 1}`, `<div class="pic-page">${img}${text}</div>`, i === 0);
    });
  } else {
    let n = 0;
    for (const c of book.chapters || []) {
      if (c.type === 'part') {
        add(`part${c.id}`, `part-${c.id}.xhtml`, c.title, `<h1 class="chapter" style="margin-top:40%" dir="auto">${escapeHtml(c.title)}</h1>`);
        continue;
      }
      n++;
      add(`ch${n}`, `chapter${n}.xhtml`, c.title, `<div class="chnum">${n}</div><h1 class="chapter" dir="auto">${escapeHtml(c.title)}</h1>\n${toXhtml(swapImages(c.html))}`);
    }
  }
  if (front.acknowledgements) add('ack', 'acknowledgements.xhtml', 'Acknowledgements', `<h1 class="chapter">Acknowledgements</h1>${front.acknowledgements.split('\n').filter(Boolean).map((l) => `<p dir="auto">${escapeHtml(l)}</p>`).join('')}`);
  if (front.about) add('about', 'about.xhtml', 'About the author', `<h1 class="chapter">About the author</h1>${front.about.split('\n').filter(Boolean).map((l) => `<p dir="auto">${escapeHtml(l)}</p>`).join('')}`);

  // images
  let done = 0;
  for (const [path, name] of images) {
    onProgress(`Adding pictures ${++done}/${images.size}…`);
    try {
      const res = await fetch(`/api/file?p=${encodeURIComponent(path)}`);
      if (!res.ok) continue;
      zip.file(`OEBPS/${name}`, await res.arrayBuffer());
      const ext = name.split('.').pop();
      const mt = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }[ext] || 'image/jpeg';
      const id = name.replace(/\W/g, '_');
      manifest.push(`<item id="${id}" href="${name}" media-type="${mt}"${name === coverName ? ' properties="cover-image"' : ''}/>`);
    } catch {}
  }

  zip.file(
    'OEBPS/nav.xhtml',
    xhtmlPage('Contents', `<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${navItems.join('')}</ol></nav>`, { lang, dir })
  );
  manifest.push('<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>');

  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${lang}" dir="${dir}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">${front.isbn ? `urn:isbn:${escapeHtml(front.isbn.replace(/[^0-9Xx]/g, ''))}` : uid}</dc:identifier>
<dc:title>${escapeHtml(book.title)}</dc:title>
<dc:creator>${escapeHtml(book.author || '')}</dc:creator>
<dc:language>${lang}</dc:language>
<meta property="dcterms:modified">${modified}</meta>
${coverName ? `<meta name="cover" content="${coverName.replace(/\W/g, '_')}"/>` : ''}
</metadata>
<manifest>
${manifest.join('\n')}
</manifest>
<spine page-progression-direction="${dir}">
${spine.join('\n')}
</spine>
</package>`
  );

  onProgress('Packing the ebook…');
  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip', compression: 'DEFLATE' });
  download(blob, `${safeName(book.title)}.epub`);
}

/* A manuscript Word can open (for editors and proofreaders) */
export function exportDoc(book) {
  const rtl = book.direction === 'rtl';
  const f = book.font || {};
  const parts = [];
  parts.push(`<h1 style="text-align:center">${escapeHtml(book.title)}</h1>`);
  if (book.subtitle) parts.push(`<p style="text-align:center">${escapeHtml(book.subtitle)}</p>`);
  parts.push(`<p style="text-align:center">${escapeHtml(book.author || '')}</p><br clear=all style="page-break-before:always">`);
  if (book.kind === 'picture') {
    (book.pages || []).forEach((p, i) => {
      parts.push(`<h3>${escapeHtml(p.label || `Page ${i + 1}`)}</h3>${p.html || ''}`);
      if (p.brief) parts.push(`<p style="color:#666"><i>Picture: ${escapeHtml(p.brief)}</i></p>`);
    });
  } else {
    let n = 0;
    for (const c of book.chapters || []) {
      if (c.type === 'part') {
        parts.push(`<br clear=all style="page-break-before:always"><h1 style="text-align:center">${escapeHtml(c.title)}</h1>`);
        continue;
      }
      n++;
      parts.push(`<br clear=all style="page-break-before:always"><p style="text-align:center;color:#666">${n}</p><h2 style="text-align:center">${escapeHtml(c.title)}</h2>${(c.html || '').replace(/<img[^>]*>/g, '')}`);
    }
  }
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(book.title)}</title>
<style>
@page { size: 8.5in 11in; margin: 1in; }
body { font-family: '${f.body || 'Times New Roman'}', 'Faruma', serif; font-size: 12pt; line-height: 2; direction: ${rtl ? 'rtl' : 'ltr'}; }
p { margin: 0; text-indent: .5in; }
h1, h2, h3 { font-family: '${f.heading || f.body || 'Times New Roman'}', serif; }
hr { border: 0; text-align: center; } hr:after { content: '#'; }
</style></head><body dir="${rtl ? 'rtl' : 'ltr'}">${parts.join('\n')}</body></html>`;
  download(new Blob(['﻿' + html], { type: 'application/msword' }), `${safeName(book.title)} manuscript.doc`);
}

export function exportBackup(book) {
  download(new Blob([JSON.stringify(book, null, 1)], { type: 'application/json' }), `${safeName(book.title)} backup.json`);
}

export function printUrl(book, { mode = 'book', front = true, bleed = false, auto = false } = {}) {
  const q = new URLSearchParams({ mode, front: front ? '1' : '0', bleed: bleed ? '1' : '0', auto: auto ? '1' : '0' });
  return `#/print/${book.id}?${q}`;
}

export function pdfSpecs(book) {
  const t = trimOf(book);
  return t;
}
