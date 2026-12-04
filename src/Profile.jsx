import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { useApp } from './App.jsx';
import TopBar, { Avatar } from './TopBar.jsx';

export default function Profile() {
  const { user, setUser, toast, refreshFonts } = useApp();
  const [f, setF] = useState({ name: user.name, penName: user.penName || '', bio: user.bio || '' });
  const [busy, setBusy] = useState('');
  const [canClaim, setCanClaim] = useState(false);
  const [teamPw, setTeamPw] = useState('');
  const [delText, setDelText] = useState('');
  const removeAccount = (e) => {
    e.preventDefault();
    if (!confirm('Delete your account and all your books for good?')) return;
    run('delete', async () => {
      await api.deleteMyAccount(delText);
      window.location.href = '/';
    });
  };
  const photoRef = useRef(null);

  useEffect(() => {
    api.profile().then((r) => { setUser(r.user); setCanClaim(r.canClaim); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const run = async (what, fn) => {
    setBusy(what);
    try {
      await fn();
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy('');
    }
  };

  const save = (e) => {
    e.preventDefault();
    run('save', async () => {
      const r = await api.updateProfile(f);
      setUser(r.user);
      toast('Profile saved.');
    });
  };

  const setPhoto = (file) =>
    file && run('photo', async () => {
      if (!/^image\//.test(file.type)) throw new Error('Please choose a picture.');
      const path = await api.upload('avatars', file);
      const r = await api.updateProfile({ photo: path });
      setUser(r.user);
    });

  const claim = (e) => {
    e.preventDefault();
    run('claim', async () => {
      const r = await api.claimTeamBooks(teamPw);
      setUser(r.user);
      setCanClaim(false);
      setTeamPw('');
      refreshFonts();
      toast(`${r.count} team book${r.count === 1 ? '' : 's'} moved into your library.`);
    });
  };

  return (
    <div className="page">
      <TopBar />
      <main className="profile-page">
        <div className="profile-head">
          <button type="button" className="profile-photo" onClick={() => photoRef.current?.click()} title="Change photo" disabled={busy === 'photo'}>
            <Avatar user={user} className="avatar huge" />
            <span className="small">{busy === 'photo' ? 'Uploading…' : 'Change photo'}</span>
          </button>
          <input ref={photoRef} type="file" accept="image/*" hidden onChange={(e) => { setPhoto(e.target.files[0]); e.target.value = ''; }} />
          <div>
            <h1 dir="auto">{user.name}</h1>
            {user.penName && <p className="muted" dir="auto">Writes as {user.penName}</p>}
            <p className="muted small">{user.email}{user.google ? ' · Google sign-in' : ''}</p>
            {user.photo && <button className="ghost small" onClick={() => run('photo', async () => setUser((await api.updateProfile({ photo: null })).user))}>Remove photo</button>}
          </div>
        </div>

        <section className="panel">
          <h2>About you</h2>
          <form className="form" onSubmit={save}>
            <label htmlFor="pf-name">Name</label>
            <input id="pf-name" dir="auto" value={f.name} onChange={set('name')} required />
            <label htmlFor="pf-pen">Pen name</label>
            <input id="pf-pen" dir="auto" value={f.penName} onChange={set('penName')} placeholder="The name on your book covers" />
            <label htmlFor="pf-bio">About me</label>
            <textarea id="pf-bio" dir="auto" rows={4} value={f.bio} onChange={set('bio')} placeholder="A short author bio" />
            <div className="row gap"><button className="primary" disabled={busy === 'save'}>{busy === 'save' ? 'Saving…' : 'Save profile'}</button></div>
          </form>
        </section>

        {canClaim && (
          <section className="panel">
            <h2>Bring in the old team books</h2>
            <p className="muted small">The books from the old shared team studio can be moved into one account, once. Enter the old team password to move them into yours. You can then share each one with your team by email.</p>
            <form className="form" onSubmit={claim}>
              <input type="password" value={teamPw} onChange={(e) => setTeamPw(e.target.value)} placeholder="Old team password" autoComplete="off" required />
              <div className="row gap"><button className="primary" disabled={busy === 'claim'}>{busy === 'claim' ? 'Moving…' : 'Move them into my library'}</button></div>
            </form>
          </section>
        )}
        <section className="panel">
          <h2>Your data</h2>
          <p className="muted small">Download a copy of every book you own, with your profile, as one file you can keep safe. To get a single book as a PDF, EPUB or Word file, open the book and use Export.</p>
          <div className="row gap"><a className="btn ghost" href="/api/profile?export=1" download>Download my books</a></div>
        </section>

        {!user.isOwner && (
          <section className="panel danger-zone">
            <h2>Delete my account</h2>
            <p className="muted small">This permanently deletes your account and every book you own, with all versions and pictures. Books other people shared with you stay with them. This can&rsquo;t be undone, so download your books first.</p>
            <form className="form" onSubmit={removeAccount}>
              <label htmlFor="pf-del">Type your email ({user.email}) to confirm</label>
              <input id="pf-del" value={delText} onChange={(e) => setDelText(e.target.value)} autoComplete="off" />
              <div className="row gap"><button className="ghost danger" disabled={busy === 'delete' || delText.trim().toLowerCase() !== user.email}>{busy === 'delete' ? 'Deleting…' : 'Delete my account for good'}</button></div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
