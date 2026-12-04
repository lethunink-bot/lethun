import {
  json, getUser, sessionCookie, clearCookie, readCookie, sign, verify, newId,
  cleanEmail, loadUser, publicProfile,
  createUser, uidForEmail, readJSON, writeJSON, updateJSON, userPath, acceptInvites,
  loadSettings, logEvent, emailKey, isOwner, OWNER_EMAIL, purge,
} from './_lib.js';
const googleReady = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

// GET                     -> who am I (+ whether Google sign-in is available)
// GET ?google=start       -> go to Google
// GET ?google=callback    -> back from Google
// DELETE                  -> log out
export async function GET(request) {
  const url = new URL(request.url);
  const g = url.searchParams.get('google');
  if (g === 'start') return googleStart(url);
  if (g === 'callback') return googleCallback(request, url);

  const s = getUser(request);
  let user = s ? await loadUser(s.uid) : null;
  const paused = !!user?.suspended;
  if (paused) user = null;
  const st = await loadSettings();
  const site = { announcement: st.announcement || '', maintenance: !!st.maintenance, signupsOpen: !!st.signupsOpen };
  return json({ user: publicProfile(user), google: googleReady(), paused, site }, 200, s && !user ? { 'set-cookie': clearCookie() } : {});
}

// Email-and-password sign-in has been switched off: Lethun uses Google sign-in only.
export async function POST() {
  return json({ error: 'Please use “Continue with Google” to sign in.' }, 410);
}

export async function DELETE() {
  return json({ ok: true }, 200, { 'set-cookie': clearCookie() });
}

/* ---------- Google sign-in ---------- */

function redirect(to, cookies = []) {
  const headers = new Headers({ Location: to, 'cache-control': 'no-store' });
  for (const c of cookies) headers.append('set-cookie', c);
  return new Response(null, { status: 302, headers });
}

function googleStart(url) {
  if (!googleReady()) return redirect('/#/?error=google');
  const state = newId(16);
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: `${url.origin}/api/auth?google=callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  const cookie = `qalam_g=${sign({ state, exp: Math.floor(Date.now() / 1000) + 600 })}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=600`;
  return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`, [cookie]);
}

async function googleCallback(request, url) {
  const clearState = 'qalam_g=; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
  const fail = (why) => redirect(`/#/?error=${why}`, [clearState]);
  const saved = verify(readCookie(request, 'qalam_g'));
  const code = url.searchParams.get('code');
  if (!googleReady() || !code || !saved || saved.state !== url.searchParams.get('state')) return fail('google');

  // The code is swapped for the person's details directly with Google
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/api/auth?google=callback`,
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) return fail('google');
  const tok = await res.json();
  let info;
  try {
    info = JSON.parse(Buffer.from(String(tok.id_token).split('.')[1], 'base64url').toString());
  } catch {
    return fail('google');
  }
  if (info.aud !== process.env.GOOGLE_CLIENT_ID || !info.sub || !info.email || !info.email_verified) return fail('google');
  const email = cleanEmail(info.email);

  let user = null;
  const linked = await readJSON(`google/${info.sub}.json`);
  if (linked) user = await loadUser(linked.data.uid);
  if (!user) {
    const uid = await uidForEmail(email);
    if (uid) {
      // An email account already exists: Google has proved this person owns the email, so link it.
      // A password set before the email was proved is removed, in case someone else made the account.
      user = await updateJSON(userPath(uid), null, (u) => {
        delete u.passwordHash;
        delete u.passwordSalt;
        u.googleSub = info.sub;
        u.emailVerified = true;
        if (!u.photo && info.picture) u.photoUrl = info.picture;
      });
      if (user) await writeJSON(`google/${info.sub}.json`, { uid });
    }
  }
  let isNew = false;
  if (!user) {
    // New accounts: allowed while sign-ups are open, or for anyone with a book invite waiting
    const st = await loadSettings();
    const invited = await readJSON(`invites/${emailKey(email)}.json`);
    const siteInvite = await readJSON(`site-invites/${emailKey(email)}.json`);
    if (!st.signupsOpen && !invited && !siteInvite && email !== OWNER_EMAIL) return fail('closed');
    user = await createUser({ email, name: info.name || email.split('@')[0], googleSub: info.sub, photoUrl: info.picture });
    isNew = true;
  }
  if (user) {
    // An invite from the admin area: give the role it was made with, then it's used up
    const siteInvite = await readJSON(`site-invites/${emailKey(email)}.json`);
    if (siteInvite) {
      if (siteInvite.data.role === 'admin' && !user.admin) {
        user = (await updateJSON(userPath(user.id), null, (u) => { u.admin = true; })) || user;
      }
      await purge([`site-invites/${emailKey(email)}.json`]);
      await logEvent('invite_accepted', user, siteInvite.data.role);
    }
  }
  if (!user) return fail('google');
  if (user.suspended && !isOwner(user)) return fail('paused');
  if (!user.photoUrl && info.picture) {
    await updateJSON(userPath(user.id), null, (u) => { u.photoUrl = info.picture; }).catch(() => {});
  }
  await acceptInvites(user);
  await logEvent(isNew ? 'signup' : 'signin', user, email);
  return redirect('/#/', [clearState, sessionCookie(user)]);
}
