import { Component, useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { useApp, go } from './App.jsx';
import { timeAgo } from './model.js';
import TopBar, { Avatar } from './TopBar.jsx';
import './admin.css';

const TABS = [
  ['overview', 'Overview'],
  ['users', 'People'],
  ['books', 'Books'],
  ['activity', 'Activity'],
  ['settings', 'Settings'],
];

export const size = (n) => {
  if (!n) return '0 KB';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
};
const when = (t) => (t ? timeAgo(t) : 'Never');
const date = (t) => (t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const EVENT_NAMES = {
  signup: 'Joined Lethun',
  signin: 'Signed in',
  book_created: 'Started a book',
  book_deleted: 'Deleted a book',
  book_shared: 'Shared a book',
  admin_settings: 'Changed site settings',
  admin_paused: 'Paused an account',
  admin_unpaused: 'Unpaused an account',
  admin_granted: 'Made someone an admin',
  admin_removed: 'Removed an admin',
  admin_user_deleted: 'Deleted an account',
  admin_book_deleted: 'Deleted a book (admin)',
};

class Catch extends Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidUpdate(prev) { if (prev.view !== this.props.view && this.state.err) this.setState({ err: null }); }
  render() {
    if (this.state.err) {
      return (
        <section className="panel">
          <h2>This part of the admin area couldn&rsquo;t be shown</h2>
          <p className="muted small">Send this to Claude: {String(this.state.err?.message || this.state.err)}</p>
        </section>
      );
    }
    return this.props.children;
  }
}

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const txt = (v, d = '') => (v === null || v === undefined ? d : typeof v === 'string' ? v : typeof v === 'number' ? String(v) : d);

export default function Admin({ tab = 'overview' }) {
  const { user, toast } = useApp();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState('');
  const view = TABS.some(([k]) => k === tab) ? tab : 'overview';

  const load = useCallback(() => {
    setData(null);
    api.admin(view).then(setData).catch((e) => { toast(e.message); setData({ error: true }); });
  }, [view, toast]);
  useEffect(load, [load]);

  if (!user.admin) {
    return (
      <div className="page"><TopBar /><main className="admin"><p>This page is only for Lethun admins.</p></main></div>
    );
  }

  const act = async (label, action, fields, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(label);
    try {
      const r = await api.adminDo(action, fields);
      if (r.settings) setData((d) => ({ ...d, settings: r.settings }));
      else load();
      toast('Done.');
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="page">
      <TopBar />
      <main className="admin">
        <h1>Admin</h1>
        <nav className="tabs admin-tabs">
          {TABS.map(([k, label]) => (
            <a key={k} href={`#/admin/${k}`} className={view === k ? 'on' : ''}>{label}</a>
          ))}
        </nav>
        {!data && <p className="muted">Loading…</p>}
        <Catch view={view}>
          {data && !data.error && view === 'overview' && data.stats && <Overview d={data} />}
          {data && !data.error && view === 'users' && data.users && <People d={data} act={act} busy={busy} />}
          {data && !data.error && view === 'books' && data.books && <Books d={data} act={act} busy={busy} />}
          {data && !data.error && view === 'activity' && <Activity events={data.events} />}
          {data && !data.error && view === 'settings' && data.settings && <Settings d={data} act={act} busy={busy} />}
        </Catch>
      </main>
    </div>
  );
}

function Overview({ d }) {
  const s = d.stats;
  const used = Math.min(100, (s.bytes / s.limitBytes) * 100);
  return (
    <>
      {(d.settings.maintenance || !d.settings.signupsOpen || d.settings.announcement) && (
        <div className="admin-flags">
          {d.settings.maintenance && <span className="flag red">Closed for maintenance</span>}
          {!d.settings.signupsOpen && <span className="flag">New sign-ups are off</span>}
          {d.settings.announcement && <span className="flag">Announcement is showing</span>}
        </div>
      )}
      <div className="stat-grid">
        <Stat n={s.users} label="People" sub={`${s.newUsers7} new this week`} href="#/admin/users" />
        <Stat n={s.active7} label="Active this week" sub={s.suspended ? `${s.suspended} paused` : 'Signed in or saved'} />
        <Stat n={s.books} label="Books" sub={`${s.picture} picture books, ${s.shared} shared`} href="#/admin/books" />
        <Stat n={num(s.words).toLocaleString()} label="Words written" sub="Across all books" />
      </div>
      <section className="panel">
        <h2>Storage</h2>
        <div className="meter"><span style={{ width: `${Math.max(used, 0.5)}%` }} /></div>
        <p className="muted small">{size(s.bytes)} used of the free {size(s.limitBytes)}.</p>
      </section>
      <section className="panel">
        <div className="row between"><h2>Latest activity</h2><a href="#/admin/activity" className="small">See all</a></div>
        <Activity events={d.events} compact />
      </section>
    </>
  );
}

function Stat({ n, label, sub, href }) {
  const inner = (
    <>
      <strong>{n}</strong>
      <span>{label}</span>
      <small className="muted">{sub}</small>
    </>
  );
  return href ? <a className="stat" href={href}>{inner}</a> : <div className="stat">{inner}</div>;
}

function People({ d, act, busy }) {
  const [q, setQ] = useState('');
  const list = d.users.filter((u) => !q || (txt(u.name) + ' ' + txt(u.email)).toLowerCase().includes(q.toLowerCase()));
  return (
    <section className="panel">
      <div className="row between wrap">
        <h2>{d.users.length} {d.users.length === 1 ? 'person' : 'people'}</h2>
        <input className="admin-search" placeholder="Search by name or email" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="admin-list">
        {list.map((u) => (
          <div key={u.id} className={'admin-item' + (u.suspended ? ' dim' : '')}>
            <Avatar user={u} />
            <div className="grow">
              <div className="row wrap gap-s">
                <strong dir="auto">{txt(u.name, 'No name')}</strong>
                {u.owner && <span className="flag">Owner</span>}
                {!u.owner && u.admin && <span className="flag">Admin</span>}
                {u.suspended && <span className="flag red">Paused</span>}
              </div>
              <div className="muted small">{txt(u.email)}</div>
              <div className="muted small">
                Joined {date(num(u.createdAt))} · Last seen {when(num(u.lastSeen))} · {u.books} {u.books === 1 ? 'book' : 'books'}
                {u.sharedWithThem ? `, ${u.sharedWithThem} shared with them` : ''} · {size(num(u.bytes))}
              </div>
            </div>
            {!u.owner && u.id !== d.me && (
              <div className="admin-actions">
                <button className="ghost small" disabled={!!busy} onClick={() => act('p' + u.id, 'suspend', { uid: u.id, on: !u.suspended }, u.suspended ? null : `Pause ${u.name}'s account? They won't be able to sign in until you unpause it. Their books are kept.`)}>
                  {u.suspended ? 'Unpause' : 'Pause'}
                </button>
                {d.owner && (
                  <button className="ghost small" disabled={!!busy} onClick={() => act('a' + u.id, 'admin', { uid: u.id, on: !u.admin }, u.admin ? null : `Make ${u.name} an admin? Admins can see everyone's accounts and books in this area, pause accounts and change site settings.`)}>
                    {u.admin ? 'Remove admin' : 'Make admin'}
                  </button>
                )}
                {d.owner && (
                  <button className="ghost small danger" disabled={!!busy} onClick={() => act('d' + u.id, 'deleteUser', { uid: u.id }, `Delete ${u.name}'s account (${u.email}) for good?\n\nThis also deletes the ${u.books} ${u.books === 1 ? 'book' : 'books'} they own, with all versions and pictures. It can't be undone.`)}>
                    Delete
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
        {!list.length && <p className="muted">No one matches that search.</p>}
      </div>
    </section>
  );
}

function Books({ d, act, busy }) {
  const [q, setQ] = useState('');
  const list = d.books.filter((b) => !q || (txt(b.title) + ' ' + txt(b.ownerName) + ' ' + txt(b.ownerEmail)).toLowerCase().includes(q.toLowerCase()));
  return (
    <section className="panel">
      <div className="row between wrap">
        <h2>{d.books.length} {d.books.length === 1 ? 'book' : 'books'}</h2>
        <input className="admin-search" placeholder="Search by title or owner" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <p className="muted small">Book contents stay private to their owners. Here you can see who owns each book and how much space it uses.</p>
      <div className="admin-list">
        {list.map((b) => (
          <div key={b.id} className="admin-item">
            <div className="grow">
              <div className="row wrap gap-s">
                <strong dir="auto">{txt(b.title, 'Untitled')}</strong>
                <span className="flag">{b.kind === 'picture' ? 'Picture book' : 'Chapter book'}</span>
              </div>
              <div className="muted small">Owner: {txt(b.ownerName, 'Unknown')}{b.ownerEmail ? ` (${txt(b.ownerEmail)})` : ''}</div>
              <div className="muted small">
                {num(b.words).toLocaleString()} words · {size(num(b.bytes))} · Updated {when(num(b.updatedAt))}{b.updatedBy ? ` by ${txt(b.updatedBy)}` : ''}
              </div>
              {((b.members || []).length > 0 || (b.invites || []).length > 0) && (
                <div className="muted small">
                  Shared with {[...(b.members || []).map((m) => txt(m, 'Someone')), ...(b.invites || []).map((e) => `${txt(e)} (invited)`)].join(', ')}
                </div>
              )}
            </div>
            <div className="admin-actions">
              <button className="ghost small danger" disabled={!!busy} onClick={() => act('b' + b.id, 'deleteBook', { id: b.id }, `Delete "${b.title}" for good, with all its versions and pictures? It disappears for ${b.ownerName} and everyone it's shared with. This can't be undone.`)}>
                Delete
              </button>
            </div>
          </div>
        ))}
        {!list.length && <p className="muted">No books match that search.</p>}
      </div>
    </section>
  );
}

function Activity({ events, compact }) {
  if (!events?.length) return <p className="muted">Nothing yet. Sign-ins, new books and sharing will show here.</p>;
  const body = (
    <div className="admin-log">
      {events.map((e) => (
        <div key={e.id} className="log-row">
          <span className="muted small log-when" title={new Date(num(e.at)).toLocaleString()}>{timeAgo(num(e.at))}</span>
          <span><strong dir="auto">{txt(e.name, 'Someone')}</strong> {(EVENT_NAMES[e.type] || e.type).toLowerCase()}{e.detail ? <span className="muted" dir="auto">: {txt(e.detail)}</span> : ''}</span>
        </div>
      ))}
    </div>
  );
  return compact ? body : <section className="panel"><h2>Activity</h2>{body}</section>;
}

function Settings({ d, act, busy }) {
  const s = d.settings;
  const [text, setText] = useState(s.announcement || '');
  return (
    <>
      <section className="panel">
        <h2>New sign-ups</h2>
        <p className="muted">When this is off, only people you invite to a book can create an account.</p>
        <Toggle on={s.signupsOpen} disabled={!!busy} label={s.signupsOpen ? 'Anyone can sign up' : 'Invite only'} onChange={(v) => act('su', 'settings', { signupsOpen: v })} />
      </section>
      <section className="panel">
        <h2>Announcement</h2>
        <p className="muted">A short message shown at the top of the app for everyone, for example about new features or a planned break.</p>
        <textarea rows={2} maxLength={280} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Picture book layouts now support double-page spreads!" dir="auto" />
        <div className="row gap-s">
          <button className="primary" disabled={!!busy || text === (s.announcement || '')} onClick={() => act('an', 'settings', { announcement: text })}>Show announcement</button>
          {s.announcement && <button className="ghost" disabled={!!busy} onClick={() => { setText(''); act('an', 'settings', { announcement: '' }); }}>Remove it</button>}
        </div>
      </section>
      <section className="panel">
        <h2>Maintenance</h2>
        <p className="muted">Closes the app for everyone except admins, for example while you fix something. People see a short "back soon" message.</p>
        <Toggle on={s.maintenance} disabled={!!busy} danger label={s.maintenance ? 'Closed for maintenance' : 'Open'} onChange={(v) => act('mn', 'settings', { maintenance: v }, v ? 'Close Lethun for everyone except admins?' : null)} />
      </section>
      <section className="panel">
        <h2>Shortcuts</h2>
        <div className="row wrap gap-s">
          <a className="btn ghost" href="https://dash.cloudflare.com" target="_blank" rel="noreferrer">Cloudflare dashboard</a>
          <a className="btn ghost" href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Google sign-in settings</a>
          <a className="btn ghost" href="https://github.com/lethunink-bot/lethun" target="_blank" rel="noreferrer">Code on GitHub</a>
          <button className="ghost" onClick={() => go('profile')}>My profile</button>
        </div>
      </section>
    </>
  );
}

function Toggle({ on, label, onChange, disabled, danger }) {
  return (
    <label className={'admin-toggle' + (danger && on ? ' danger' : '')}>
      <input type="checkbox" checked={!!on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="track"><span /></span>
      <span>{label}</span>
    </label>
  );
}
