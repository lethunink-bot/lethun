import { json, body, getUser } from './_lib.js';

// POST {text, language} -> grammar and spelling suggestions from LanguageTool's free public service.
// The browser normally asks LanguageTool directly; this is the backup route.
export async function POST(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const b = await body(request);
  const text = String(b.text || '').slice(0, 20000);
  const language = /^[a-zA-Z-]{2,10}$/.test(b.language || '') ? b.language : 'auto';
  if (!text.trim()) return json({ matches: [] });
  const res = await fetch('https://api.languagetool.org/v2/check', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({ text, language }),
  });
  if (res.status === 429) return json({ error: 'The free grammar checker is busy. Try again in a minute.' }, 429);
  if (!res.ok) return json({ error: 'The grammar checker is not available right now' }, 502);
  const data = await res.json();
  return json({ matches: data.matches || [], language: data.language });
}
