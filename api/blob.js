// Storage in Cloudflare D1 (the free database), shaped like the small part of @vercel/blob that Lethun uses.
// Each stored file has one row in `objects`; its bytes are split into pieces in `chunks`
// (D1 rows are limited to 2 MB). Every version of a file has its own etag, and its pieces
// are saved under that etag, so a reader never sees half of one version and half of another.
// The Worker hands over its D1 binding with setBucket() before any request is handled.
let db = null;
let ready = null;
const PIECE = 900 * 1024;

export function setBucket(binding) {
  if (db !== binding) {
    db = binding;
    ready = null;
  }
}

export class BlobPreconditionFailedError extends Error {
  constructor() {
    super('Precondition failed: the file was changed by someone else');
    this.name = 'BlobPreconditionFailedError';
  }
}

function setup() {
  if (!ready) {
    ready = db
      .batch([
        db.prepare('CREATE TABLE IF NOT EXISTS objects (key TEXT PRIMARY KEY, etag TEXT NOT NULL, content_type TEXT, size INTEGER NOT NULL, uploaded INTEGER NOT NULL, pieces INTEGER NOT NULL)'),
        db.prepare('CREATE TABLE IF NOT EXISTS chunks (key TEXT NOT NULL, etag TEXT NOT NULL, n INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (key, etag, n))'),
      ])
      .catch((err) => {
        ready = null;
        throw err;
      });
  }
  return ready;
}

const clean = (etag) => String(etag || '').replace(/^W\//, '').replace(/"/g, '');

async function toBytes(body) {
  if (typeof body === 'string') return new TextEncoder().encode(body);
  if (body instanceof ArrayBuffer) return new Uint8Array(body);
  if (ArrayBuffer.isView(body)) return new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
  return new Uint8Array(await new Response(body).arrayBuffer());
}

function info(row) {
  return {
    pathname: row.key,
    url: row.key,
    size: row.size,
    uploadedAt: new Date(row.uploaded),
    etag: row.etag,
    contentType: row.content_type || 'application/octet-stream',
  };
}

async function writePieces(key, etag, bytes) {
  const statements = [];
  const count = Math.max(1, Math.ceil(bytes.length / PIECE));
  for (let n = 0; n < count; n++) {
    statements.push(db.prepare('INSERT INTO chunks (key, etag, n, data) VALUES (?, ?, ?, ?)').bind(key, etag, n, bytes.slice(n * PIECE, (n + 1) * PIECE).buffer));
  }
  await db.batch(statements);
  return count;
}

const dropPieces = (key, etag) => db.prepare('DELETE FROM chunks WHERE key = ? AND etag = ?').bind(key, etag).run();

export async function put(pathname, body, opts = {}) {
  await setup();
  const bytes = await toBytes(body);
  const etag = crypto.randomUUID().replace(/-/g, '');
  const type = opts.contentType || 'application/octet-stream';
  const now = Date.now();
  const previous = opts.ifMatch ? null : await db.prepare('SELECT etag FROM objects WHERE key = ?').bind(pathname).first();
  const pieces = await writePieces(pathname, etag, bytes);

  let result;
  if (opts.ifMatch) {
    result = await db
      .prepare('UPDATE objects SET etag = ?, content_type = ?, size = ?, uploaded = ?, pieces = ? WHERE key = ? AND etag = ?')
      .bind(etag, type, bytes.length, now, pieces, pathname, clean(opts.ifMatch))
      .run();
  } else if (opts.allowOverwrite === false) {
    result = await db
      .prepare('INSERT INTO objects (key, etag, content_type, size, uploaded, pieces) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(key) DO NOTHING')
      .bind(pathname, etag, type, bytes.length, now, pieces)
      .run();
  } else {
    result = await db
      .prepare('INSERT INTO objects (key, etag, content_type, size, uploaded, pieces) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET etag = excluded.etag, content_type = excluded.content_type, size = excluded.size, uploaded = excluded.uploaded, pieces = excluded.pieces')
      .bind(pathname, etag, type, bytes.length, now, pieces)
      .run();
  }

  if (!result.meta.changes) {
    await dropPieces(pathname, etag);
    if (opts.ifMatch) throw new BlobPreconditionFailedError();
    throw new Error(`This file already exists: ${pathname}`);
  }
  const old = opts.ifMatch ? clean(opts.ifMatch) : previous && previous.etag;
  if (old && old !== etag) await dropPieces(pathname, old);
  return { pathname, url: pathname, etag };
}

export async function get(pathname, opts = {}) {
  await setup();
  const row = await db.prepare('SELECT * FROM objects WHERE key = ?').bind(pathname).first();
  if (!row) return null;
  if (opts.ifNoneMatch && clean(opts.ifNoneMatch) === row.etag) {
    return { statusCode: 304, stream: null, blob: info(row) };
  }
  const { results } = await db.prepare('SELECT data FROM chunks WHERE key = ? AND etag = ? ORDER BY n').bind(pathname, row.etag).all();
  if (results.length !== row.pieces) return null; // replaced while reading
  const bytes = new Uint8Array(row.size);
  let at = 0;
  for (const r of results) {
    const part = new Uint8Array(r.data);
    bytes.set(part, at);
    at += part.length;
  }
  return { statusCode: 200, stream: new Response(bytes).body, blob: info(row) };
}

export async function del(urls) {
  await setup();
  const keys = (Array.isArray(urls) ? urls : [urls]).filter(Boolean);
  for (let i = 0; i < keys.length; i += 50) {
    const part = keys.slice(i, i + 50);
    const marks = part.map(() => '?').join(',');
    await db.batch([
      db.prepare(`DELETE FROM objects WHERE key IN (${marks})`).bind(...part),
      db.prepare(`DELETE FROM chunks WHERE key IN (${marks})`).bind(...part),
    ]);
  }
}

export async function list({ prefix = '', cursor, limit = 1000 } = {}) {
  await setup();
  const size = Math.min(Math.max(1, limit), 1000);
  const { results } = await db
    .prepare('SELECT key, etag, content_type, size, uploaded FROM objects WHERE key >= ? AND key < ? AND key > ? ORDER BY key LIMIT ?')
    .bind(prefix, prefix + '￿', cursor || '', size + 1)
    .all();
  const more = results.length > size;
  const rows = more ? results.slice(0, size) : results;
  return { blobs: rows.map(info), hasMore: more, cursor: more ? rows[rows.length - 1].key : undefined };
}

/* Direct database access for the admin area: one query for many small files, and fast bulk deletes. */
export async function rawDb() {
  await setup();
  return db;
}

/* Every stored JSON file under a prefix, read in a single query (only small one-piece files). */
export async function readAllJSON(prefix, pattern) {
  await setup();
  const { results } = await db
    .prepare('SELECT o.key AS key, o.size AS size, o.uploaded AS uploaded, c.data AS data FROM objects o JOIN chunks c ON c.key = o.key AND c.etag = o.etag AND c.n = 0 WHERE o.key >= ? AND o.key < ? AND o.pieces = 1')
    .bind(prefix, prefix + '￿')
    .all();
  const out = [];
  const dec = new TextDecoder();
  for (const r of results) {
    if (pattern && !pattern.test(r.key)) continue;
    try {
      out.push({ key: r.key, size: r.size, uploaded: r.uploaded, data: JSON.parse(dec.decode(new Uint8Array(r.data))) });
    } catch {}
  }
  return out;
}

/* Remove every file whose name starts with one of the prefixes (or equals an exact name). */
export async function purge(prefixes) {
  await setup();
  const statements = [];
  for (const p of prefixes) {
    statements.push(db.prepare('DELETE FROM chunks WHERE key >= ? AND key < ?').bind(p, p + '￿'));
    statements.push(db.prepare('DELETE FROM objects WHERE key >= ? AND key < ?').bind(p, p + '￿'));
  }
  if (statements.length) await db.batch(statements);
}
