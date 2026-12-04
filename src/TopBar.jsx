import { useState } from 'react';
import { useApp } from './App.jsx';
import Feedback from './Feedback.jsx';
import { fileUrl } from './api.js';

export function Avatar({ user, className = 'avatar' }) {
  const src = user.photo ? fileUrl(user.photo) : user.photoUrl || '';
  return src ? <img className={className + ' av-img'} src={src} alt="" /> : <span className={className}>{String(user.name || '?').slice(0, 1).toUpperCase()}</span>;
}

export default function TopBar({ children, left }) {
  const { user, logout, dark, setDark } = useApp();
  const [help, setHelp] = useState(false);
  return (
    <header className="topbar">
      <a href="#/" className="brand-link" title="Library">
        <span className="logo-mark" />
        <span className="brand-name">Lethun Ink</span>
      </a>
      {left}
      <div className="grow">{children}</div>
      {user.admin && <a href="#/admin" className="btn ghost small admin-link">Admin</a>}
      <button className="icon-btn" title={dark ? 'Light mode' : 'Dark mode'} onClick={() => setDark(!dark)}>
        {dark ? '☀' : '☾'}
      </button>
      <details className="user-menu">
        <summary className="avatar-sum" title={user.name}><Avatar user={user} /></summary>
        <div className="menu">
          <div className="muted small">Signed in as</div>
          <strong>{user.name}</strong>
          <span className="muted small">{user.email}</span>
          <a className="btn ghost wide" href="#/profile" onClick={(e) => e.currentTarget.closest('details').open = false}>My profile</a>
          {user.admin && <a className="btn ghost wide" href="#/admin" onClick={(e) => e.currentTarget.closest('details').open = false}>Admin</a>}
          <button className="ghost wide" onClick={(e) => { e.currentTarget.closest('details').open = false; setHelp(true); }}>Help &amp; feedback</button>
          <button className="ghost wide" onClick={logout}>Log out</button>
        </div>
      </details>
      {help && <Feedback onClose={() => setHelp(false)} />}
    </header>
  );
}
