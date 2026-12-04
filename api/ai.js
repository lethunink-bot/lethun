import { json, getUser, loadUser } from './_lib.js';

// AI writing help straight from the Claude API (Anthropic).
// The key is kept secret in the ANTHROPIC_API_KEY environment variable on Vercel.
const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
const API = 'https://api.anthropic.com/v1/messages';

const TASKS = {
  continue: 'Continue the story from exactly where the text ends. Write about 120–180 words in the same voice, tense and language. Return only the new text.',
  simplify: 'Rewrite the text for young children aged 2–5: short, gentle sentences, simple words, a warm read-aloud rhythm. Keep the meaning and the language. Return only the rewritten text.',
  vivid: 'Rewrite the text to be more vivid, with sights, sounds and feelings, keeping roughly the same length, meaning and language. Return only the rewritten text.',
  shorten: 'Make the text shorter and tighter while keeping its meaning, voice and language. Return only the shortened text.',
  grammar: 'Correct spelling, grammar and punctuation only. Do not change the wording, style or language otherwise. Return only the corrected text.',
  translate_dv: 'Translate the text into natural, child-friendly Dhivehi written in Thaana script. Keep names as they are, and keep any Arabic duʿas in Arabic. Return only the translation.',
  translate_en: 'Translate the text into natural, warm English suitable for a children’s book. Keep names as they are, and keep any Arabic duʿas in Arabic. Return only the translation.',
  ideas: 'Suggest 5 short, different ideas for what could happen next in this story, as a numbered list, one line each, in the same language as the text.',
  summary: 'Write a 2–3 sentence synopsis of this chapter in the same language as the text. Return only the synopsis.',
  brief: 'Write a short illustration brief (2–4 sentences, in English) describing what the picture for this text should show: characters, setting, action, mood and colours. No text in the picture. Return only the brief.',
};

async function callClaude({ system, user, maxTokens }) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    const err = new Error('AI is not set up yet: add your Claude API key as ANTHROPIC_API_KEY in the Vercel project settings, then redeploy.');
    err.status = 503;
    throw err;
  }
  const res = await fetch(API, {
    method: 'POST',
    headers: {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      messages: [{ role: 'user', content: user }],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `AI request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return (data.content || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
}

// GET -> quick check that AI is switched on (tiny request, no book data)
export async function GET() {
  try {
    const out = await callClaude({ user: 'Reply with the word ok.', maxTokens: 5 });
    return json({ ok: true, model: MODEL, reply: out.slice(0, 20) });
  } catch (err) {
    return json({ ok: false, error: err.message }, 200);
  }
}

// POST {task, text, context?, title?} -> {text}
export async function POST(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  // AI uses the studio owner's own Claude key, so only the admin can use it
  if (!(await loadUser(user.uid))?.admin) return json({ error: 'AI help is not available on this account' }, 403);
  let body = {};
  try {
    body = await request.json();
  } catch {}
  const instruction = TASKS[body.task];
  if (!instruction) return json({ error: 'Unknown request' }, 400);
  const text = String(body.text || '').slice(0, 24000);
  if (!text.trim()) return json({ error: 'Select some text or write something first.' }, 400);
  const context = String(body.context || '').slice(0, 6000);

  const system =
    'You are a careful writing assistant inside a book-writing app used by a Maldivian children’s author. ' +
    'Her books are warm, gentle and family-centred, often with Islamic values, written in English and Dhivehi (Thaana). ' +
    'Never add content unsuitable for children. Never use markdown, headings or quotation marks around your answer.';
  const userMsg =
    `${instruction}\n\n` +
    (body.title ? `Book: ${String(body.title).slice(0, 200)}\n` : '') +
    (context ? `Story so far (for context only):\n${context}\n\n` : '') +
    `TEXT:\n${text}`;

  try {
    const out = await callClaude({ system, user: userMsg, maxTokens: 1400 });
    return json({ text: out });
  } catch (err) {
    const hint =
      err.status === 401 ? ' The Claude API key looks wrong. Check ANTHROPIC_API_KEY in Vercel.'
      : /credit|billing|balance/i.test(err.message) ? ' Add credit to your Anthropic account at console.anthropic.com.'
      : '';
    return json({ error: err.message + hint }, err.status === 503 ? 503 : 502);
  }
}
