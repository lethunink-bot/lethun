import { json, body, getUser, loadUser, cleanEmail, validEmail, messagesDb, logEvent } from './_lib.js';

// POST {name, email, topic, message, website}  -> a message for the Lethun Ink team
// Used by the contact form on lethun.ink and by "Help & feedback" inside the app.
// "website" is a hidden field people never fill in; bots usually do.
const TOPICS = ['question', 'problem', 'idea', 'account', 'other'];
const clip = (v, n) => String(v ?? '').trim().slice(0, n);

export async function POST(request) {
  const b = await body(request);
  if (b.website) return json({ ok: true }); // quietly ignore bots

  const s = getUser(request);
  const me = s ? await loadUser(s.uid) : null;
  const name = clip(me ? me.name : b.name, 80);
  const email = me ? me.email : cleanEmail(b.email);
  const message = clip(b.message, 4000);
  const topic = TOPICS.includes(b.topic) ? b.topic : 'other';

  if (!me && !name) return json({ error: 'Please tell us your name' }, 400);
  if (!validEmail(email)) return json({ error: 'Please enter a valid email address so we can reply' }, 400);
  if (message.length < 5) return json({ error: 'Please write a little more in your message' }, 400);

  const db = await messagesDb();
  const ip = request.headers.get('cf-connecting-ip') || '';
  const since = Date.now() - 3600 * 1000;
  const recent = await db.prepare('SELECT COUNT(*) AS n FROM messages WHERE ip = ? AND at > ?').bind(ip, since).first();
  if (recent && recent.n >= 5) return json({ error: 'Thanks! We already have your messages. Please wait a little before sending more.' }, 429);

  await db
    .prepare('INSERT INTO messages (at, kind, uid, name, email, topic, body, status, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(Date.now(), me ? 'feedback' : 'contact', me?.id || null, name, email, topic, message, 'new', ip)
    .run();
  await logEvent('message_received', me || { name }, topic);
  return json({ ok: true });
}
