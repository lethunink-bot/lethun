import { onLandingHost, APP_URL } from './App.jsx';
import './landing.css';

export default function Landing() {
  const app = onLandingHost() ? APP_URL + '/#/' : '#/';
  return (
    <div className="lx">
      <header className="lx-nav">
        <a className="lx-brand" href="/">
          <span className="logo-mark" />
          <span>Lethun</span>
        </a>
        <a className="lx-login" href={app}>Log in</a>
      </header>

      <main className="lx-main">
        <h1>Write your book.</h1>
        <p>
          Plan, write and publish books in English, <span lang="dv" dir="rtl">ދިވެހި</span> and{' '}
          <span lang="ar" dir="rtl">العربية</span>.
        </p>
        <a className="lx-btn" href={app}>Start writing</a>
      </main>

      <footer className="lx-foot">&copy; {new Date().getFullYear()} Lethun</footer>
    </div>
  );
}
