// Lethun Ink on Cloudflare: one Worker serves the app (static files) and the /api routes.
import { setBucket, get, put } from '../api/blob.js';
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
import * as admin from '../api/admin.js';
import * as contact from '../api/contact.js';
import { migrate } from './migrate.js';
import { getUser, loadUser, loadSettings, updateJSON, userPath, isOwner, clearCookie, logEvent } from '../api/_lib.js';

const ROUTES = { auth, books, file, fonts, grammar, history, presence, profile, ai, health, admin, contact };
const SETTINGS = ['AUTH_SECRET', 'TEAM_PASSWORD', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'ANTHROPIC_API_KEY', 'CLAUDE_MODEL'];

/* The key that signs sign-in sessions. If no AUTH_SECRET setting is given, Lethun Ink makes a random
   one the first time it runs and keeps it in its own database, which only this Worker can read. */
let key = null;
async function signingKey() {
  if (key) return key;
  const path = 'config/auth-secret.json';
  let found = await get(path);
  if (!found) {
    const fresh = [...crypto.getRandomValues(new Uint8Array(48))].map((b) => b.toString(16).padStart(2, '0')).join('');
    await put(path, JSON.stringify({ key: fresh }), { contentType: 'application/json', allowOverwrite: false }).catch(() => {});
    found = await get(path);
  }
  key = JSON.parse(await new Response(found.stream).text()).key;
  return key;
}

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

/* Short memory of accounts and settings, so pictures and saves don't re-read them every time */
const cache = new Map();
async function remembered(key, load, ms = 15000) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.value;
  const value = await load();
  cache.set(key, { value, at: Date.now() });
  if (cache.size > 500) cache.clear();
  return value;
}

/* Every signed-in request: the account must still exist and not be paused,
   and while the site is closed for maintenance only admins get in. */
async function gate(request, ctx) {
  const s = getUser(request);
  if (!s) return null;
  const u = await remembered('u:' + s.uid, () => loadUser(s.uid));
  if (!u) return json({ error: 'Please sign in again' }, 401, { 'set-cookie': clearCookie() });
  if (u.suspended && !isOwner(u)) return json({ error: 'Your account has been paused. Please contact Lethun Ink.' }, 403);
  const st = await remembered('settings', loadSettings);
  if (st.maintenance && !u.admin) return json({ error: 'Lethun Ink is closed for a short update. Please try again soon.' }, 503);
  if (!u.lastSeen || Date.now() - u.lastSeen > 3600 * 1000) {
    u.lastSeen = Date.now();
    ctx.waitUntil(updateJSON(userPath(u.id), null, (x) => { x.lastSeen = Date.now(); }).catch(() => {}));
    ctx.waitUntil(logEvent('visit', u));
  }
  return null;
}
export const forget = (uid) => { cache.delete('u:' + uid); cache.delete('settings'); };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/robots.txt') {
      const site = url.hostname === 'lethun.ink' || url.hostname === 'www.lethun.ink';
      const body = site ? 'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: https://lethun.ink/sitemap.xml\n' : 'User-agent: *\nDisallow: /\n';
      return new Response(body, { headers: { 'content-type': 'text/plain' } });
    }
    if (url.pathname === '/sitemap.xml') {
      const pages = ['', 'privacy', 'terms'].map((p) => `<url><loc>https://lethun.ink/${p}</loc></url>`).join('');
      return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages}</urlset>`, { headers: { 'content-type': 'application/xml' } });
    }
    if (url.hostname === 'www.lethun.ink') return Response.redirect('https://lethun.ink' + url.pathname + url.search, 301);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    // Hand the settings (secrets) and the storage to the shared API code
    for (const k of SETTINGS) if (typeof env[k] === 'string') process.env[k] = env[k];
    setBucket(env.DB);
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) process.env.AUTH_SECRET = await signingKey();

    const name = url.pathname.slice(5).replace(/\/$/, '');
    if (name === 'migrate') return migrate(request, env);
    const mod = ROUTES[name];
    if (!mod) return json({ error: 'Not found' }, 404);
    const handler = mod[request.method];
    if (!handler) return json({ error: 'Method not allowed' }, 405);
    try {
      if (name !== 'auth' && name !== 'health') {
        const stop = await gate(request, ctx);
        if (stop) return stop;
      }
      if (name === 'admin') cache.clear();
      return await handler(request);
    } catch (err) {
      console.error('API error', name, err);
      return json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  },
};
