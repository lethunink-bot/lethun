import { onLandingHost, APP_URL } from './App.jsx';
import { OpenBook, Island } from './StoryArt.jsx';
import './landing.css';

const MORE = [
  ['Write together', 'Invite co-writers and editors by email. Comment and suggest changes in the same book.'],
  ['Check your English', 'Free grammar and spelling checks for English and Arabic, right in the editor.'],
  ['Every version kept', 'Each change is saved, so you can always go back to an earlier draft.'],
  ['On phone and computer', 'Start a chapter on your laptop and read it back on your phone.'],
];

export default function Landing() {
  const app = onLandingHost() ? APP_URL + '/#/' : '#/';
  const jump = (id) => (e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); };
  return (
    <div className="lx">
      <header className="lx-hero">
        <nav className="lx-nav">
          <a className="lx-brand" href="/">
            <span className="logo-mark" />
            <span>Lethun</span>
          </a>
          <div className="lx-nav-links">
            <a href="#tour" onClick={jump('tour')}>How it works</a>
            <a href={app}>Log in</a>
            <a className="lx-btn" href={app}>Start a book</a>
          </div>
        </nav>

        <div className="lx-hero-body">
          <div className="lx-hero-text">
            <h1>Write your book, page by page, all the way to print.</h1>
            <p>
              Lethun is a home for chapter books and picture books in English,{' '}
              <span lang="dv" dir="rtl">ދިވެހި</span> and <span lang="ar" dir="rtl">العربية</span>.
              Plan the story, write it, lay out the pages and download files ready for the printer.
            </p>
            <a className="lx-btn big" href={app}>Start your first book</a>
            <small>Free. Sign in with your Google account.</small>
          </div>
          <OpenBook className="lx-hero-book" />
        </div>
        <svg className="lx-wave" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 30 Q180 0 360 30 T720 30 T1080 30 T1440 30 V60 H0 Z" fill="#fff" />
        </svg>
      </header>

      <main>
        <section className="lx-tour" id="tour">
          <h2>How a book comes together</h2>
          <ol>
            <li className="lx-page tilt-l">
              <div className="lx-shot s-plan" aria-hidden="true">
                <span className="note y">The garden</span>
                <span className="note p">The bird&rsquo;s song</span>
                <span className="note g">Rain comes</span>
                <span className="note y">Home time</span>
              </div>
              <h3>Plan the story</h3>
              <p>Lay out chapters on a story board, keep notes on characters and places, and set a word goal.</p>
            </li>
            <li className="lx-page">
              <div className="lx-shot s-write" aria-hidden="true">
                <div className="bar"><i /><i /><i /></div>
                <div className="dv" lang="dv" dir="rtl">ބަގީޗާގައި ކުޑަ ދޫނި ލަވައެއް ކިޔައިފި.<span className="caret" /></div>
                <div className="en">In the garden, a little bird sang a song.</div>
              </div>
              <h3>Write in any of three languages</h3>
              <p>Dhivehi and Arabic run right to left, English left to right, and you can mix them on one page.</p>
            </li>
            <li className="lx-page tilt-r">
              <div className="lx-shot s-print" aria-hidden="true">
                <div className="cover">
                  <svg viewBox="0 0 100 70"><rect width="100" height="70" fill="#CDEBF3" /><circle cx="78" cy="18" r="9" fill="#FCBF54" /><path d="M0 52 Q30 36 60 50 T100 46 V70 H0 Z" fill="#5DAE83" /></svg>
                  <b>The Garden Adventure</b>
                </div>
                <div className="files"><span>PDF</span><span>EPUB</span><span>Word</span></div>
              </div>
              <h3>Send it to print</h3>
              <p>Download the inside pages and a cover with its spine, or an ebook, when your book is ready.</p>
            </li>
          </ol>
        </section>

        <section className="lx-more">
          <h2>Also in Lethun</h2>
          <ul>
            {MORE.map(([t, d]) => (
              <li key={t}><h3>{t}</h3><p>{d}</p></li>
            ))}
          </ul>
        </section>

        <section className="lx-made">
          <Island className="lx-island" />
          <div>
            <h2>Made in the Maldives</h2>
            <p>Lethun was made by a Maldivian children&rsquo;s author who wanted one place to write in Dhivehi and English and get her books ready for the printer.</p>
            <a className="lx-btn big" href={app}>Start your first book</a>
          </div>
        </section>
      </main>

      <footer className="lx-foot">
        <span>&copy; {new Date().getFullYear()} Lethun</span>
        <a href={app}>Log in</a>
      </footer>
    </div>
  );
}
