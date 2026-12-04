// Lethun on Cloudflare: one Worker serves the app (static files) and the /api routes.
import { setBucket } from '../api/blob.js';
import * as auth from '../api/auth.js';
import * as books from '../api/books.js';
import * as file from '../api/file.js';
import * as fonts from '../api/fonts.js';
import * as grammar from '../api/grammar.js';
import * as history from '../api/history.js';
import * as presence from '../api/presence.js';
import * as profile from '../api/profile.js';
import * as ai from '../api/ai.js';
import * as health from '../api/health.js';
import { migrate } from './migrate.js';

const ROUTES = { auth, books, file, fonts, grammar, history, presence, profile, ai, health };
const SETTINGS = ['AUTH_SECRET', 'TEAM_PASSWORD', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'ANTHROPIC_API_KEY', 'CLAUDE_MODEL'];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    // Hand the settings (secrets) and the storage to the shared API code
    for (const k of SETTINGS) if (typeof env[k] === 'string') process.env[k] = env[k];
    setBucket(env.BUCKET);
    if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32) {
      return json({ error: 'Lethun is not set up yet: AUTH_SECRET is missing' }, 503);
    }

    const name = url.pathname.slice(5).replace(/\/$/, '');
    if (name === 'migrate') return migrate(request, env);
    const mod = ROUTES[name];
    if (!mod) return json({ error: 'Not found' }, 404);
    const handler = mod[request.method];
    if (!handler) return json({ error: 'Method not allowed' }, 405);
    try {
      return await handler(request);
    } catch (err) {
      console.error('API error', name, err);
      return json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  },
};
