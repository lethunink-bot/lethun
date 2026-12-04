/* Helpers for comment highlights stored in chapter HTML as <span data-c="id">. */

function edit(html, id, fn) {
  const doc = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html');
  const spans = [...doc.body.querySelectorAll(`span[data-c="${CSS.escape(id)}"]`)];
  if (!spans.length) return html;
  fn(spans, doc);
  return doc.body.innerHTML;
}

/* remove the highlight, keep the words */
export function unwrapComment(html, id) {
  return edit(html, id, (spans) => spans.forEach((s) => s.replaceWith(...s.childNodes)));
}

/* replace the highlighted words with the suggestion */
export function applySuggestion(html, id, suggestion) {
  return edit(html, id, (spans, doc) => {
    spans.forEach((s, i) => (i === 0 ? s.replaceWith(doc.createTextNode(suggestion)) : s.remove()));
  });
}

export function textToHtml(text) {
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return text
    .split(/\n\s*\n|\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `<p dir="auto">${esc(l)}</p>`)
    .join('');
}
