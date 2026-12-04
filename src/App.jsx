import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, fileUrl } from './api.js';
import Login from './Login.jsx';
import Library from './Library.jsx';
import BookShell from './BookShell.jsx';
import PrintView from './PrintView.jsx';
import Profile from './Profile.jsx';
import Landing from './Landing.jsx';
import Admin from './Admin.jsx';
import { Privacy, Terms } from './Legal.jsx';
import './admin.css';

/* lethun.ink shows the public landing page; the studio itself lives on app.lethun.ink */
const LANDING_HOSTS = ['lethun.ink', 'www.lethun.ink'];
export const onLandingHost = () => LANDING_HOSTS.includes(window.location.hostname);
export const APP_URL = 'https://app.lethun.ink';

export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

function parseHash() {
  const h = window.location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  return { parts, query: new URLSearchParams(query) };
}

export function go(path) {
  window.location.hash = path.startsWith('#') ? path : '#/' + path.replace(/^\//, '');
}

const loadedFonts = new Set();
async function loadTeamFonts(fonts) {
  for (const f of fonts) {
    if (loadedFonts.has(f.path)) continue;
    try {
      const face = new FontFace(f.family, `url(${fileUrl(f.path)})`);
      await face.load();
      document.fonts.add(face);
      loadedFonts.add(f.path);
    } catch {}
  }
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const [google, setGoogle] = useState(false);
  const [site, setSite] = useState({});
  const [paused, setPaused] = useState(false);
  const [hideNote, setHideNote] = useState('');
  const [route, setRoute] = useState(parseHash());
  const [toast, setToast] = useState(null);
  const [teamFonts, setTeamFonts] = useState([]);
  const [dark, setDark] = useState(() => localStorage.getItem('qalam:dark') === '1');

  useEffect(() => {
    const on = () => setRoute(parseHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    if (onLandingHost()) return;
    api.me().then((r) => { setUser(r.user); setGoogle(!!r.google); setSite(r.site || {}); setPaused(!!r.paused); }).catch(() => setUser(null));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('qalam:dark', dark ? '1' : '0');
  }, [dark]);

  const refreshFonts = useCallback(async () => {
    try {
      const r = await api.fonts();
      setTeamFonts(r.fonts);
      await loadTeamFonts(r.fonts);
    } catch {}
  }, []);

  useEffect(() => {
    if (user) refreshFonts();
  }, [user, refreshFonts]);

  const showToast = useCallback((msg) => {
    setToast({ msg, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const path = window.location.pathname.replace(/\/$/, '');
  if (path === '/privacy') return <Privacy />;
  if (path === '/terms') return <Terms />;
  if (onLandingHost() || route.parts[0] === 'welcome') return <Landing />;
  if (user === undefined) return <div className="splash"><div className="logo-mark big" /></div>;
  if (!user) return <Login google={google} paused={paused} />;
  if (site.maintenance && !user.admin) {
    return (
      <div className="closed-page">
        <div>
          <div className="logo-mark big" />
          <h1>Back soon</h1>
          <p className="muted">Lethun Ink is closed for a short update. Your books are safe. Please try again a little later.</p>
        </div>
      </div>
    );
  }

  const { parts, query } = route;
  const ctx = {
    user, setUser, teamFonts, refreshFonts, toast: showToast, dark, setDark,
    logout: async () => {
      await api.logout().catch(() => {});
      setUser(null);
    },
  };

  let page;
  if (parts[0] === 'print' && parts[1]) page = <PrintView id={parts[1]} query={query} />;
  else if (parts[0] === 'profile') page = <Profile />;
  else if (parts[0] === 'admin') page = <Admin tab={parts[1] || 'overview'} />;
  else if (parts[0] === 'book' && parts[1]) page = <BookShell id={parts[1]} view={parts[2] || ''} sub={parts[3] || ''} />;
  else page = <Library />;

  return (
    <AppCtx.Provider value={ctx}>
      {site.announcement && hideNote !== site.announcement && parts[0] !== 'print' && (
        <div className="site-banner" role="status" dir="auto">
          {site.announcement}
          <button aria-label="Hide this message" onClick={() => setHideNote(site.announcement)}>✕</button>
        </div>
      )}
      {site.maintenance && user.admin && <div className="site-banner">Maintenance is on: only admins can use Lethun Ink right now.</div>}
      {page}
      {toast && (
        <div className="toast" role="status" key={toast.id} onClick={() => setToast(null)}>
          {toast.msg}
        </div>
      )}
    </AppCtx.Provider>
  );
}
