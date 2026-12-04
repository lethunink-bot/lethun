import { trimOf } from './model.js';
import { printPlan } from './spreads.js';

/* Paper thickness per page in inches (KDP figures) — this decides spine width. */
export const PAPERS = [
  { id: 'white', label: 'White paper, black & white inside', t: 0.002252 },
  { id: 'cream', label: 'Cream paper, black & white inside', t: 0.0025 },
  { id: 'color', label: 'Premium colour (picture books)', t: 0.002347 },
  { id: 'std-color', label: 'Standard colour', t: 0.002252 },
];

export const THEMES = [
  { id: 'classic', label: 'Classic', note: 'Centred number and title, traditional book look' },
  { id: 'modern', label: 'Modern', note: 'Clean sans-serif, big number, left aligned' },
  { id: 'storybook', label: 'Storybook', note: 'Ornament, gentle and playful, big first letter' },
  { id: 'elegant', label: 'Elegant', note: 'Spaced capitals between fine lines' },
  { id: 'romance', label: 'Romance', note: 'Soft italic title with a flourish' },
  { id: 'thriller', label: 'Thriller', note: 'Bold capitals and a strong rule' },
  { id: 'fantasy', label: 'Fantasy', note: 'Ornaments and double rules, small capitals' },
  { id: 'minimal', label: 'Minimal', note: 'Small number, lots of white space' },
  { id: 'kids', label: 'Kids chapter book', note: 'Rounded letters, number in a circle' },
  { id: 'islamic', label: 'Islamic', note: 'Star ornaments around the number' },
  { id: 'journal', label: 'Journal', note: 'Typewriter style, like a diary' },
  { id: 'poetry', label: 'Poetry', note: 'Centred lines, no indents, roomy spacing' },
];

export const ORNAMENTS = ['⁂', '❦', '✦ ✦ ✦', '~ ✿ ~', '* * *', '❀', '◆', '— ✧ —'];

const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];

export function chapterLabel(book, n) {
  const style = book.style?.numbers || 'number';
  if (style === 'none') return '';
  if (style === 'word') {
    if (book.direction === 'rtl') return `ބާބު ${n}`;
    return `Chapter ${WORDS[n] || n}`;
  }
  return String(n);
}

export function estimatePages(book) {
  if (book.kind === 'picture') return printPlan(book).total;
  const t = trimOf(book);
  const size = book.font?.size || 11.5;
  const lh = book.font?.lineHeight || 1.5;
  const perPage = 300 * ((t.w - 1.4) * (t.h - 1.55)) / (4.6 * 7.45) * (11.5 / size) ** 2 * (1.5 / lh);
  const chapters = (book.chapters || []).filter((c) => c.type !== 'part').length;
  const parts = (book.chapters || []).length - chapters;
  const front = 4 + (book.front?.dedication ? 1 : 0);
  const back = (book.front?.acknowledgements ? 1 : 0) + (book.front?.about ? 1 : 0);
  return Math.ceil((book.words || 0) / perPage) + Math.ceil(chapters * 0.5) + parts + front + back;
}

export function coverSpec(book) {
  const t = trimOf(book);
  const spec = book.coverSpec || {};
  const paper = PAPERS.find((p) => p.id === (spec.paper || (book.kind === 'picture' ? 'color' : 'cream'))) || PAPERS[1];
  let pages = Number(spec.pages) || estimatePages(book);
  if (pages % 2) pages += 1;
  pages = Math.max(pages, 24);
  const spine = +(pages * paper.t).toFixed(4);
  const bleed = 0.125;
  return {
    t, paper, pages, spine, bleed,
    width: +(bleed * 2 + t.w * 2 + spine).toFixed(4),
    height: +(t.h + bleed * 2).toFixed(4),
    estimated: !spec.pages,
    spineText: pages >= 79,
  };
}
