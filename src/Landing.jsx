import { onLandingHost, APP_URL } from './App.jsx';
import './landing.css';

const FEATURES = [
  ['Plan', 'Outline chapters, track status and word goals, and keep characters and places on a story board.'],
  ['Write', 'A calm, distraction-free editor with focus mode, side-by-side chapters and notes beside your text.'],
  ['Picture books', 'Lay out page-by-page spreads with your illustrations, and see exactly how each page will print.'],
  ['Dhivehi & Arabic', 'Right-to-left writing that just works, with Thaana and Arabic fonts built in, mixed freely with English.'],
  ['Write together', 'Invite co-writers and editors by email. Comment, suggest changes and see who is working where.'],
  ['Publish', 'Export print-ready PDFs with covers and spines, EPUB ebooks and Word files when your book is done.'],
  ['Check your English', 'A free grammar and spelling checker for English and Arabic, right inside the editor.'],
  ['Never lose a word', 'Every change is saved, with a full version history you can go back to at any time.'],
];

const STEPS = [
  ['Start a book', 'Pick a chapter book or a picture book, its language and its page size.'],
  ['Write and shape it', 'Plan, write, comment and revise, on your own or with your team.'],
  ['Send it to print', 'Download the interior and cover files your printer needs, or an ebook.'],
];

export default function Landing() {
  const app = onLandingHost() ? APP_URL + '/#/' : '#/';
  return (
    <div className="lx">
      <header className="lx-nav">
        <a className="lx-brand" href="/">
          <span className="logo-mark" />
          <span>Lethun</span>
        </a>
        <nav>
          <a href="#features" onClick={(e) => { e.preventDefault(); document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }); }}>Features</a>
          <a href="#how" onClick={(e) => { e.preventDefault(); document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' }); }}>How it works</a>
          <a href={app}>Log in</a>
          <a className="lx-btn" href={app}>Start writing</a>
        </nav>
      </header>

      <main>
        <section className="lx-hero">
          <div className="lx-hero-text">
            <p className="lx-eyebrow">A book studio for writers</p>
            <h1>Write your book.<br />Then make it real.</h1>
            <p className="lx-lead">
              Plan, write, design and publish chapter books and picture books in English,{' '}
              <span lang="dv" dir="rtl">ދިވެހި</span> and <span lang="ar" dir="rtl">العربية</span>, on your own or with your team.
            </p>
            <div className="lx-ctas">
              <a className="lx-btn big" href={app}>Create your free account</a>
              <a className="lx-link" href="#features" onClick={(e) => { e.preventDefault(); document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }); }}>See what it does &rarr;</a>
            </div>
          </div>
          <div className="lx-hero-art" aria-hidden="true">
            <div className="lx-book back"><span>Chapter One</span></div>
            <div className="lx-page">
              <div className="lx-page-title">The Garden Adventure</div>
              <div className="lx-line w90" />
              <div className="lx-line w75" />
              <div className="lx-line w85" />
              <div className="lx-page-dv" dir="rtl">ބަގީޗާގައި ކުޑަ ދޫނި ލަވައެއް ކިޔައިފި.</div>
              <div className="lx-line w60" />
              <div className="lx-line w80" />
              <div className="lx-chip">✓ Saved</div>
            </div>
          </div>
        </section>

        <section className="lx-strip">
          <span>Right-to-left done right</span>
          <span>Print-ready PDFs</span>
          <span>EPUB ebooks</span>
          <span>Word files</span>
          <span>Works on phone and computer</span>
        </section>

        <section className="lx-section" id="features">
          <h2>Everything a book needs, in one place</h2>
          <div className="lx-grid">
            {FEATURES.map(([t, d]) => (
              <div className="lx-card" key={t}>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="lx-section lx-how" id="how">
          <h2>How it works</h2>
          <ol className="lx-steps">
            {STEPS.map(([t, d], i) => (
              <li key={t}>
                <span className="lx-num">{i + 1}</span>
                <h3>{t}</h3>
                <p>{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="lx-band">
          <div>
            <h2>Made in the Maldives, for writers everywhere</h2>
            <p>Lethun was built by a Maldivian children&rsquo;s author who wanted one place to write in Dhivehi and English and get books ready for print.</p>
          </div>
        </section>

        <section className="lx-final">
          <h2>Your next book starts here</h2>
          <a className="lx-btn big" href={app}>Start writing</a>
        </section>
      </main>

      <footer className="lx-foot">
        <span>&copy; {new Date().getFullYear()} Lethun</span>
        <a href={app}>Log in</a>
      </footer>
    </div>
  );
}
