import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { today, totalWords } from './model.js';
import { mergeBooks } from './merge.js';

const QUIET_MS = 8000; // save this long after typing stops
const MAX_WAIT_MS = 60000; // …or at least once a minute while typing
const SNAPSHOT_EVERY_MS = 20 * 60 * 1000; // automatic history snapshot
const POLL_MS = 120000;
const POLL_BUSY_MS = 30000; // when someone else is in the book
const PRESENCE_MS = 90000;

const draftKey = (id) => `qalam:draft:${id}`;
const snapKey = (id) => `qalam:snap:${id}`;

function readDraft(id) {
  try {
    return JSON.parse(localStorage.getItem(draftKey(id)) || 'null');
  } catch {
    return null;
  }
}
function writeDraft(id, data) {
  try {
    localStorage.setItem(draftKey(id), JSON.stringify(data));
  } catch {
    /* storage full — cloud save still works */
  }
}
function clearDraft(id) {
  try {
    localStorage.removeItem(draftKey(id));
  } catch {}
}

const SUMMARY_KEYS = ['title', 'subtitle', 'author', 'kind', 'direction', 'cover', 'color', 'series'];
const summaryOf = (b) => JSON.stringify(SUMMARY_KEYS.map((k) => b[k]));

export function useBook(id, onToast) {
  const [book, setBook] = useState(null);
  const [status, setStatus] = useState('loading');
  const [conflict, setConflict] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [rev, setRev] = useState(0); // bumps when content is replaced from outside the editor
  const [others, setOthers] = useState([]); // team members also in this book

  const bookRef = useRef(null);
  const baseRef = useRef(null); // the version last loaded from or saved to the server
  const whereRef = useRef('');
  const othersRef = useRef([]);
  const lastRefreshRef = useRef(Date.now());
  const etagRef = useRef(null);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const firstDirtyRef = useRef(null);
  const timerRef = useRef(null);
  const draftTimerRef = useRef(null);
  const indexRef = useRef({ summary: '', words: 0, at: 0 });
  const conflictRef = useRef(null);
  const toastRef = useRef(onToast);
  toastRef.current = onToast;

  const setConflictBoth = (c) => {
    conflictRef.current = c;
    setConflict(c);
  };

  const acceptServer = (srv, bump = true) => {
    bookRef.current = srv.book;
    baseRef.current = srv.book;
    etagRef.current = srv.etag;
    dirtyRef.current = false;
    firstDirtyRef.current = null;
    indexRef.current = { summary: summaryOf(srv.book), words: srv.book.words || 0, at: Date.now() };
    setBook(srv.book);
    if (bump) setRev((r) => r + 1);
    setStatus('saved');
  };

  /* ---------- load ---------- */
  useEffect(() => {
    let alive = true;
    setBook(null);
    setStatus('loading');
    setLoadError(null);
    setConflictBoth(null);
    (async () => {
      const local = readDraft(id);
      try {
        const srv = await api.getBook(id);
        if (!alive) return;
        if (local && local.dirty) {
          if (local.etag === srv.etag) {
            acceptServer(srv);
            bookRef.current = local.book;
            dirtyRef.current = true;
            setBook(local.book);
            setRev((r) => r + 1);
            setStatus('unsaved');
            schedule(1500);
          } else {
            acceptServer(srv);
            setConflictBoth({ theirs: srv.book, theirEtag: srv.etag, mine: local.book, fromDraft: true });
            setStatus('conflict');
          }
        } else {
          acceptServer(srv);
        }
      } catch (err) {
        if (!alive) return;
        if (local && local.book) {
          bookRef.current = local.book;
          etagRef.current = local.etag;
          dirtyRef.current = !!local.dirty;
          setBook(local.book);
          setStatus('offline');
          toastRef.current?.('You seem to be offline. Showing the copy saved on this device.');
        } else {
          setLoadError(err.status === 404 ? 'This book could not be found.' : err.message);
          setStatus('error');
        }
      }
    })();
    return () => {
      alive = false;
      clearTimeout(timerRef.current);
      clearTimeout(draftTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /* ---------- saving ---------- */
  const schedule = (delay) => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => save(), delay);
  };

  const maybeSnapshot = (snapshot) => {
    let last = 0;
    try {
      last = Number(localStorage.getItem(snapKey(id)) || 0);
    } catch {}
    if (Date.now() - last < SNAPSHOT_EVERY_MS) return;
    try {
      localStorage.setItem(snapKey(id), String(Date.now()));
    } catch {}
    api.saveVersion(id, snapshot).catch(() => {});
  };

  const save = useCallback(
    async ({ keepalive = false, force = false } = {}) => {
      if (!bookRef.current || conflictRef.current) return;
      if (!dirtyRef.current && !force) return;
      if (savingRef.current) {
        schedule(1500);
        return;
      }
      clearTimeout(timerRef.current);
      savingRef.current = true;
      setStatus('saving');
      const snapshot = bookRef.current;
      const sum = summaryOf(snapshot);
      const words = snapshot.words || 0;
      const indexChanged =
        sum !== indexRef.current.summary ||
        Math.abs(words - indexRef.current.words) >= 100 ||
        Date.now() - indexRef.current.at > 15 * 60 * 1000;
      try {
        const res = await api.saveBook(id, snapshot, etagRef.current, { indexChanged, keepalive });
        etagRef.current = res.etag;
        baseRef.current = snapshot;
        if (indexChanged) indexRef.current = { summary: sum, words, at: Date.now() };
        maybeSnapshot(snapshot);
        if (bookRef.current === snapshot) {
          dirtyRef.current = false;
          firstDirtyRef.current = null;
          clearDraft(id);
          setStatus('saved');
        } else {
          writeDraft(id, { book: bookRef.current, etag: etagRef.current, dirty: true, at: Date.now() });
          setStatus('unsaved');
          schedule(QUIET_MS);
        }
      } catch (err) {
        if (err.status === 409) {
          const theirs = err.data.book;
          const merged = theirs && baseRef.current ? mergeBooks(baseRef.current, bookRef.current, theirs) : null;
          if (merged && !merged.conflicts.length) {
            // different parts were changed: combine them and save again
            const book = { ...merged.book, words: totalWords(merged.book) };
            bookRef.current = book;
            baseRef.current = theirs;
            etagRef.current = err.data.etag;
            dirtyRef.current = true;
            setBook(book);
            setStatus('unsaved');
            toastRef.current?.(`Combined your changes with ${theirs.updatedBy || 'the team'}'s.`);
            schedule(400);
          } else {
            setConflictBoth({
              theirs,
              theirEtag: err.data.etag,
              mine: merged ? { ...merged.book, words: totalWords(merged.book) } : bookRef.current,
              conflicts: merged ? merged.conflicts : [],
            });
            setStatus('conflict');
          }
        } else if (err.status === 401) {
          setStatus('error');
          toastRef.current?.('Your login has expired. Please log in again. Your work is kept on this device.');
        } else {
          setStatus('offline');
          schedule(15000);
        }
      } finally {
        savingRef.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id]
  );

  /* ---------- editing ---------- */
  const update = useCallback(
    (fn) => {
      const prev = bookRef.current;
      if (!prev) return;
      let next = fn(prev);
      if (!next || next === prev) return;
      const words = totalWords(next);
      if (words !== (prev.words || 0) || !next.stats?.days?.[today()]) {
        const days = { ...(next.stats?.days || {}) };
        const t = today();
        days[t] = days[t] ? { ...days[t], end: words } : { start: prev.words || 0, end: words };
        next = { ...next, words, stats: { ...(next.stats || {}), days } };
      }
      bookRef.current = next;
      setBook(next);
      dirtyRef.current = true;
      if (!firstDirtyRef.current) firstDirtyRef.current = Date.now();
      if (!conflictRef.current) setStatus((s) => (s === 'saving' ? s : 'unsaved'));

      clearTimeout(draftTimerRef.current);
      draftTimerRef.current = setTimeout(
        () => writeDraft(id, { book: bookRef.current, etag: etagRef.current, dirty: true, at: Date.now() }),
        700
      );
      if (!conflictRef.current) {
        const waited = Date.now() - firstDirtyRef.current;
        schedule(Math.max(500, Math.min(QUIET_MS, MAX_WAIT_MS - waited)));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id]
  );

  const patch = useCallback((p) => update((b) => ({ ...b, ...p })), [update]);

  const patchItem = useCallback(
    (listName, itemId, p) =>
      update((b) => ({
        ...b,
        [listName]: (b[listName] || []).map((it) => (it.id === itemId ? { ...it, ...(typeof p === 'function' ? p(it) : p) } : it)),
      })),
    [update]
  );

  /* ---------- conflicts ---------- */
  const resolveConflict = useCallback(
    async (choice) => {
      const c = conflictRef.current;
      if (!c) return;
      if (choice === 'theirs') {
        await api.saveVersion(id, c.mine, 'My copy before taking the newer version').catch(() => {});
        clearDraft(id);
        setConflictBoth(null);
        acceptServer({ book: c.theirs, etag: c.theirEtag });
        toastRef.current?.('Loaded the newest version. Your copy is kept in History.');
      } else {
        await api.saveVersion(id, c.theirs, `${c.theirs?.updatedBy || 'Team'}'s version before overwrite`).catch(() => {});
        etagRef.current = c.theirEtag;
        baseRef.current = c.theirs;
        bookRef.current = c.mine;
        setBook(c.mine);
        setRev((r) => r + 1);
        dirtyRef.current = true;
        setConflictBoth(null);
        await save();
        toastRef.current?.('Kept your version. The other version is kept in History.');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, save]
  );

  /* ---------- refresh from team / save when leaving ---------- */
  useEffect(() => {
    const refresh = async () => {
      if (document.visibilityState !== 'visible' || dirtyRef.current || savingRef.current || conflictRef.current) return;
      lastRefreshRef.current = Date.now();
      try {
        const srv = await api.getBook(id);
        if (srv.etag !== etagRef.current && !dirtyRef.current && !savingRef.current) {
          acceptServer(srv, false);
          toastRef.current?.(`Updated with the latest changes from ${srv.book.updatedBy || 'the team'}.`);
        }
      } catch {}
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        if (dirtyRef.current) save({ keepalive: true });
      } else refresh();
    };
    const onUnload = (e) => {
      if (dirtyRef.current) {
        save({ keepalive: true });
        e.preventDefault();
        e.returnValue = '';
      }
    };
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save({ force: true });
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('keydown', onKey);
    const poll = setInterval(() => {
      const wait = othersRef.current.length ? POLL_BUSY_MS : POLL_MS;
      if (Date.now() - lastRefreshRef.current >= wait - 1000) refresh();
    }, POLL_BUSY_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('keydown', onKey);
      clearInterval(poll);
      if (dirtyRef.current) save({ keepalive: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, save]);

  /* ---------- who else is in this book ---------- */
  useEffect(() => {
    let stopped = false;
    const beat = async (leave = false) => {
      if (!leave && document.visibilityState !== 'visible') return;
      try {
        const r = await api.presence(id, whereRef.current, leave);
        if (!stopped) {
          othersRef.current = r.others || [];
          setOthers(r.others || []);
        }
      } catch {}
    };
    const first = setTimeout(() => beat(), 1500);
    const t = setInterval(() => beat(), PRESENCE_MS);
    return () => {
      stopped = true;
      clearTimeout(first);
      clearInterval(t);
      beat(true);
    };
  }, [id]);

  const setWhere = useCallback((w) => {
    whereRef.current = w || '';
  }, []);

  const saveNamedVersion = useCallback(
    async (label) => {
      if (dirtyRef.current) await save();
      await api.saveVersion(id, bookRef.current, label || 'Saved version');
    },
    [id, save]
  );

  const restore = useCallback(
    async (snapshot) => {
      await api.saveVersion(id, bookRef.current, 'Before restoring an older version').catch(() => {});
      const { snapshotLabel, snapshotBy, ...clean } = snapshot;
      update(() => ({ ...clean, id }));
      setRev((r) => r + 1);
      await save();
    },
    [id, update, save]
  );

  return {
    book, status, conflict, loadError, rev, others, setWhere,
    update, patch, patchItem, save, resolveConflict, saveNamedVersion, restore,
  };
}
