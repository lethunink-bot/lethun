/* Two-page spreads for picture books.
   A spread is one item in book.pages with spread: true. It prints as two
   facing pages. "First" and "second" follow reading order, so in a Dhivehi
   or Arabic book the first half sits on the right-hand page. */

export const SPREAD_LAYOUTS = [
  { id: 'wide-first', label: 'One picture across both pages, text on the first page' },
  { id: 'wide-second', label: 'One picture across both pages, text on the second page' },
  { id: 'wide-none', label: 'One picture across both pages, no text' },
  { id: 'split-pic-first', label: 'Picture page, then text page' },
  { id: 'split-text-first', label: 'Text page, then picture page' },
];

export const FRONT_PAGES = 2; // title page + copyright page

/* Works out which printed page each item lands on.
   Facing pages are 2–3, 4–5, 6–7 … so a spread must start on an even page. */
export function printPlan(book, { front = true } = {}) {
  const pages = [];
  const problems = {};
  let n = front ? FRONT_PAGES : 0;
  (book.pages || []).forEach((item, index) => {
    if (item.spread) {
      const start = n + 1;
      if (start % 2 !== 0) {
        problems[item.id] =
          'This spread starts on a single page, so its two halves will not face each other in the printed book. Add or remove one page before it.';
      }
      pages.push({ item, index, half: 0, num: start }, { item, index, half: 1, num: start + 1 });
      n += 2;
    } else {
      pages.push({ item, index, half: null, num: n + 1 });
      n += 1;
    }
  });
  return { pages, total: n, problems };
}

export function pageNumbersOf(plan, itemId) {
  const nums = plan.pages.filter((p) => p.item.id === itemId).map((p) => p.num);
  return nums.length > 1 ? `pp. ${nums[0]}–${nums[nums.length - 1]}` : `p. ${nums[0]}`;
}
