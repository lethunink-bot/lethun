import {
  json, body, getUser, loadUser, isOwner, readJSON, writeJSON, updateJSON, userPath, metaPath,
  readAllJSON, purge, bookPrefixes, loadSettings, logEvent, recentEvents, safeId, emailKey, removeFromLibrary,
  DEFAULT_SETTINGS,
} from './_lib.js';
import { rawDb } from './blob.js';

// The admin area. Only admins get in; some actions are for the owner (avaathy@gmail.com) alone.
// GET ?view=overview|users|books|activity|settings
// POST {action, ...}
async function who(request) {
  const s = getUser(request);
  const me = s && (await loadUser(s.uid));
  return me && me.admin ? me : null;
}

const DAY = 24 * 3600 * 1000;

async function everything() {
  const [users, metas, sizes] = await Promise.all([
    readAllJSON('users/', /^users\/[^/]+\.json$/),
    readAllJSON('meta/', /^meta\/[^/]+\.json$/),
    rawDb().then((db) => db.prepare('SELECT key, size FROM objects').all()).then((r) => r.results),
  ]);
  const bookBytes = {};
  let total = 0;
  for (const r of sizes) {
    total += r.size;
    const m = r.key.match(/^(?:books|meta|presence)\/([^/]+)\.json$|^(?:history|img)\/([^/]+)\//);
    if (m) {
      const id = m[1] || m[2];
      bookBytes[id] = (bookBytes[id] || 0) + r.size;
    }
  }
  return { users: users.map((u) => u.data), metas: metas.map((m) => m.data), bookBytes, total };
}

function userRow(u, metas, bookBytes) {
  const owned = metas.filter((m) => m.owner === u.id);
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    penName: u.penName || '',
    photo: u.photo || null,
    photoUrl: u.photoUrl || null,
    createdAt: u.createdAt || 0,
    lastSeen: u.lastSeen || 0,
    admin: !!u.admin || isOwner(u),
    owner: isOwner(u),
    suspended: !!u.suspended,
    books: owned.length,
    sharedWithThem: metas.filter((m) => (m.members || []).includes(u.id)).length,
    bytes: owned.reduce((n, m) => n + (bookBytes[m.id] || 0), 0),
  };
}

export async function GET(request) {
  const me = await who(request);
  if (!me) return json({ error: 'Not found' }, 404);
  const view = new URL(request.url).searchParams.get('view') || 'overview';

  if (view === 'settings') return json({ settings: await loadSettings(), owner: isOwner(me) });
  if (view === 'activity') return json({ events: await recentEvents(300) });

  const { users, metas, bookBytes, total } = await everything();
  const now = Date.now();

  if (view === 'users') {
    return json({
      users: users.map((u) => userRow(u, metas, bookBytes)).sort((a, b) => (b.lastSeen || b.createdAt) - (a.lastSeen || a.createdAt)),
      me: me.id,
      owner: isOwner(me),
    });
  }

  if (view === 'books') {
    const names = Object.fromEntries(users.map((u) => [u.id, u]));
    return json({
      books: metas
        .map((m) => ({
          id: m.id,
          title: m.summary?.title || 'Untitled',
          kind: m.summary?.kind || 'chapter',
          words: m.summary?.words || 0,
          updatedAt: m.summary?.updatedAt || 0,
          updatedBy: m.summary?.updatedBy || '',
          ownerId: m.owner,
          ownerName: names[m.owner]?.name || m.people?.[m.owner]?.name || 'Unknown',
          ownerEmail: names[m.owner]?.email || m.people?.[m.owner]?.email || '',
          members: (m.members || []).map((id) => names[id]?.name || m.people?.[id]?.name || 'Someone'),
          invites: (m.invites || []).map((i) => i.email),
          bytes: bookBytes[m.id] || 0,
        }))
        .sort((a, b) => b.updatedAt - a.updatedAt),
    });
  }

  // overview
  const events = await recentEvents(12);
  return json({
    stats: {
      users: users.length,
      newUsers7: users.filter((u) => now - (u.createdAt || 0) < 7 * DAY).length,
      active7: users.filter((u) => now - (u.lastSeen || 0) < 7 * DAY).length,
      suspended: users.filter((u) => u.suspended).length,
      books: metas.length,
      picture: metas.filter((m) => m.summary?.kind === 'picture').length,
      words: metas.reduce((n, m) => n + (m.summary?.words || 0), 0),
      shared: metas.filter((m) => (m.members || []).length > 0).length,
      bytes: total,
      limitBytes: 5 * 1024 * 1024 * 1024,
    },
    settings: await loadSettings(),
    events,
  });
}

export async function POST(request) {
  const me = await who(request);
  if (!me) return json({ error: 'Not found' }, 404);
  const b = await body(request);
  const ownerOnly = () => json({ error: 'Only the studio owner can do this' }, 403);

  if (b.action === 'settings') {
    const next = { ...DEFAULT_SETTINGS, ...(await loadSettings()) };
    if ('signupsOpen' in b) next.signupsOpen = !!b.signupsOpen;
    if ('maintenance' in b) next.maintenance = !!b.maintenance;
    if ('announcement' in b) next.announcement = String(b.announcement || '').trim().slice(0, 280);
    await writeJSON('config/site.json', next);
    await logEvent('admin_settings', me, Object.keys(b).filter((k) => k !== 'action').join(', '));
    return json({ settings: next });
  }

  if (b.action === 'deleteBook') {
    const id = safeId(b.id);
    const r = id && (await readJSON(metaPath(id)));
    if (!r) return json({ error: 'Book not found' }, 404);
    const m = r.data;
    await purge(bookPrefixes(id));
    for (const uid of [m.owner, ...(m.members || [])]) await removeFromLibrary(uid, id).catch(() => {});
    for (const inv of m.invites || []) {
      await updateJSON(`invites/${emailKey(inv.email)}.json`, null, (d) => { d.books = (d.books || []).filter((x) => x !== id); }).catch(() => {});
    }
    await logEvent('admin_book_deleted', me, m.summary?.title || id);
    return json({ ok: true });
  }

  const uid = safeId(b.uid);
  const target = uid && (await loadUser(uid));
  if (!target) return json({ error: 'Person not found' }, 404);
  if (isOwner(target)) return json({ error: 'The owner account cannot be changed here' }, 400);
  if (target.id === me.id) return json({ error: 'You cannot do this to your own account' }, 400);

  if (b.action === 'suspend') {
    if (target.admin && !isOwner(me)) return ownerOnly();
    await updateJSON(userPath(uid), null, (u) => { u.suspended = !!b.on; });
    await logEvent(b.on ? 'admin_paused' : 'admin_unpaused', me, target.email);
    return json({ ok: true });
  }

  if (b.action === 'admin') {
    if (!isOwner(me)) return ownerOnly();
    await updateJSON(userPath(uid), null, (u) => { u.admin = !!b.on; });
    await logEvent(b.on ? 'admin_granted' : 'admin_removed', me, target.email);
    return json({ ok: true });
  }

  if (b.action === 'deleteUser') {
    if (!isOwner(me)) return ownerOnly();
    const metas = (await readAllJSON('meta/', /^meta\/[^/]+\.json$/)).map((x) => x.data);
    // Their own books go, with everything in them
    for (const m of metas.filter((x) => x.owner === uid)) {
      await purge(bookPrefixes(m.id));
      for (const mem of m.members || []) await removeFromLibrary(mem, m.id).catch(() => {});
    }
    // They leave books other people shared with them
    for (const m of metas.filter((x) => x.owner !== uid && (x.members || []).includes(uid))) {
      await updateJSON(metaPath(m.id), null, (x) => { x.members = (x.members || []).filter((y) => y !== uid); }).catch(() => {});
    }
    const exact = [userPath(uid), `emails/${emailKey(target.email)}.json`];
    if (target.googleSub) exact.push(`google/${target.googleSub}.json`);
    await purge([...exact, `users/${uid}/`, `avatars/${uid}/`]);
    await logEvent('admin_user_deleted', me, target.email);
    return json({ ok: true });
  }

  return json({ error: 'Unknown action' }, 400);
}

