import { json, getUser, readJSON, writeJSON, safeId, list, del, access } from './_lib.js';

const KEEP = 80; // automatic snapshots kept per book (named ones are always kept)
const b64 = (s) => Buffer.from(String(s || '').slice(0, 60)).toString('base64url');
const unb64 = (s) => {
  try {
    return Buffer.from(s || '', 'base64url').toString();
  } catch {
    return '';
  }
};

// GET ?id=            -> list snapshots
// GET ?id=&v=path     -> read one snapshot
// POST ?id= {book, label} -> save a snapshot
export async function GET(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const params = new URL(request.url).searchParams;
  const id = safeId(params.get('id'));
  if (!id) return json({ error: 'Missing book' }, 400);
  if (!(await access(id, user.uid))) return json({ error: 'Book not found' }, 404);
  const v = params.get('v');
  if (v) {
    if (!v.startsWith(`history/${id}/`) || v.includes('..')) return json({ error: 'Bad version' }, 400);
    const snap = await readJSON(v);
    if (!snap) return json({ error: 'Version not found' }, 404);
    return json({ snapshot: snap.data });
  }
  const res = await list({ prefix: `history/${id}/`, limit: 1000 });
  const versions = res.blobs
    .map((b) => {
      const name = b.pathname.split('/').pop().replace(/\.json$/, '');
      const [ts, who = '', label = ''] = name.split('.');
      return {
        path: b.pathname,
        at: Number(ts) || new Date(b.uploadedAt).getTime(),
        by: unb64(who),
        label: unb64(label),
        size: b.size,
      };
    })
    .sort((a, b) => b.at - a.at);
  return json({ versions });
}

export async function POST(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const id = safeId(new URL(request.url).searchParams.get('id'));
  if (!id) return json({ error: 'Missing book' }, 400);
  if (!(await access(id, user.uid))) return json({ error: 'Book not found' }, 404);
  const { book, label } = await request.json();
  const path = `history/${id}/${Date.now()}.${b64(user.name)}.${b64(label)}.json`;
  await writeJSON(path, { ...book, snapshotLabel: label || '', snapshotBy: user.name }, { create: true });

  // prune: keep named versions always, keep newest KEEP automatic ones
  const res = await list({ prefix: `history/${id}/`, limit: 1000 });
  const auto = res.blobs
    .filter((b) => b.pathname.endsWith('..json'))
    .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  const extra = auto.slice(KEEP);
  if (extra.length) await del(extra.map((b) => b.url));
  return json({ ok: true, path });
}
