/* Reads a manuscript (Word .docx or plain text) and works out its structure:
   books → pages or chapters, cover concepts, prompts, dedication, characters.
   English and Dhivehi text are told apart by their letters, so they can become
   separate editions. Arabic-only lines (du'as) go into every edition. */
import { newBook, newPage, newChapter, countWords, uid, escapeHtml } from './model.js';

const THAANA = /[ހ-޿]/g;
const ARABIC = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/g;
const LATIN = /[A-Za-z]/g;
const count = (s, re) => (s.match(re) || []).length;

export function langOf(text) {
  const t = count(text, THAANA);
  const a = count(text, ARABIC);
  const l = count(text, LATIN);
  if (!t && !a && !l) return null;
  if (t > 0 && t >= l) return 'dv';
  if (l > 0 && l >= a) return 'en';
  if (a > 0) return 'ar';
  return t ? 'dv' : 'en';
}

const words = (s) => (s.trim().match(/\S+/g) || []).length;
const unspace = (s) => s.replace(/(?<=\b[A-Za-z]) (?=[A-Za-z]\b)/g, ''); // "B O O K 1" → "BOOK 1"

const RX = {
  book: /^\s*book\s*(\d+)\b\s*[:.\-–—·]?\s*(.*)$/i,
  bookDv: /^\s*ފޮތް\s*(\d+)\s*[:.\-–—·]?\s*(.*)$/,
  page: /^\s*pages?\s*(\d+)(?:\s*(?:-|–|—|&|and|to)\s*(\d+))?\s*[:.\-–—]?\s*$/i,
  pageDv: /^\s*(?:ޞަފްޙާ|ސަފްހާ)\s*(\d+)(?:\s*(?:-|–|—|&)\s*(\d+))?\s*[:.\-–—]?\s*$/,
  chapter: /^\s*(?:chapter|ބާބު)\s*(\d+|[ivxlc]+|one|two|three|four|five|six|seven|eight|nine|ten)\b\s*[:.\-–—·]?\s*(.*)$/i,
  prompt: /pause\s*&\s*play|ކުޅެލަމާ|ބަލައިލަމާ/i,
  cover: /^\s*★?\s*cover\s*(concept|idea|illustration)|ބޭރުގަނޑުގެ\s*ތަޞައްވުރު/i,
  picture: /^\s*(illustration|picture|art)\s*(note|brief|idea)?s?\s*[:\-–—]/i,
};

const SECTIONS = [
  ['contents', /^(table of )?contents$|^ފިހުރިސްތު$/i],
  ['dedication', /^dedication$|^ޑެޑިކޭޝަން$|^ހަދިޔާ$/i],
  ['characters', /^(character|characters|character profiles|meet the characters)$|^ކެރެކްޓަރުންގެ\s*ތަޢާރަފު$/i],
  ['intro', /introduction$|^foreword$|^preface$|ތަޢާރަފު$|^މުޤައްދިމާ$/i],
  ['afterword', /afterword$|^epilogue$|ނިންމުން$/i],
  ['notes', /notes?( for this edition)?$|^editor.?s notes|ނޯޓު$/i],
  ['ack', /^acknowledg(e)?ments?$|^ޝުކުރު$/i],
  ['about', /^about the author$|^ލިޔުންތެރިޔާގެ\s*ތަޢާރަފު$/i],
];

function sectionOf(text) {
  const t = text.trim().replace(/[:.]$/, '');
  if (words(t) > 7) return null;
  for (const [k, re] of SECTIONS) if (re.test(t)) return k;
  return null;
}

/* ---------- reading files ---------- */

const KEEP = new Set(['STRONG', 'B', 'EM', 'I', 'U', 'BR']);
function cleanInline(node) {
  let out = '';
  node.childNodes.forEach((c) => {
    if (c.nodeType === 3) out += escapeHtml(c.textContent);
    else if (c.nodeType === 1) {
      const tag = c.tagName;
      if (tag === 'BR') out += '<br>';
      else if (KEEP.has(tag)) {
        const t = tag === 'B' ? 'strong' : tag === 'I' ? 'em' : tag.toLowerCase();
        out += `<${t}>${cleanInline(c)}</${t}>`;
      } else out += cleanInline(c);
    }
  });
  return out;
}

function toBlocks(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const blocks = [];
  const push = (el, heading) => {
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    const strongText = [...el.querySelectorAll('strong,b')].map((s) => s.textContent).join('').trim();
    blocks.push({
      text,
      html: cleanInline(el).trim(),
      heading: heading || (strongText.length > 0 && strongText.length >= text.length * 0.8),
      lang: langOf(text),
    });
  };
  const walk = (el) => {
    for (const c of el.children) {
      const tag = c.tagName;
      if (/^H[1-6]$/.test(tag)) push(c, true);
      else if (tag === 'P' || tag === 'LI') push(c, false);
      else if (tag === 'TABLE') {
        c.querySelectorAll('tr').forEach((tr) => {
          tr.querySelectorAll(':scope > td, :scope > th').forEach((cell) => {
            if (cell.querySelector('p,h1,h2,h3,h4,h5,h6,li')) walk(cell);
            else push(cell, false);
          });
        });
      } else walk(c);
    }
  };
  walk(doc.body);
  return blocks;
}

function textToBlocks(text) {
  const blocks = [];
  text.replace(/\r/g, '').split(/\n\s*\n|\n(?=#)/).forEach((chunk) => {
    chunk.split('\n').forEach((line) => {
      const raw = line.trim();
      if (!raw) return;
      const heading = /^#{1,6}\s/.test(raw);
      const t = raw.replace(/^#{1,6}\s+/, '').replace(/\*\*(.+?)\*\*/g, '$1');
      blocks.push({ text: t, html: escapeHtml(t), heading, lang: langOf(t) });
    });
  });
  return blocks;
}

export async function readManuscript(file) {
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.pdf')) {
    throw new Error('PDFs scramble Dhivehi text when it is read back, so please upload the Word file (.docx) instead.');
  }
  if (name.endsWith('.docx')) {
    const mammoth = (await import('mammoth')).default;
    const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
    return toBlocks(res.value);
  }
  if (name.endsWith('.doc')) throw new Error('Old .doc files cannot be read. In Word choose File → Save As → Word Document (.docx).');
  if (/\.(txt|md|markdown)$/.test(name) || file.type.startsWith('text/')) return textToBlocks(await file.text());
  throw new Error('Please choose a Word (.docx) or text (.txt) file.');
}

/* ---------- working out the structure ---------- */

const bucket = () => ({ en: [], dv: [] });
function put(b, block, as = 'html') {
  const v = as === 'html' ? block.html : block.text;
  const add = (L) => {
    if (b[L] && b[L][b[L].length - 1] !== v) b[L].push(v); // skip a line repeated in both columns
  };
  if (block.lang === 'ar' || block.lang === null) {
    add('en');
    add('dv');
  } else add(block.lang);
}

export function parseManuscript(blocks) {
  const meta = { title: {}, subtitle: {}, author: {} };
  const sections = {};
  const books = [];
  let book = null;
  let item = null; // current page or chapter
  let mode = 'title'; // title | section | bookTitle | cover | text | prompt
  let section = null;
  let lastRole = null;
  let card = { en: null, dv: null };
  const listed = new Set();

  const startBook = (num, titleText) => {
    book = { num, titles: {}, cover: bucket(), pages: [], chapters: [], intro: bucket() };
    books.push(book);
    item = null;
    mode = 'bookTitle';
    section = null;
    if (titleText) book.titles[langOf(titleText) === 'dv' ? 'dv' : 'en'] = titleText.trim();
  };
  const ensureBook = () => {
    if (!book) startBook(1, '');
    return book;
  };

  for (const block of blocks) {
    const t = unspace(block.text);
    let m;

    // book marker ("Book 1: The Garden Adventure", "ފޮތް 1")
    if ((m = t.match(RX.book)) || (m = t.match(RX.bookDv))) {
      const num = Number(m[1]);
      const rest = (m[2] || '').replace(/^[·\s]+/, '');
      const restClean = rest.replace(/^\s*ފޮތް\s*\d+\s*[:·]?\s*/, '');
      if (book && book.num === num) {
        if (restClean && !book.titles[langOf(restClean) === 'dv' ? 'dv' : 'en']) book.titles[langOf(restClean) === 'dv' ? 'dv' : 'en'] = restClean;
        continue;
      }
      // the first time a book number shows up inside a contents list it is just a list line
      const key = num + ':' + langOf(t);
      if (section === 'contents' && !listed.has(key)) {
        listed.add(key);
        continue;
      }
      startBook(num, restClean);
      continue;
    }

    // a heading that starts a front/back section
    const sec = (block.heading || words(block.text) <= 4) ? sectionOf(block.text) : null;
    if (sec) {
      if (section === sec && mode === 'section') continue; // same heading in the other language
      if (sec === 'contents') {
        section = 'contents';
        mode = 'section';
        continue;
      }
      section = sec;
      mode = 'section';
      item = null;
      if (book && (book.pages.length || book.chapters.length) && ['afterword', 'about', 'ack', 'notes'].includes(sec)) book = null;
      sections[sec] = sections[sec] || { body: bucket(), cards: { en: [], dv: [] } };
      card = { en: null, dv: null };
      continue;
    }
    if (section === 'contents' && mode === 'section') continue;

    // page marker
    if ((m = t.match(RX.page)) || (m = t.match(RX.pageDv))) {
      const b = ensureBook();
      const num = Number(m[1]);
      const end = m[2] ? Number(m[2]) : null;
      const existing = b.pages.find((p) => p.num === num);
      item = existing || { num, span: end && end > num ? 2 : 1, text: bucket(), prompt: bucket(), brief: bucket() };
      if (!existing) b.pages.push(item);
      mode = 'text';
      section = null;
      continue;
    }

    // chapter marker
    if ((m = t.match(RX.chapter))) {
      const b = ensureBook();
      const title = (m[2] || '').trim();
      const lang = langOf(title || block.text) === 'dv' ? 'dv' : 'en';
      const last = b.chapters[b.chapters.length - 1];
      if (last && last.key === m[1].toLowerCase() && !last.titles[lang]) {
        last.titles[lang] = title || block.text.trim();
        item = last;
      } else {
        item = { key: m[1].toLowerCase(), titles: { [lang]: title || block.text.trim() }, body: bucket(), needsTitle: !title };
        b.chapters.push(item);
      }
      mode = 'text';
      section = null;
      continue;
    }

    if (RX.cover.test(t) && words(t) <= 6) {
      ensureBook();
      mode = 'cover';
      continue;
    }
    if (RX.prompt.test(t) && words(t) <= 6) {
      if (item && item.prompt) mode = 'prompt';
      continue;
    }
    if (item && item.brief && RX.picture.test(t)) {
      put(item.brief, { ...block, text: t.replace(RX.picture, '').trim() }, 'text');
      continue;
    }

    // ---- content ----
    if (mode === 'title') {
      const L = block.lang === 'dv' ? 'dv' : 'en';
      if (/^by\s+/i.test(block.text)) {
        meta.author.en = block.text.replace(/^by\s+/i, '').trim();
        lastRole = 'author';
      } else if (lastRole === 'author' && L === 'dv' && !meta.author.dv && words(block.text) <= 6) {
        meta.author.dv = block.text.trim();
      } else if (!meta.title[L] && words(block.text) <= 10) {
        meta.title[L] = block.text.trim();
        lastRole = 'title';
      } else if (!meta.subtitle[L] && words(block.text) <= 14 && !/edition|©|isbn/i.test(block.text)) {
        meta.subtitle[L] = block.text.trim();
        lastRole = 'subtitle';
      }
      continue;
    }
    if (mode === 'bookTitle') {
      const L = block.lang === 'dv' ? 'dv' : 'en';
      if (!book.titles[L] && words(block.text) <= 10) {
        book.titles[L] = block.text.trim();
        continue;
      }
      put(book.intro, block);
      continue;
    }
    if (mode === 'cover') {
      put(book.cover, block, 'text');
      continue;
    }
    if (mode === 'prompt' && item?.prompt) {
      put(item.prompt, block, 'text');
      continue;
    }
    if (mode === 'text' && item) {
      if (item.needsTitle && words(block.text) <= 10 && block.heading) {
        item.titles[block.lang === 'dv' ? 'dv' : 'en'] = block.text.trim();
        continue;
      }
      put(item.text || item.body, block);
      continue;
    }
    if (mode === 'section' && section && sections[section]) {
      const s = sections[section];
      if (section === 'characters') {
        const L = block.lang === 'dv' ? 'dv' : 'en';
        if (block.heading && words(block.text) <= 6) {
          card[L] = { title: block.text.replace(/[:–—-]\s*$/, '').trim(), body: [] };
          s.cards[L].push(card[L]);
        } else if (card[L]) card[L].body.push(block.text);
        else put(s.body, block, 'text');
        continue;
      }
      put(s.body, block, section === 'dedication' ? 'text' : 'html');
      continue;
    }
  }

  // drop empty books (e.g. lines from a contents list)
  const realBooks = books.filter((b) => b.pages.length || b.chapters.length);
  const langs = new Set();
  const scan = (bk) => ['en', 'dv'].forEach((L) => bk[L].length && langs.add(L));
  realBooks.forEach((b) => {
    b.pages.forEach((p) => scan(p.text));
    b.chapters.forEach((c) => scan(c.body));
  });
  return { meta, sections, books: realBooks, langs: [...langs] };
}

/* ---------- turning it into Qalam books ---------- */

const joinHtml = (arr) => arr.map((h) => `<p dir="auto">${h}</p>`).join('');
const joinText = (arr) => arr.join('\n');
const plain = (h) => h.replace(/<[^>]+>/g, ' ');

export function buildBooks(parsed, { editions, series, author, trim }) {
  const out = [];
  for (const L of editions) {
    const rtl = L === 'dv';
    for (const pb of parsed.books) {
      const picture = pb.pages.length > 0;
      const title = pb.titles[L] || pb.titles.en || pb.titles.dv || `Book ${pb.num}`;
      const book = newBook({
        title,
        author: author[L] || author.en || '',
        kind: picture ? 'picture' : 'chapter',
        direction: rtl ? 'rtl' : 'ltr',
        trim: trim || (picture ? '8.5x8.5' : '6x9'),
        series: series[L] || series.en || '',
      });
      book.language = L;
      if (parsed.meta.subtitle[L] && parsed.books.length === 1) book.subtitle = parsed.meta.subtitle[L];
      book.coverBrief = joinText(pb.cover[L].length ? pb.cover[L] : pb.cover.en);

      if (picture) {
        book.pages = pb.pages
          .sort((a, b) => a.num - b.num)
          .map((p, i) => {
            const pg = newPage(i + 1);
            pg.label = p.span === 2 ? `Pages ${p.num}–${p.num + 1}` : `Page ${p.num}`;
            if (p.span === 2) Object.assign(pg, { spread: true, layout: 'wide-first' });
            pg.html = joinHtml(p.text[L]);
            pg.words = countWords(plain(pg.html));
            pg.notes = joinText(p.prompt[L]);
            pg.brief = joinText(p.brief[L].length ? p.brief[L] : p.brief.en);
            return pg;
          });
      } else {
        book.chapters = pb.chapters.map((c, i) => {
          const ch = newChapter(i + 1);
          ch.title = c.titles[L] || c.titles.en || c.titles.dv || ch.title;
          ch.html = joinHtml(c.body[L]);
          ch.words = countWords(plain(ch.html));
          ch.status = 'draft';
          return ch;
        });
      }
      book.words = (picture ? book.pages : book.chapters).reduce((s, x) => s + x.words, 0);

      const sec = parsed.sections;
      const txt = (k) => (sec[k] ? joinText(sec[k].body[L]) : '');
      book.front = {
        ...book.front,
        dedication: txt('dedication'),
        acknowledgements: txt('ack').replace(/<[^>]+>/g, ''),
        about: txt('about').replace(/<[^>]+>/g, ''),
      };
      const cards = [];
      (sec.characters?.cards[L] || []).forEach((c) =>
        cards.push({ id: uid(), type: 'character', title: c.title, body: c.body.join('\n'), fields: {}, color: '#E8559A', image: null })
      );
      [['intro', 'Series introduction'], ['afterword', 'Afterword'], ['notes', "Editor's notes"]].forEach(([k, label]) => {
        const body = txt(k).replace(/<\/p>/g, '\n').replace(/<[^>]+>/g, '').trim();
        if (body) cards.push({ id: uid(), type: 'note', title: label, body, fields: {}, color: '#FCBF54', image: null });
      });
      const bookIntro = joinText(pb.intro[L]).replace(/<[^>]+>/g, '').trim();
      if (bookIntro) cards.push({ id: uid(), type: 'note', title: 'Notes from the manuscript', body: bookIntro, fields: {}, color: '#FCBF54', image: null });
      book.board = { cards };
      book.importedFrom = { at: Date.now(), edition: L };
      out.push(book);
    }
  }
  return out;
}
