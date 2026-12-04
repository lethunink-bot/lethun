import {
  json, body, getUser, loadUser, publicProfile, updateJSON, userPath, sessionCookie,
  checkTeamPassword, readJSON, writeJSON, metaPath, addToLibrary, isOwner,
} from './_lib.js';

// GET                          -> my profile
// PUT {name, penName, bio, photo}
// POST {action:'claim', teamPassword}  -> bring the old shared team books into this account (once)
export async function GET(request) {
  const s = getUser(request);
  if (!s) return json({ error: 'Not logged in' }, 401);
  const user = await loadUser(s.uid);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const legacy = await readJSON('legacy-claimed.json');
  return json({ user: publicProfile(user), canClaim: !legacy && isOwner(user) });
}

const clip = (v, n) => String(v ?? '').trim().slice(0, n);

export async function PUT(request) {
  const s = getUser(request);
  if (!s) return json({ error: 'Not logged in' }, 401);
  const b = await body(request);
  if ('name' in b && !clip(b.name, 60)) return json({ error: 'Your name cannot be empty' }, 400);
  if (b.photo && !/^avatars\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/.test(b.photo)) return json({ error: 'Bad photo' }, 400);
  const user = await updateJSON(userPath(s.uid), null, (u) => {
    if ('name' in b) u.name = clip(b.name, 60);
    if ('penName' in b) u.penName = clip(b.penName, 60);
    if ('bio' in b) u.bio = clip(b.bio, 600);
    if ('photo' in b) u.photo = b.photo || null;
  });
  if (!user) return json({ error: 'Not logged in' }, 401);
  return json({ user: publicProfile(user) }, 200, { 'set-cookie': sessionCookie(user) });
}

export async function POST(request) {
  const s = getUser(request);
  if (!s) return json({ error: 'Not logged in' }, 401);
  const b = await body(request);
  const user = await loadUser(s.uid);
  if (!user) return json({ error: 'Not logged in' }, 401);

  if (b.action === 'claim') {
    if (!isOwner(user)) return json({ error: 'Only the studio owner can bring in the old team books' }, 403);
    if (!checkTeamPassword(b.teamPassword)) {
      await new Promise((r) => setTimeout(r, 700));
      return json({ error: 'That team password is not right' }, 401);
    }
    try {
      await writeJSON('legacy-claimed.json', { by: user.id, at: Date.now() }, { create: true });
    } catch {
      return json({ error: 'The team books have already been brought in' }, 409);
    }
    const idx = await readJSON('index.json');
    const books = (idx && idx.data.books) || [];
    for (const sm of books) {
      await writeJSON(metaPath(sm.id), {
        id: sm.id, owner: user.id, members: [], invites: [],
        people: { [user.id]: { name: user.name, email: user.email } },
        summary: sm,
      }).catch(() => {});
      await addToLibrary(user.id, sm.id);
    }
    const updated = await updateJSON(userPath(user.id), null, (u) => {
      u.admin = true;
    });
    return json({ ok: true, count: books.length, user: publicProfile(updated) });
  }
  return json({ error: 'Unknown action' }, 400);
}
