import {
  json, body, getUser, readJSON, writeJSON, updateJSON, bookSummary, safeId, isConflict, list, del,
  newId, metaPath, loadMeta, canOpen, access, myBookIds, addToLibrary, removeFromLibrary,
  loadUser, uidForEmail, cleanEmail, validEmail, emailKey, purge, bookPrefixes, logEvent,
} from './_lib.js';

// GET                    -> my library (books I own or that were shared with me)
// GET ?id=               -> one book (with etag and who it is shared with)
// POST {book}            -> create a book
// PUT ?id= {book, etag}  -> save (409 if someone else saved first)
// DELETE ?id=            -> delete (owner) or leave (member)
// POST ?id=&share=invite {email}  /  share=remove {uid|email}
export async function GET(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const id = safeId(new URL(request.url).searchParams.get('id'));
  if (!id) {
    const ids = await myBookIds(user.uid);
    const metas = await Promise.all(ids.map((b) => loadMeta(b).catch(() => null)));
    const books = metas
      .filter((m) => canOpen(m, user.uid))
      .map((m) => ({ ...m.summary, shared: (m.members || []).length > 0, mine: m.owner === user.uid, ownerName: m.people?.[m.owner]?.name || '' }))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return json({ books });
  }
  const meta = await access(id, user.uid);
  if (!meta) return json({ error: 'Book not found' }, 404);
  if (new URL(request.url).searchParams.get('sharing')) return json({ sharing: sharing(meta, user.uid) });
  const cur = await readJSON(`books/${id}.json`);
  if (!cur) return json({ error: 'Book not found' }, 404);
  return json({ book: cur.data, etag: cur.etag, sharing: sharing(meta, user.uid) });
}

function sharing(meta, uid) {
  const people = meta.people || {};
  return {
    owner: { id: meta.owner, ...(people[meta.owner] || {}) },
    members: (meta.members || []).map((m) => ({ id: m, ...(people[m] || {}) })),
    invites: meta.invites || [],
    isOwner: meta.owner === uid,
  };
}

export async function POST(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const share = new URL(request.url).searchParams.get('share');
  if (share) return shareAction(request, user, share);

  const { book } = await body(request);
  if (!book || typeof book !== 'object') return json({ error: 'Missing book' }, 400);
  const me = await loadUser(user.uid);
  const id = newId();
  const now = Date.now();
  const full = { ...book, id, createdAt: now, createdBy: user.name, updatedAt: now, updatedBy: user.name };
  const etag = await writeJSON(`books/${id}.json`, full, { create: true });
  await writeJSON(metaPath(id), {
    id, owner: user.uid, members: [], invites: [],
    people: { [user.uid]: { name: user.name, email: me?.email || '' } },
    summary: bookSummary(full, user),
  }, { create: true });
  await addToLibrary(user.uid, id);
  await logEvent('book_created', user);
  return json({ book: full, etag });
}

export async function PUT(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const id = safeId(new URL(request.url).searchParams.get('id'));
  if (!id) return json({ error: 'Missing book' }, 400);
  if (!(await access(id, user.uid))) return json({ error: 'Book not found' }, 404);
  const { book, etag, force, indexChanged } = await body(request);
  const full = { ...book, id, updatedAt: Date.now(), updatedBy: user.name };
  let newEtag;
  try {
    newEtag = await writeJSON(`books/${id}.json`, full, force ? {} : { ifMatch: etag });
  } catch (err) {
    if (isConflict(err)) {
      const cur = await readJSON(`books/${id}.json`);
      return json({ error: 'conflict', book: cur && cur.data, etag: cur && cur.etag }, 409);
    }
    throw err;
  }
  if (indexChanged) {
    await updateJSON(metaPath(id), null, (m) => {
      m.summary = bookSummary(full, user);
    });
  }
  return json({ ok: true, etag: newEtag, updatedAt: full.updatedAt });
}

export async function DELETE(request) {
  const user = getUser(request);
  if (!user) return json({ error: 'Not logged in' }, 401);
  const id = safeId(new URL(request.url).searchParams.get('id'));
  if (!id) return json({ error: 'Missing book' }, 400);
  const meta = await access(id, user.uid);
  if (!meta) return json({ error: 'Book not found' }, 404);

  if (meta.owner !== user.uid) {
    // Someone it was shared with: they just leave the book
    await updateJSON(metaPath(id), null, (m) => {
      m.members = (m.members || []).filter((x) => x !== user.uid);
    });
    await removeFromLibrary(user.uid, id);
    return json({ ok: true, left: true });
  }

  await purge(bookPrefixes(id));
  for (const inv of meta.invites || []) await dropPendingInvite(inv.email, id);
  await removeFromLibrary(user.uid, id);
  for (const m of meta.members || []) await removeFromLibrary(m, id).catch(() => {});
  await logEvent('book_deleted', user);
  return json({ ok: true });
}

async function dropPendingInvite(email, bookId) {
  await updateJSON(`invites/${emailKey(email)}.json`, null, (d) => {
    d.books = (d.books || []).filter((b) => b !== bookId);
  }).catch(() => {});
}

/* Sharing: only the owner can invite or remove people */
async function shareAction(request, user, action) {
  const id = safeId(new URL(request.url).searchParams.get('id'));
  const meta = id && (await access(id, user.uid));
  if (!meta) return json({ error: 'Book not found' }, 404);
  if (meta.owner !== user.uid) return json({ error: 'Only the owner of this book can change who it is shared with' }, 403);
  const b = await body(request);

  if (action === 'invite') {
    const email = cleanEmail(b.email);
    if (!validEmail(email)) return json({ error: 'Please enter a valid email address' }, 400);
    const uid = await uidForEmail(email);
    if (uid === user.uid) return json({ error: 'That is your own email' }, 400);
    let added = 'invited';
    if (uid) {
      const them = await loadUser(uid);
      await updateJSON(metaPath(id), null, (m) => {
        if (!(m.members || []).includes(uid)) m.members = [...(m.members || []), uid];
        m.invites = (m.invites || []).filter((i) => i.email !== email);
        m.people = { ...(m.people || {}), [uid]: { name: them?.name || email, email } };
      });
      await addToLibrary(uid, id);
      added = 'added';
    } else {
      await updateJSON(metaPath(id), null, (m) => {
        m.invites = [...(m.invites || []).filter((i) => i.email !== email), { email, at: Date.now(), by: user.name }];
      });
      await updateJSON(`invites/${emailKey(email)}.json`, { books: [] }, (d) => {
        d.books = [...new Set([...(d.books || []), id])];
      });
    }
    await logEvent('book_shared', user);
    const fresh = await loadMeta(id);
    return json({ ok: true, result: added, sharing: sharing(fresh, user.uid) });
  }

  if (action === 'remove') {
    const rid = safeId(b.uid);
    if (rid && (meta.members || []).includes(rid)) {
      await updateJSON(metaPath(id), null, (m) => {
        m.members = (m.members || []).filter((x) => x !== rid);
      });
      await removeFromLibrary(rid, id).catch(() => {});
    } else if (b.email) {
      const email = cleanEmail(b.email);
      await updateJSON(metaPath(id), null, (m) => {
        m.invites = (m.invites || []).filter((i) => i.email !== email);
      });
      await dropPendingInvite(email, id);
    }
    const fresh = await loadMeta(id);
    return json({ ok: true, sharing: sharing(fresh, user.uid) });
  }
  if (action === 'transfer') {
    // Give the book to someone it is shared with; the old owner stays on as a member
    const to = safeId(b.uid);
    if (!to || !(meta.members || []).includes(to)) return json({ error: 'You can only hand a book to someone it is already shared with' }, 400);
    await updateJSON(metaPath(id), null, (m) => {
      m.members = [...(m.members || []).filter((x) => x !== to), user.uid];
      m.owner = to;
    });
    await logEvent('book_transferred', user);
    const fresh = await loadMeta(id);
    return json({ ok: true, sharing: sharing(fresh, user.uid) });
  }
  return json({ error: 'Unknown action' }, 400);
}
