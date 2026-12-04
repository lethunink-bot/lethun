import { Component, useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { useApp, go } from './App.jsx';
import { timeAgo } from './model.js';
import TopBar, { Avatar } from './TopBar.jsx';
import './admin.css';

const TABS = [
  ['overview', 'Overview'],
  ['users', 'People'],
  ['messages', 'Messages'],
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
  signup: 'Joined Lethun Ink',
  signin: 'Signed in',
  book_created: 'Started a book',
  book_deleted: 'Deleted a book',
  book_shared: 'Shared a book',
  book_transferred: 'Handed a book to another writer',
  admin_settings: 'Changed site settings',
  admin_paused: 'Paused an account',
  admin_unpaused: 'Unpaused an account',
  admin_granted: 'Made someone an admin',
  admin_removed: 'Removed an admin',
  admin_user_deleted: 'Deleted an account',
  invite_sent: 'Sent an invite',
  invite_cancelled: 'Cancelled an invite',
  invite_accepted: 'Accepted an invite and joined as',
  message_received: 'Sent a message',
  account_deleted: 'Deleted their own account',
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

/* Save rows as a spreadsheet file (CSV opens in Excel, Numbers and Google Sheets) */
function downloadCsv(name, header, rows) {
  const cell = (v) => {
    const t = String(v ?? '');
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const text = '\ufeff' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const iso = (t) => (t ? new Date(t).toISOString().replace('T', ' ').slice(0, 16) : '');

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
      <div className="page"><TopBar /><main className="admin"><p>This page is only for Lethun Ink admins.</p></main></div>
    );
  }

  const act = async (label, action, fields, confirmText) => {
    if (action === 'noop') return load();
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
        <div className="admin-head">
          <h1>Admin</h1>
          <button className="ghost small" onClick={load} disabled={!data}>Refresh</button>
        </div>
        <nav className="tabs admin-tabs">
          {TABS.map(([k, label]) => (
            <a key={k} href={`#/admin/${k}`} className={view === k ? 'on' : ''}>{label}</a>
          ))}
        </nav>
        {!data && <p className="muted">Loading…</p>}
        <Catch view={view}>
          {data && !data.error && view === 'overview' && data.stats && <Overview d={data} />}
          {data && !data.error && view === 'users' && data.users && <People d={data} act={act} busy={busy} />}
          {data && !data.error && view === 'messages' && data.messages && <Messages d={data} act={act} busy={busy} />}
          {data && !data.error && view === 'activity' && <Activity events={data.events} full />}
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
        <Stat n={s.books} label="Books" sub="Private to their writers" />
        <Stat n={num(s.words).toLocaleString()} label="Words written" sub="Across all books" />
      </div>
      <section className="panel">
        <div className="row between wrap"><h2>Last 30 days</h2><span className="chart-key"><i className="k1" />New people <i className="k2" />Active people</span></div>
        <Chart c={d.chart} />
      </section>
      <div className="admin-two">
      <section className="panel">
        <h2>System status</h2>
        <ul className="status-list">
          <Status ok label="Website and app" note="Running on Cloudflare" />
          <Status ok={d.system?.google} label="Google sign-in" note={d.system?.google ? 'Set up' : 'Keys missing in Cloudflare settings'} />
          <Status ok label="Database" note={`${size(s.bytes)} of ${size(s.limitBytes)}`} />
          <Status ok label="Grammar checker" note="LanguageTool (free)" />
          <Status ok={d.system?.ai} warn={!d.system?.ai} label="AI writing help" note={d.system?.ai ? 'Set up (owner only)' : 'Not set up (optional)'} />
        </ul>
      </section>
      <section className="panel">
        <h2>Storage</h2>
        <div className="meter"><span style={{ width: `${Math.max(used, 0.5)}%` }} /></div>
        <p className="muted small">{size(s.bytes)} used of the free {size(s.limitBytes)} ({used < 1 ? 'under 1' : Math.round(used)}%).</p>
        <h2 className="mt">Inbox</h2>
        <p className="muted small">{d.unread ? <a href="#/admin/messages">{d.unread} new {d.unread === 1 ? 'message' : 'messages'}</a> : 'No new messages.'}</p>
      </section>
      </div>
      <section className="panel">
        <div className="row between"><h2>Latest activity</h2><a href="#/admin/activity" className="small">See all</a></div>
        <Activity events={d.events} compact />
      </section>
    </>
  );
}

function Status({ ok, warn, label, note }) {
  return (
    <li>
      <span className={'st-dot ' + (ok ? 'ok' : warn ? 'warn' : 'bad')} aria-hidden="true" />
      <span className="grow">{label}</span>
      <span className="muted small">{note}</span>
    </li>
  );
}

function Chart({ c }) {
  if (!c) return null;
  const max = Math.max(1, ...c.signups, ...c.active);
  const W = 600, H = 140, bw = W / c.days.length;
  const label = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return (
    <div className="adm-chart">
      <svg viewBox={`0 0 ${W} ${H + 18}`} role="img" aria-label="New and active people per day over the last 30 days">
        {[0.5, 1].map((f) => <line key={f} x1="0" x2={W} y1={H - H * f} y2={H - H * f} className="grid" />)}
        {c.days.map((t, i) => {
          const a = (c.active[i] / max) * H;
          const n = (c.signups[i] / max) * H;
          return (
            <g key={t}>
              <title>{`${label(t)}: ${c.active[i]} active, ${c.signups[i]} new`}</title>
              <rect x={i * bw + bw * 0.15} y={H - a} width={bw * 0.7} height={Math.max(a, 0)} rx="2" className="b2" />
              <rect x={i * bw + bw * 0.3} y={H - n} width={bw * 0.4} height={Math.max(n, 0)} rx="2" className="b1" />
            </g>
          );
        })}
        <text x="0" y={H + 14} className="lbl">{label(c.days[0])}</text>
        <text x={W} y={H + 14} textAnchor="end" className="lbl">Today</text>
        <text x="0" y="10" className="lbl">{max}</text>
      </svg>
    </div>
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

function InviteBox({ d, act, busy }) {
  const { toast } = useApp();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('writer');
  const [sent, setSent] = useState(null);
  const message = (to, r) => {
    const subject = 'You\u2019re invited to Lethun Ink';
    const body = `Hi,\n\nI\u2019d like you to join Lethun Ink${r === 'admin' ? ' as an admin' : ''}, a studio for writing and publishing books in English, Dhivehi and Arabic.\n\nOpen https://app.lethun.ink and tap \u201cContinue with Google\u201d using this email address (${to}). Your account will be ready.\n\nSee you there!`;
    return { subject, body, mailto: `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
  };
  const send = async (e) => {
    e.preventDefault();
    const to = email.trim().toLowerCase();
    try {
      const r = await api.adminDo('invite', { email: to, role });
      if (r.existing) {
        toast(r.madeAdmin ? `${to} already has an account, so they are now an admin.` : `${to} already has an account.`);
        setEmail('');
        act('', 'noop');
        return;
      }
      setSent({ to, role, ...message(to, role) });
      setEmail('');
      act('', 'noop');
    } catch (err) {
      toast(err.message);
    }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(sent.body); toast('Invite message copied.'); } catch { toast('Could not copy. Select the text and copy it.'); }
  };
  return (
    <section className="panel">
      <h2>Invite someone</h2>
      <p className="muted small">They sign in with Google using this email and their account is ready, even when sign-ups are invite only.</p>
      <form className="invite-form" onSubmit={send}>
        <input type="email" required placeholder="their@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
          <option value="writer">Writer</option>
          {d.owner && <option value="admin">Admin</option>}
        </select>
        <button className="primary" disabled={!!busy || !email}>Create invite</button>
      </form>
      {sent && (
        <div className="invite-ready">
          <p><strong>Invite ready for {sent.to}</strong> ({sent.role === 'admin' ? 'Admin' : 'Writer'}). Send them the message:</p>
          <div className="row wrap gap-s">
            <a className="btn primary-link" href={sent.mailto}>Open in my email</a>
            <button className="ghost" onClick={copy}>Copy message</button>
            <button className="ghost" onClick={() => setSent(null)}>Done</button>
          </div>
        </div>
      )}
      {d.invites?.length > 0 && (
        <div className="admin-list">
          <h3 className="small muted">Waiting to join</h3>
          {d.invites.map((i) => (
            <div key={i.email} className="admin-item">
              <div className="grow">
                <div className="row wrap gap-s"><strong>{txt(i.email)}</strong><span className="flag">{i.role === 'admin' ? 'Admin' : 'Writer'}</span></div>
                <div className="muted small">Invited {when(num(i.at))}{i.by ? ` by ${txt(i.by)}` : ''}</div>
              </div>
              <div className="admin-actions">
                <a className="btn ghost small" href={message(i.email, i.role).mailto}>Email again</a>
                {(d.owner || i.role !== 'admin') && <button className="ghost small danger" disabled={!!busy} onClick={() => act('ci', 'cancelInvite', { email: i.email }, `Cancel the invite for ${i.email}?`)}>Cancel</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const FILTERS = [
  ['all', 'Everyone'],
  ['admins', 'Admins'],
  ['active', 'Active this month'],
  ['quiet', 'Not seen in 30 days'],
  ['paused', 'Paused'],
];

function People({ d, act, busy }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState('all');
  const month = Date.now() - 30 * 24 * 3600 * 1000;
  const list = d.users
    .filter((u) => !q || (txt(u.name) + ' ' + txt(u.email)).toLowerCase().includes(q.toLowerCase()))
    .filter((u) => f === 'all' || (f === 'admins' && u.admin) || (f === 'paused' && u.suspended) || (f === 'active' && num(u.lastSeen) > month) || (f === 'quiet' && num(u.lastSeen) <= month));
  const exportCsv = () =>
    downloadCsv('lethun-people', ['Name', 'Email', 'Pen name', 'Role', 'Status', 'Joined', 'Last seen', 'Books', 'Storage'],
      list.map((u) => [txt(u.name), txt(u.email), txt(u.penName), u.owner ? 'Owner' : u.admin ? 'Admin' : 'Writer', u.suspended ? 'Paused' : 'Active', iso(num(u.createdAt)), iso(num(u.lastSeen)), num(u.books), size(num(u.bytes))]));
  return (
    <>
    <InviteBox d={d} act={act} busy={busy} />
    <section className="panel">
      <div className="row between wrap">
        <h2>{d.users.length} {d.users.length === 1 ? 'person' : 'people'}</h2>
        <div className="row gap-s wrap">
          <input className="admin-search" placeholder="Search by name or email" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="ghost small" onClick={exportCsv}>Export to spreadsheet</button>
        </div>
      </div>
      <div className="seg wrap admin-filter">
        {FILTERS.map(([k, label]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{label}</button>)}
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
                  <button className="ghost small" disabled={!!busy} onClick={() => act('a' + u.id, 'admin', { uid: u.id, on: !u.admin }, u.admin ? null : `Make ${u.name} an admin? Admins can see everyone's accounts (not their books), invite writers, pause accounts and change site settings.`)}>
                    {u.admin ? 'Remove admin' : 'Make admin'}
                  </button>
                )}
                {d.owner && (
                  <button className="ghost small danger" disabled={!!busy} onClick={() => act('d' + u.id, 'deleteUser', { uid: u.id }, `Delete ${u.name}'s account (${u.email}) for good?\n\nThis also deletes the ${u.books} ${u.books === 1 ? 'book' : 'books'} they own. It can't be undone.`)}>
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
    </>
  );
}

const GROUPS = [
  ['all', 'Everything', () => true],
  ['accounts', 'Sign-ups and sign-ins', (t) => /^(signup|signin|invite_accepted|account_deleted)$/.test(t)],
  ['books', 'Writing', (t) => /^book_/.test(t)],
  ['admin', 'Admin actions', (t) => /^(admin_|invite_sent|invite_cancelled)/.test(t)],
  ['messages', 'Messages', (t) => t === 'message_received'],
];

function Activity({ events, compact, full }) {
  const [g, setG] = useState('all');
  if (!events?.length) return <p className="muted">Nothing yet. Sign-ins, new books and sharing will show here.</p>;
  const test = GROUPS.find((x) => x[0] === g)[2];
  const shown = full ? events.filter((e) => test(e.type)) : events;
  const line = (e) => `${EVENT_NAMES[e.type] || e.type}${e.detail ? ': ' + txt(e.detail) : ''}`;
  const body = (
    <div className="admin-log">
      {shown.map((e) => (
        <div key={e.id} className="log-row">
          <span className="muted small log-when" title={new Date(num(e.at)).toLocaleString()}>{timeAgo(num(e.at))}</span>
          <span><strong dir="auto">{txt(e.name, 'Someone')}</strong> {(EVENT_NAMES[e.type] || e.type).toLowerCase()}{e.detail ? <span className="muted" dir="auto">: {txt(e.detail)}</span> : ''}</span>
        </div>
      ))}
      {!shown.length && <p className="muted">Nothing of this kind yet.</p>}
    </div>
  );
  if (compact) return body;
  return (
    <section className="panel">
      <div className="row between wrap">
        <h2>Activity</h2>
        <div className="row gap-s wrap">
          <select value={g} onChange={(e) => setG(e.target.value)} aria-label="Show">
            {GROUPS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
          <button className="ghost small" onClick={() => downloadCsv('lethun-activity', ['When', 'Who', 'What'], shown.map((e) => [iso(num(e.at)), txt(e.name), line(e)]))}>Export</button>
        </div>
      </div>
      <p className="muted small">Book titles are never shown here. Writers&rsquo; books stay private.</p>
      {body}
    </section>
  );
}

const TOPIC_NAMES = { question: 'Question', problem: 'Problem', idea: 'Idea', account: 'Account', other: 'Other' };

function Messages({ d, act, busy }) {
  const [show, setShow] = useState('new');
  const list = d.messages.filter((m) => show === 'all' || m.status === show);
  const newCount = d.messages.filter((m) => m.status === 'new').length;
  return (
    <section className="panel">
      <div className="row between wrap">
        <h2>Messages</h2>
        <div className="seg">
          <button className={show === 'new' ? 'on' : ''} onClick={() => setShow('new')}>New ({newCount})</button>
          <button className={show === 'done' ? 'on' : ''} onClick={() => setShow('done')}>Done</button>
          <button className={show === 'all' ? 'on' : ''} onClick={() => setShow('all')}>All</button>
        </div>
      </div>
      <p className="muted small">From the contact form on lethun.ink and &ldquo;Help &amp; feedback&rdquo; inside the app.</p>
      <div className="admin-list">
        {list.map((m) => (
          <article key={m.id} className={'msg' + (m.status === 'done' ? ' dim' : '')}>
            <div className="row between wrap gap-s">
              <div className="row wrap gap-s">
                <strong dir="auto">{txt(m.name, 'Someone')}</strong>
                <span className="muted small">{txt(m.email)}</span>
                <span className="flag">{TOPIC_NAMES[m.topic] || 'Other'}</span>
                <span className="flag">{m.kind === 'feedback' ? 'From the app' : 'From the website'}</span>
              </div>
              <span className="muted small" title={new Date(num(m.at)).toLocaleString()}>{timeAgo(num(m.at))}</span>
            </div>
            <p className="msg-body" dir="auto">{txt(m.body)}</p>
            <div className="row wrap gap-s">
              <a className="btn ghost small" href={`mailto:${txt(m.email)}?subject=${encodeURIComponent('Re: your message to Lethun Ink')}&body=${encodeURIComponent(`\n\n> ${txt(m.body).split('\n').join('\n> ')}`)}`}>Reply by email</a>
              <button className="ghost small" disabled={!!busy} onClick={() => act('m' + m.id, 'message', { id: m.id, status: m.status === 'done' ? 'new' : 'done' })}>
                {m.status === 'done' ? 'Mark as new' : 'Mark as done'}
              </button>
              <button className="ghost small danger" disabled={!!busy} onClick={() => act('m' + m.id, 'message', { id: m.id, remove: true }, 'Delete this message?')}>Delete</button>
            </div>
          </article>
        ))}
        {!list.length && <p className="muted">{show === 'new' ? 'No new messages. You are all caught up.' : 'Nothing here.'}</p>}
      </div>
    </section>
  );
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
        <Toggle on={s.maintenance} disabled={!!busy} danger label={s.maintenance ? 'Closed for maintenance' : 'Open'} onChange={(v) => act('mn', 'settings', { maintenance: v }, v ? 'Close Lethun Ink for everyone except admins?' : null)} />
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
