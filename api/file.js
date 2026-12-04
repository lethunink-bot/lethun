import crypto from 'node:crypto';
import { json, getUser, get, put, list, del, updateIndex, access, loadUser } from './_lib.js';

/* Who may read or change a file: book pictures need the book, fonts and profile photos are open to everyone signed in */
async function allowed(path, uid, write) {
  const m = path.match(/^img\/([A-Za-z0-9_-]{6,64})\//);
  if (m) return !!(await access(m[1], uid));
  if (path.startsWith('avatars/')) return !write || path.startsWith(`avatars/${uid}/`);
  if (path.startsWith('fonts/')) return !write || !!(await loadUser(uid))?.admin;
  return false;
}

const ALLOWED = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'font/ttf': 'ttf', 'font/otf': 'otf', 'font/woff': 'woff', 'font/woff2': 'woff2',
  'application/octet-stream': null,
};

// GET ?p=path  -> stream a private file (images, fonts)
// POST ?folder=img/<bookId>|fonts&name=  (raw body) -> upload
// DELETE ?p=path -> remove
export async function GET(request) {
  const user = getUser(request);
  if (!user) return new Response('Not logged in', { status: 401 });
  const p = new URL(request.url).searchParams.get('p') || '';
  if (!/^(img|fonts|avatars)\/[A-Za-z0-9_.\/-]+$/.test(p) || p.includes('..')) {
    return new Response('Bad path', { status: 400 });
  }
  if (!(await allowed(p, user.uid, false))) return new Response('Not found', { status: 404 });
  const res = await get(p, { access: 'private', ifNoneMatch: request.headers.get('if-none-match') || undefined });
  if (!res) return new Response('Not found', { status: 404 });
  const headers = {
    ETag: `"${res.blob.etag}"`,
    'Cache-Control': 'private, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  };
  if (res.statusCode === 304) return new Response(null, { status: 304, headers });
  return new Response(res.stream, { headers: { ...headers, 'Content-Type': res.blob.contentType || 'application/octet-stream' } });
}

export async function POST(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const params = new URL(request.url).searchParams;
  let folder = params.get('folder') || '';
  if (folder === 'avatars') folder = `avatars/${user.uid}`;
  if (!/^(img\/[A-Za-z0-9_-]{6,64}|fonts|avatars\/[A-Za-z0-9_-]{6,64})$/.test(folder)) return json({ error: 'Bad folder' }, 400);
  if (!(await allowed(folder + '/', user.uid, true))) {
    return json({ error: folder === 'fonts' ? 'Only the studio admin can add fonts' : 'Not allowed' }, 403);
  }
  const type = (request.headers.get('content-type') || '').split(';')[0];
  const original = String(params.get('name') || 'file').replace(/[^A-Za-z0-9 ._-]/g, '').slice(0, 60) || 'file';
  let ext = ALLOWED[type];
  if (ext === undefined) return json({ error: 'That file type is not supported' }, 400);
  if (!ext) {
    const m = original.toLowerCase().match(/\.(ttf|otf|woff2?|jpe?g|png|webp)$/);
    if (!m) return json({ error: 'That file type is not supported' }, 400);
    ext = m[1];
  }
  const body = await request.arrayBuffer();
  if (body.byteLength > 4.4 * 1024 * 1024) return json({ error: 'File is too big (max 4 MB)' }, 413);
  const base = original.replace(/\.[^.]+$/, '').replace(/\s+/g, '-') || 'file';
  const path = `${folder}/${base}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
  const contentType = type === 'application/octet-stream' ? undefined : type;
  await put(path, Buffer.from(body), { access: 'private', contentType, addRandomSuffix: false });

  if (folder === 'fonts') {
    const family = String(params.get('family') || base).slice(0, 50);
    await updateIndex((idx) => {
      idx.fonts = (idx.fonts || []).filter((f) => f.family !== family);
      idx.fonts.push({ family, path, addedBy: user.name });
    });
  }
  return json({ path });
}

export async function DELETE(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const p = new URL(request.url).searchParams.get('p') || '';
  if (!/^(img|fonts|avatars)\/[A-Za-z0-9_.\/-]+$/.test(p) || p.includes('..')) return json({ error: 'Bad path' }, 400);
  if (!(await allowed(p, user.uid, true))) return json({ error: 'Not allowed' }, 403);
  const res = await list({ prefix: p, limit: 1 });
  if (res.blobs[0] && res.blobs[0].pathname === p) await del(res.blobs[0].url);
  if (p.startsWith('fonts/')) {
    await updateIndex((idx) => {
      idx.fonts = (idx.fonts || []).filter((f) => f.path !== p);
    });
  }
  return json({ ok: true });
}
