import { json, getUser, readJSON } from './_lib.js';

// GET -> team fonts uploaded to the library
export async function GET(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const idx = await readJSON('index.json');
  return json({ fonts: (idx && idx.data.fonts) || [] });
}
