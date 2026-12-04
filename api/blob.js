// Storage on Cloudflare R2, shaped like the small part of @vercel/blob that Lethun uses.
// The Worker hands over its R2 binding with setBucket() before any request is handled.
let bucket = null;
export function setBucket(b) {
  bucket = b;
}

export class BlobPreconditionFailedError extends Error {
  constructor() {
    super('Precondition failed: the file was changed by someone else');
    this.name = 'BlobPreconditionFailedError';
  }
}

const clean = (etag) => String(etag || '').replace(/^W\//, '').replace(/"/g, '');

function info(obj) {
  return {
    pathname: obj.key,
    url: obj.key,
    size: obj.size,
    uploadedAt: obj.uploaded,
    etag: obj.etag,
    contentType: obj.httpMetadata?.contentType || 'application/octet-stream',
  };
}

export async function put(pathname, body, opts = {}) {
  const options = { httpMetadata: {} };
  if (opts.contentType) options.httpMetadata.contentType = opts.contentType;
  if (opts.ifMatch) options.onlyIf = { etagMatches: clean(opts.ifMatch) };
  else if (opts.allowOverwrite === false) options.onlyIf = new Headers({ 'If-None-Match': '*' });
  const value = typeof body === 'string' || body instanceof ArrayBuffer || ArrayBuffer.isView(body) ? body : await new Response(body).arrayBuffer();
  const obj = await bucket.put(pathname, value, options);
  if (!obj) {
    if (opts.ifMatch) throw new BlobPreconditionFailedError();
    throw new Error(`This file already exists: ${pathname}`);
  }
  return { pathname, url: pathname, etag: obj.etag };
}

export async function get(pathname, opts = {}) {
  const obj = await bucket.get(pathname);
  if (!obj) return null;
  if (opts.ifNoneMatch && clean(opts.ifNoneMatch) === obj.etag) {
    return { statusCode: 304, stream: null, blob: info(obj) };
  }
  return { statusCode: 200, stream: obj.body, blob: info(obj) };
}

export async function del(urls) {
  const keys = (Array.isArray(urls) ? urls : [urls]).filter(Boolean);
  for (let i = 0; i < keys.length; i += 1000) await bucket.delete(keys.slice(i, i + 1000));
}

export async function list({ prefix, cursor, limit = 1000 } = {}) {
  const res = await bucket.list({ prefix, cursor, limit: Math.min(limit, 1000) });
  return {
    blobs: res.objects.map(info),
    hasMore: res.truncated,
    cursor: res.truncated ? res.cursor : undefined,
  };
}
