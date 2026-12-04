import crypto from 'node:crypto';
import { put, get, del, list, BlobPreconditionFailedError, rawDb, readAllJSON, purge } from './blob.js';

const secret = () => process.env.AUTH_SECRET || 'dev-secret';
const COOKIE = 'qalam_session';
const THIRTY_DAYS = 30 * 24 * 3600;

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });
}

export async function body(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

/* ---------- signed tokens and the session cookie ---------- */

export function sign(payload) {
  const b = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', secret()).update(b).digest('base64url');
  return `${b}.${mac}`;
}

export function verify(token) {
  if (!token || !token.includes('.')) return null;
  const [b, mac] = token.split('.');
  const expected = crypto.createHmac('sha256', secret()).update(b).digest('base64url');
  const x = Buffer.from(mac);
  const y = Buffer.from(expected);
  if (x.length !== y.length || !crypto.timingSafeEqual(x, y)) return null;
  try {
    const data = JSON.parse(Buffer.from(b, 'base64url').toString());
    if (!data.exp || data.exp < Date.now() / 1000) return null;
    return data;
  } catch {
    return null;
  }
}

export function sessionCookie(user) {
  const token = sign({ uid: user.id, name: user.name, exp: Math.floor(Date.now() / 1000) + THIRTY_DAYS });
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${THIRTY_DAYS}`;
}

export function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function readCookie(request, name) {
  const cookie = request.headers.get('cookie') || '';
  const match = cookie.split(/;\s*/).find((c) => c.startsWith(name + '='));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

/* The signed-in user: { uid, name } (old team sessions have no uid and are ignored) */
export function getUser(request) {
  const data = verify(readCookie(request, COOKIE));
  return data && data.uid ? { uid: data.uid, name: data.name || '' } : null;
}

export function checkTeamPassword(given) {
  const real = process.env.TEAM_PASSWORD || '';
  const a = crypto.createHash('sha256').update(String(given || '')).digest();
  const b = crypto.createHash('sha256').update(real).digest();
  return real.length > 0 && crypto.timingSafeEqual(a, b);
}

/* ---------- passwords and stored secrets ---------- */

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

export function passwordMatches(password, salt, hash) {
  if (!salt || !hash) return false;
  const a = Buffer.from(crypto.scryptSync(String(password), salt, 64).toString('hex'));
  const b = Buffer.from(hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const key = () => crypto.createHash('sha256').update('qalam-keys:' + secret()).digest();

export function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((x) => x.toString('base64url')).join('.');
}

export function decrypt(blob) {
  try {
    const [iv, tag, enc] = String(blob).split('.').map((x) => Buffer.from(x, 'base64url'));
    const d = crypto.createDecipheriv('aes-256-gcm', key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export const emailKey = (email) => crypto.createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex');
export const newId = (n = 9) => crypto.randomBytes(n).toString('base64url');
export const cleanEmail = (e) => String(e || '').trim().toLowerCase().slice(0, 120);
export const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/* ---------- blob helpers (private store) ---------- */

export async function readJSON(pathname) {
  const res = await get(pathname, { access: 'private', useCache: false });
  if (!res || res.statusCode !== 200) return null;
  const text = await new Response(res.stream).text();
  return { data: JSON.parse(text), etag: res.blob.etag };
}

export async function writeJSON(pathname, data, { ifMatch, create } = {}) {
  const opts = {
    access: 'private',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: !create,
    cacheControlMaxAge: 60,
  };
  if (ifMatch) opts.ifMatch = ifMatch;
  const res = await put(pathname, JSON.stringify(data), opts);
  return res.etag;
}

export { put, get, del, list, BlobPreconditionFailedError, readAllJSON, purge };

export function isConflict(err) {
  return err instanceof BlobPreconditionFailedError || /precondition/i.test(String(err && err.message));
}

/* Read-change-write with retries, so two people saving at once never lose a change.
   mutator gets the current data (or fallback) and returns the new data. */
export async function updateJSON(pathname, fallback, mutator) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const cur = await readJSON(pathname);
    if (!cur && fallback === null) return null;
    const data = cur ? cur.data : structuredClone(fallback);
    const next = mutator(data) || data;
    try {
      await writeJSON(pathname, next, cur ? { ifMatch: cur.etag } : { create: true });
      return next;
    } catch (err) {
      if (isConflict(err) || /already exists/i.test(String(err.message))) continue;
      throw err;
    }
  }
  throw new Error('Could not save, please try again');
}

/* ---------- users ---------- */

export const userPath = (uid) => `users/${uid}.json`;
export const libraryPath = (uid) => `users/${uid}/library.json`;

/* The studio owner: this account is always the admin and is the only one that can bring in the old team books */
export const OWNER_EMAIL = 'avaathy@gmail.com';
export const isOwner = (u) => !!u && u.email === OWNER_EMAIL;

export async function loadUser(uid) {
  if (!safeId(uid)) return null;
  const r = await readJSON(userPath(uid));
  if (!r) return null;
  if (isOwner(r.data)) r.data.admin = true;
  return r.data;
}

export function publicProfile(u) {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    penName: u.penName || '',
    bio: u.bio || '',
    photo: u.photo || null,
    photoUrl: u.photoUrl || null,
    hasPassword: !!u.passwordHash,
    google: !!u.googleSub,
    admin: !!u.admin || isOwner(u),
    isOwner: isOwner(u),
    createdAt: u.createdAt,
  };
}

/* ---------- site settings (changed in the admin area) ---------- */

export const DEFAULT_SETTINGS = { signupsOpen: true, announcement: '', maintenance: false };

export async function loadSettings() {
  const r = await readJSON('config/site.json');
  return { ...DEFAULT_SETTINGS, ...(r ? r.data : {}) };
}

/* ---------- activity log (shown in the admin area) ---------- */

let eventsReady = null;
export async function logEvent(type, actor, detail = '') {
  try {
    const db = await rawDb();
    if (!eventsReady) {
      eventsReady = db.batch([
        db.prepare('CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, type TEXT NOT NULL, uid TEXT, name TEXT, detail TEXT)'),
        db.prepare('CREATE INDEX IF NOT EXISTS events_at ON events (at)'),
      ]).catch((e) => { eventsReady = null; throw e; });
    }
    await eventsReady;
    await db.prepare('INSERT INTO events (at, type, uid, name, detail) VALUES (?, ?, ?, ?, ?)')
      .bind(Date.now(), type, actor?.id || actor?.uid || null, actor?.name || null, String(detail).slice(0, 300)).run();
  } catch (err) {
    console.error('log failed', err);
  }
}

export async function recentEvents(limit = 200) {
  try {
    const db = await rawDb();
    const { results } = await db.prepare("SELECT * FROM events WHERE type != 'visit' ORDER BY at DESC LIMIT ?").bind(limit).all();
    return results;
  } catch {
    return [];
  }
}

/* Every file that belongs to one book */
export const bookPrefixes = (id) => [`books/${id}.json`, `history/${id}/`, `img/${id}/`, `presence/${id}.json`, metaPath(id)];

/* Shared settings for everyone (the font list lives here) */
export async function updateIndex(mutator) {
  return updateJSON('index.json', { books: [], fonts: [] }, mutator);
}

/* Create a new account. Fails if the email is already used. */
export async function createUser({ email, name, passwordHash, googleSub, photoUrl }) {
  const id = newId();
  const user = { id, email, name: String(name || email.split('@')[0]).slice(0, 60), createdAt: Date.now() };
  if (photoUrl) user.photoUrl = photoUrl;
  if (passwordHash) {
    user.passwordHash = passwordHash.hash;
    user.passwordSalt = passwordHash.salt;
  }
  if (googleSub) {
    user.googleSub = googleSub;
    user.emailVerified = true;
  }
  try {
    await writeJSON(`emails/${emailKey(email)}.json`, { uid: id }, { create: true });
  } catch {
    return null;
  }
  await writeJSON(userPath(id), user, { create: true });
  if (googleSub) await writeJSON(`google/${googleSub}.json`, { uid: id });
  await acceptInvites(user);
  return user;
}

export async function uidForEmail(email) {
  const r = await readJSON(`emails/${emailKey(email)}.json`);
  return r ? r.data.uid : null;
}

/* Books someone was invited to before they had an account */
export async function acceptInvites(user) {
  const path = `invites/${emailKey(user.email)}.json`;
  const r = await readJSON(path);
  if (!r) return;
  for (const bookId of r.data.books || []) {
    let added = false;
    await updateJSON(metaPath(bookId), null, (m) => {
      if (!m) return m;
      const inv = (m.invites || []).find((i) => i.email === user.email);
      if (!inv) return m;
      m.invites = m.invites.filter((i) => i.email !== user.email);
      if (!(m.members || []).includes(user.id)) m.members = [...(m.members || []), user.id];
      m.people = { ...(m.people || {}), [user.id]: { name: user.name, email: user.email } };
      added = true;
      return m;
    }).catch(() => {});
    if (added) await addToLibrary(user.id, bookId);
  }
  await del(path).catch(() => {});
}

/* The ids of the books a person can open */
export async function myBookIds(uid) {
  const r = await readJSON(libraryPath(uid));
  return r ? r.data.books || [] : [];
}

export async function addToLibrary(uid, bookId) {
  await updateJSON(libraryPath(uid), { books: [] }, (d) => {
    d.books = (d.books || []).filter((b) => b !== bookId);
    d.books.push(bookId);
  });
}

export async function removeFromLibrary(uid, bookId) {
  await updateJSON(libraryPath(uid), { books: [] }, (d) => {
    d.books = (d.books || []).filter((b) => b !== bookId);
  });
}

/* ---------- books and who may open them ---------- */
/* meta/<bookId>.json holds the library card for a book plus its owner, members and invites. */

export const metaPath = (id) => `meta/${id}.json`;

export async function loadMeta(id) {
  const r = await readJSON(metaPath(id));
  return r ? r.data : null;
}

export function canOpen(meta, uid) {
  return !!meta && (meta.owner === uid || (meta.members || []).includes(uid));
}

/* Returns the meta when this user can open the book, otherwise null */
export async function access(id, uid) {
  if (!safeId(id)) return null;
  const meta = await loadMeta(id);
  return canOpen(meta, uid) ? meta : null;
}

export function bookSummary(book, user) {
  return {
    id: book.id,
    title: book.title || 'Untitled',
    subtitle: book.subtitle || '',
    author: book.author || '',
    kind: book.kind || 'chapter',
    direction: book.direction || 'ltr',
    cover: book.cover || null,
    color: book.color || '#710461',
    words: book.words || 0,
    series: book.series || '',
    updatedAt: Date.now(),
    updatedBy: user ? user.name : '',
  };
}

export function safeId(id) {
  return /^[a-zA-Z0-9_-]{6,64}$/.test(id || '') ? id : null;
}

/* ---------- removing an account (admin, or the person themselves) ---------- */
export async function deleteAccount(user) {
  const uid = user.id;
  const metas = (await readAllJSON('meta/', /^meta\/[^/]+\.json$/)).map((x) => x.data);
  for (const m of metas.filter((x) => x.owner === uid)) {
    await purge(bookPrefixes(m.id));
    for (const mem of m.members || []) await removeFromLibrary(mem, m.id).catch(() => {});
  }
  for (const m of metas.filter((x) => x.owner !== uid && (x.members || []).includes(uid))) {
    await updateJSON(metaPath(m.id), null, (x) => { x.members = (x.members || []).filter((y) => y !== uid); }).catch(() => {});
  }
  const exact = [userPath(uid), `emails/${emailKey(user.email)}.json`, `site-invites/${emailKey(user.email)}.json`];
  if (user.googleSub) exact.push(`google/${user.googleSub}.json`);
  await purge([...exact, `users/${uid}/`, `avatars/${uid}/`]);
}

/* ---------- messages (contact form and in-app feedback) ---------- */
let msgReady = null;
export async function messagesDb() {
  const db = await rawDb();
  if (!msgReady) {
    msgReady = db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, kind TEXT NOT NULL, uid TEXT, name TEXT, email TEXT, topic TEXT, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', ip TEXT)"),
      db.prepare('CREATE INDEX IF NOT EXISTS messages_at ON messages (at)'),
    ]).catch((e) => { msgReady = null; throw e; });
  }
  await msgReady;
  return db;
}
