export const uid = () =>
  Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

export const TRIMS = [
  { id: '5x8', label: '5 × 8 in (novel)', w: 5, h: 8 },
  { id: '5.5x8.5', label: '5.5 × 8.5 in (novel)', w: 5.5, h: 8.5 },
  { id: '6x9', label: '6 × 9 in (standard)', w: 6, h: 9 },
  { id: 'a5', label: 'A5 · 148 × 210 mm', w: 5.83, h: 8.27 },
  { id: '7x10', label: '7 × 10 in (workbook)', w: 7, h: 10 },
  { id: '8x10', label: '8 × 10 in (picture book)', w: 8, h: 10 },
  { id: '8.5x8.5', label: '8.5 × 8.5 in (square picture book)', w: 8.5, h: 8.5 },
  { id: '8.25x8.25', label: '8.25 × 8.25 in (square)', w: 8.25, h: 8.25 },
  { id: '10x8', label: '10 × 8 in (landscape picture book)', w: 10, h: 8 },
  { id: '8.5x11', label: '8.5 × 11 in (activity book)', w: 8.5, h: 11 },
  { id: 'a4', label: 'A4 · 210 × 297 mm', w: 8.27, h: 11.69 },
];

export const BUILTIN_FONTS = [
  { family: 'Literata', label: 'Literata (book text)', script: 'latin' },
  { family: 'EB Garamond', label: 'EB Garamond (classic book text)', script: 'latin' },
  { family: 'Crimson Pro', label: 'Crimson Pro (book text)', script: 'latin' },
  { family: 'Libre Baskerville', label: 'Libre Baskerville (book text)', script: 'latin' },
  { family: 'Lora', label: 'Lora (warm book text)', script: 'latin' },
  { family: 'Merriweather', label: 'Merriweather (easy-read book text)', script: 'latin' },
  { family: 'Source Serif 4', label: 'Source Serif 4 (book text)', script: 'latin' },
  { family: 'Spectral', label: 'Spectral (book text)', script: 'latin' },
  { family: 'Alegreya', label: 'Alegreya (literary book text)', script: 'latin' },
  { family: 'Libre Caslon Text', label: 'Libre Caslon Text (traditional book text)', script: 'latin' },
  { family: 'Cormorant Garamond', label: 'Cormorant Garamond (elegant titles)', script: 'latin' },
  { family: 'Cinzel', label: 'Cinzel (classic capitals for titles)', script: 'latin' },
  { family: 'Playfair Display', label: 'Playfair Display (titles)', script: 'latin' },
  { family: 'Andika', label: 'Andika (easy-read for kids)', script: 'latin' },
  { family: 'Fredoka', label: 'Fredoka (rounded, playful)', script: 'latin' },
  { family: 'Inter', label: 'Inter (clean sans)', script: 'latin' },
  { family: 'Faruma', label: 'Faruma (Dhivehi)', script: 'thaana' },
  { family: 'MV Faseyha', label: 'MV Faseyha (Dhivehi, titles)', script: 'thaana' },
  { family: 'Noto Sans Thaana', label: 'Noto Sans Thaana (Dhivehi)', script: 'thaana' },
  { family: 'Amiri', label: 'Amiri (Arabic, classic)', script: 'arabic' },
  { family: 'Noto Naskh Arabic', label: 'Noto Naskh Arabic', script: 'arabic' },
  { family: 'Scheherazade New', label: 'Scheherazade New (Arabic, naskh for long text)', script: 'arabic' },
  { family: 'Lateef', label: 'Lateef (Arabic, naskh)', script: 'arabic' },
  { family: 'Markazi Text', label: 'Markazi Text (Arabic, book text)', script: 'arabic' },
  { family: 'Noto Kufi Arabic', label: 'Noto Kufi Arabic (Arabic, kufi headings)', script: 'arabic' },
  { family: 'El Messiri', label: 'El Messiri (Arabic, titles)', script: 'arabic' },
];

export const STATUSES = [
  { id: 'idea', label: 'Idea', color: '#9a8fb5' },
  { id: 'draft', label: 'Drafting', color: '#FCBF54' },
  { id: 'revised', label: 'Revising', color: '#EE6C3B' },
  { id: 'final', label: 'Final', color: '#14C285' },
];

export const CARD_TYPES = [
  { id: 'character', label: 'Characters', icon: '☺', color: '#E8559A' },
  { id: 'place', label: 'Places', icon: '⌂', color: '#077353' },
  { id: 'plot', label: 'Plot points', icon: '➶', color: '#022B7A' },
  { id: 'note', label: 'Notes & ideas', icon: '✎', color: '#FCBF54' },
  { id: 'research', label: 'Research', icon: '⌕', color: '#710461' },
];

export const COLORS = ['#710461', '#A02C5D', '#E8559A', '#EC0E47', '#EE6C3B', '#FCBF54', '#ABD96D', '#14C285', '#077353', '#055459', '#022B7A', '#26294A'];

export const PAGE_LAYOUTS = [
  { id: 'full-bottom', label: 'Full picture, text at bottom' },
  { id: 'full-top', label: 'Full picture, text at top' },
  { id: 'full-middle', label: 'Full picture, text in middle' },
  { id: 'image-top', label: 'Picture above, text below' },
  { id: 'text-only', label: 'Text only' },
  { id: 'image-only', label: 'Picture only (no text)' },
];

export function newChapter(n = 1, type = 'chapter') {
  return {
    id: uid(),
    type,
    title: type === 'part' ? `Part ${n}` : `Chapter ${n}`,
    synopsis: '',
    notes: '',
    status: 'idea',
    html: '',
    words: 0,
  };
}

export function newPage(n = 1) {
  return {
    id: uid(),
    label: `Page ${n}`,
    layout: 'full-bottom',
    image: null,
    html: '',
    brief: '',
    textColor: '#1A1334',
    textBox: true,
    textSize: 22,
    align: 'center',
    words: 0,
  };
}

export function newBook({ title, author, kind, direction, trim, series }) {
  const isPicture = kind === 'picture';
  const rtl = direction === 'rtl';
  return {
    title: title || 'Untitled book',
    subtitle: '',
    author: author || '',
    series: series || '',
    kind: isPicture ? 'picture' : 'chapter',
    direction: rtl ? 'rtl' : 'ltr',
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    cover: null,
    trim: trim || (isPicture ? '8.5x8.5' : '6x9'),
    bleed: isPicture,
    font: {
      body: rtl ? 'Faruma' : isPicture ? 'Andika' : 'Literata',
      heading: rtl ? 'MV Faseyha' : isPicture ? 'Fredoka' : 'Playfair Display',
      size: isPicture ? 20 : 11.5,
      lineHeight: 1.5,
    },
    front: { dedication: '', copyright: '', isbn: '', acknowledgements: '', about: '' },
    chapters: isPicture ? [] : [newChapter(1)],
    pages: isPicture ? Array.from({ length: 4 }, (_, i) => newPage(i + 1)) : [],
    board: { cards: [] },
    goals: { total: isPicture ? 500 : 30000, daily: isPicture ? 100 : 500, deadline: '' },
    stats: { days: {} },
    words: 0,
  };
}

export function htmlToText(html) {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent || '';
}

export function countWords(text) {
  if (!text) return 0;
  const m = text.trim().match(/[^\s‌​]+/g);
  return m ? m.length : 0;
}

export function totalWords(book) {
  const items = book.kind === 'picture' ? book.pages || [] : (book.chapters || []).filter((c) => c.type !== 'part');
  return items.reduce((sum, c) => sum + (c.words || 0), 0);
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function trimOf(book) {
  return TRIMS.find((t) => t.id === book.trim) || (book.customTrim ? { id: 'custom', ...book.customTrim } : TRIMS[2]);
}

export function timeAgo(ts) {
  if (!ts) return '';
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} day${d > 1 ? 's' : ''} ago`;
  return new Date(ts).toLocaleDateString();
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
