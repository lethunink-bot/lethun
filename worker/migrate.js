// One-time copy of every stored file from the old Vercel site into Lethun's Cloudflare database.
// Open /api/migrate?secret=... in a browser; it copies page by page and shows progress.
// After it reports "done", /api/migrate?secret=...&lock=1 switches it off for good.
import { put, get } from '../api/blob.js';

const SOURCE = 'https://qalam-books.vercel.app/api/export';
const SKIP = /^(presence|health)\//;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function migrate(request, env) {
  const url = new URL(request.url);
  const secret = url.searchParams.get('secret') || '';
  if (await get('migration-done.json')) return json({ error: 'The copy is finished and switched off.' }, 410);
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(secret)) return json({ error: 'Missing secret' }, 400);

  if (url.searchParams.get('lock') === '1') {
    await put('migration-done.json', JSON.stringify({ at: Date.now() }), { contentType: 'application/json' });
    return json({ ok: true, locked: true });
  }

  if (!url.searchParams.has('step')) return new Response(PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

  // One step: list a page of files on the old site and copy each one
  const cursor = url.searchParams.get('cursor') || '';
  const res = await fetch(`${SOURCE}?secret=${encodeURIComponent(secret)}&list=1&limit=40&cursor=${encodeURIComponent(cursor)}`);
  if (!res.ok) return json({ error: `The old site refused the request (${res.status})` }, 502);
  const page = await res.json();
  let copied = 0;
  const failed = [];
  for (const f of page.files) {
    if (SKIP.test(f.pathname)) continue;
    const r = await fetch(`${SOURCE}?secret=${encodeURIComponent(secret)}&p=${encodeURIComponent(f.pathname)}`);
    if (!r.ok) {
      failed.push(f.pathname);
      continue;
    }
    await put(f.pathname, await r.arrayBuffer(), { contentType: f.contentType || r.headers.get('content-type') || 'application/octet-stream' });
    copied++;
  }
  return json({ copied, failed, next: page.next || null });
}

const PAGE = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Copying Lethun data</title>
<body style="font-family:system-ui;max-width:560px;margin:3rem auto;padding:0 1rem;color:#1A1334">
<h1>Copying your Lethun data</h1>
<p id="s">Starting…</p><ul id="f" style="color:#a00"></ul>
<script>
(async () => {
  const q = new URLSearchParams(location.search); let cursor = ''; let total = 0;
  const s = document.getElementById('s'), f = document.getElementById('f');
  for (;;) {
    const r = await fetch('/api/migrate?step=1&secret=' + encodeURIComponent(q.get('secret')) + '&cursor=' + encodeURIComponent(cursor));
    const d = await r.json();
    if (!r.ok) { s.textContent = 'Stopped: ' + d.error; return; }
    total += d.copied; d.failed.forEach((p) => { const li = document.createElement('li'); li.textContent = 'Could not copy ' + p; f.appendChild(li); });
    s.textContent = total + ' files copied so far…';
    if (!d.next) break; cursor = d.next;
  }
  s.textContent = 'Done. ' + total + ' files copied. You can close this page and tell Claude.';
})();
</script>`;
