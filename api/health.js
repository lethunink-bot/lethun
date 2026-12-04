import { json, readJSON, writeJSON, isConflict, list, del, getUser, loadUser } from './_lib.js';

// GET -> checks the storage can write, read, detect conflicts and delete.
// Touches only health/ files and returns no book data.
export async function GET(request) {
  const s = getUser(request);
  const me = s && (await loadUser(s.uid));
  if (!me?.admin) return json({ error: 'Not found' }, 404);
  const steps = {};
  const path = `health/check-${Date.now()}.json`;
  try {
    const e1 = await writeJSON(path, { n: 1 }, { create: true });
    steps.create = !!e1;
    const r1 = await readJSON(path);
    steps.read = r1 && r1.data.n === 1;
    const e2 = await writeJSON(path, { n: 2 }, { ifMatch: e1 });
    steps.conditionalWrite = !!e2 && e2 !== e1;
    try {
      await writeJSON(path, { n: 3 }, { ifMatch: e1 });
      steps.conflictDetected = false;
    } catch (err) {
      steps.conflictDetected = isConflict(err);
      if (!steps.conflictDetected) steps.conflictError = String(err.message).slice(0, 200);
    }
    const r2 = await readJSON(path);
    steps.freshRead = r2 && r2.data.n === 2;
    const l = await list({ prefix: 'health/' });
    steps.list = l.blobs.length > 0;
    await del(l.blobs.map((b) => b.url));
    steps.deleted = true;
    return json({ ok: Object.values(steps).every((v) => v === true), steps });
  } catch (err) {
    return json({ ok: false, steps, error: String(err.message).slice(0, 300) }, 500);
  }
}
