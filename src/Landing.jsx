import { onLandingHost, APP_URL } from './App.jsx';
import './landing.css';

const ICONS = {
  plan: <path d="M5 6h14M5 12h14M5 18h9" />,
  write: <path d="M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3" />,
  publish: <path d="M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4V4zM5 16a4 4 0 0 1 4-4h10" />,
};

const POINTS = [
  ['plan', 'Plan', 'Chapters, characters and word goals in one place.'],
  ['write', 'Write', 'English, Dhivehi and Arabic, even on the same page.'],
  ['publish', 'Publish', 'Print-ready PDF with cover, EPUB ebook or Word file.'],
];

export default function Landing() {
  const app = onLandingHost() ? APP_URL + '/#/' : '#/';
  return (
    <div className="lx">
      <div className="lx-top">
      <header className="lx-nav">
        <a className="lx-brand" href="/">
          <span className="logo-mark" />
          <span>Lethun</span>
        </a>
        <nav>
          <a className="lx-login" href={app}>Log in</a>
          <a className="lx-btn small" href={app}>Start writing</a>
        </nav>
      </header>

      <section className="lx-hero">
          <div className="lx-hero-text">
            <h1>Write your book.<br /><span>Then hold it in your hands.</span></h1>
            <p>
              A simple place to plan, write and publish books in English,{' '}
              <span lang="dv" dir="rtl">ދިވެހި</span> and <span lang="ar" dir="rtl">العربية</span>,
              on your own or with your team.
            </p>
            <a className="lx-btn" href={app}>Start writing, it&rsquo;s free</a>
          </div>

          <div className="lx-art" aria-hidden="true">
          <div className="lx-cover">
            <svg viewBox="0 0 100 70"><rect width="100" height="70" fill="#CDEBF3" /><circle cx="78" cy="18" r="9" fill="#FCBF54" /><path d="M0 52 Q30 36 60 50 T100 46 V70 H0 Z" fill="#5DAE83" /></svg>
            <b>The Garden Adventure</b>
          </div>
          <div className="lx-mock">
            <div className="lx-mock-top">
              <span>The Garden Adventure</span>
              <span className="lx-mock-saved">Saved</span>
            </div>
            <div className="lx-mock-page">
              <small>Chapter 1</small>
              <p className="dv" lang="dv" dir="rtl">ބަގީޗާގައި ކުޑަ ދޫނި ލަވައެއް ކިޔައިފި.</p>
              <p className="en">In the garden, a little bird sang a song.</p>
              <span className="lx-mock-line" />
              <span className="lx-mock-line short" />
            </div>
            <div className="lx-langs"><span>English</span><span className="on" lang="dv">ދިވެހި</span><span lang="ar">العربية</span></div>
          </div>
          <div className="lx-bubble"><b>Editor</b> Love this line!</div>
          </div>
      </section>
      </div>

      <main>
        <section className="lx-points">
          {POINTS.map(([k, t, d]) => (
            <div key={k} className={'pt-' + k}>
              <svg className="lx-ico" viewBox="0 0 24 24" aria-hidden="true">{ICONS[k]}</svg>
              <h2>{t}</h2>
              <p>{d}</p>
            </div>
          ))}
        </section>

        <section className="lx-made">
          <h2>Made in the Maldives</h2>
          <p>Lethun was built by a Maldivian children&rsquo;s author who wanted one place to write in Dhivehi and English and get her books ready for print.</p>
          <a className="lx-btn gold" href={app}>Start your book</a>
        </section>
      </main>

      <footer className="lx-foot">
        <span>&copy; {new Date().getFullYear()} Lethun</span>
        <span className="lx-foot-links"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href={app}>Log in</a></span>
      </footer>
    </div>
  );
}
