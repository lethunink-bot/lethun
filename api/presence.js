import { json, getUser, readJSON, writeJSON, safeId, isConflict, access } from './_lib.js';

const ACTIVE_MS = 3 * 60 * 1000;

// POST ?id= {where} -> marks me as editing this book; returns who else is here
export async function POST(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const id = safeId(new URL(request.url).searchParams.get('id'));
  if (!id) return json({ error: 'Missing book' }, 400);
  if (!(await access(id, user.uid))) return json({ error: 'Book not found' }, 404);
  let body = {};
  try {
    body = await request.json();
  } catch {}
  const where = String(body.where || '').slice(0, 80);
  const path = `presence/${id}.json`;
  let others = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    const cur = await readJSON(path);
    const now = Date.now();
    const users = {};
    for (const [name, v] of Object.entries(cur ? cur.data.users || {} : {})) {
      if (now - v.at < ACTIVE_MS && name !== user.uid) users[name] = v;
    }
    others = Object.values(users).map((v) => ({ name: v.name || '', where: v.where, at: v.at }));
    if (!body.leave) users[user.uid] = { at: now, where, name: user.name };
    try {
      await writeJSON(path, { users }, cur ? { ifMatch: cur.etag } : { create: true });
      break;
    } catch (err) {
      if (isConflict(err) || /already exists/i.test(String(err.message))) continue;
      throw err;
    }
  }
  return json({ others });
}
