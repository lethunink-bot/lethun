import {
  json, body, getUser, loadUser, isOwner, readJSON, writeJSON, updateJSON, userPath, metaPath,
  readAllJSON, purge, bookPrefixes, loadSettings, logEvent, recentEvents, safeId, emailKey, removeFromLibrary,
  DEFAULT_SETTINGS, cleanEmail, validEmail, uidForEmail, deleteAccount, messagesDb,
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

/* Books are private to their writers: the log never shows book titles or who they were shared with */
const privateEvent = (e) => (/book/.test(e.type) ? { ...e, detail: '' } : e);

/* ---------- invites to join Lethun ---------- */
const invitePath = (email) => `site-invites/${emailKey(email)}.json`;
async function pendingInvites() {
  return (await readAllJSON('site-invites/')).map((x) => x.data).sort((a, b) => b.at - a.at);
}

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
  if (view === 'messages') {
    const db = await messagesDb();
    const { results } = await db.prepare('SELECT id, at, kind, uid, name, email, topic, body, status FROM messages ORDER BY at DESC LIMIT 500').all();
    return json({ messages: results });
  }
  if (view === 'activity') return json({ events: (await recentEvents(300)).map(privateEvent) });

  const { users, metas, bookBytes, total } = await everything();
  const now = Date.now();

  if (view === 'users') {
    return json({
      users: users.map((u) => userRow(u, metas, bookBytes)).sort((a, b) => (b.lastSeen || b.createdAt) - (a.lastSeen || a.createdAt)),
      me: me.id,
      owner: isOwner(me),
      invites: await pendingInvites(),
    });
  }

  // overview
  const events = (await recentEvents(12)).map(privateEvent);

  // the last 30 days: new accounts per day, and people active per day (signed in or saved)
  const days = [];
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  for (let i = 29; i >= 0; i--) days.push(start.getTime() - i * DAY);
  const signups = days.map((d) => users.filter((u) => (u.createdAt || 0) >= d && (u.createdAt || 0) < d + DAY).length);
  let activeByDay = days.map(() => 0);
  try {
    const db = await rawDb();
    const { results } = await db
      .prepare('SELECT at, uid FROM events WHERE at >= ? AND uid IS NOT NULL')
      .bind(days[0])
      .all();
    const sets = days.map(() => new Set());
    for (const r of results) {
      const i = Math.floor((r.at - days[0]) / DAY);
      if (i >= 0 && i < 30) sets[i].add(r.uid);
    }
    activeByDay = sets.map((x) => x.size);
  } catch {}

  let unread = 0;
  try {
    const db = await messagesDb();
    unread = (await db.prepare("SELECT COUNT(*) AS n FROM messages WHERE status = 'new'").first()).n;
  } catch {}

  const system = {
    google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    ai: !!process.env.ANTHROPIC_API_KEY,
    storage: true,
    grammar: true,
  };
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
    chart: { days, signups, active: activeByDay },
    unread,
    system,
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

  if (b.action === 'message') {
    const db = await messagesDb();
    const id = Number(b.id);
    if (b.remove) await db.prepare('DELETE FROM messages WHERE id = ?').bind(id).run();
    else await db.prepare('UPDATE messages SET status = ? WHERE id = ?').bind(b.status === 'done' ? 'done' : 'new', id).run();
    return json({ ok: true });
  }

  if (b.action === 'invite') {
    const email = cleanEmail(b.email);
    if (!validEmail(email)) return json({ error: 'Please enter a valid email address' }, 400);
    const role = b.role === 'admin' ? 'admin' : 'writer';
    if (role === 'admin' && !isOwner(me)) return ownerOnly();
    const existing = await uidForEmail(email);
    if (existing) {
      const them = await loadUser(existing);
      if (role === 'admin' && them && !them.admin) {
        await updateJSON(userPath(existing), null, (u) => { u.admin = true; });
        await logEvent('admin_granted', me, email);
        return json({ ok: true, existing: true, madeAdmin: true });
      }
      return json({ ok: true, existing: true });
    }
    await writeJSON(invitePath(email), { email, role, by: me.name, byId: me.id, at: Date.now() });
    await logEvent('invite_sent', me, `${email} (${role})`);
    return json({ ok: true, invites: await pendingInvites() });
  }

  if (b.action === 'cancelInvite') {
    const email = cleanEmail(b.email);
    const r = await readJSON(invitePath(email));
    if (r && r.data.role === 'admin' && !isOwner(me)) return ownerOnly();
    await purge([invitePath(email)]);
    await logEvent('invite_cancelled', me, email);
    return json({ ok: true, invites: await pendingInvites() });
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
    await deleteAccount(target);
    await logEvent('admin_user_deleted', me, target.email);
    return json({ ok: true });
  }

  return json({ error: 'Unknown action' }, 400);
}

