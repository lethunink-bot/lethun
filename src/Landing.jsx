import { onLandingHost, APP_URL } from './App.jsx';
import './landing.css';

// "Book" in the three languages Lethun writes in, each set in its own direction.
export function BookWords({ small = false }) {
  return (
    <div className={'lx-words' + (small ? ' small' : '')} aria-hidden="true">
      <span className="lx-word en" lang="en" dir="ltr">Book</span>
      <span className="lx-word dv" lang="dv" dir="rtl">ފޮތް</span>
      <span className="lx-word ar" lang="ar" dir="rtl">كتاب</span>
    </div>
  );
}

const CONTENTS = [
  ['Plan', 'Outline chapters, set word goals and keep characters and places on a story board.'],
  ['Write', 'A quiet editor with focus mode, notes beside your text and chapters side by side.'],
  ['Picture books', 'Lay out spreads with your illustrations and see each page as it will print.'],
  ['Dhivehi and Arabic', 'Right-to-left text that behaves, with Thaana and Arabic fonts built in and English mixed in freely.'],
  ['Write together', 'Invite co-writers and editors by email, then comment and suggest changes in the same book.'],
  ['Check your English', 'Free grammar and spelling checks for English and Arabic, inside the editor.'],
  ['Every version kept', 'Each change is saved, and you can go back to any earlier version.'],
  ['Publish', 'Download print-ready PDFs with cover and spine, EPUB ebooks and Word files.'],
];

const STEPS = [
  ['Start a book', 'Choose a chapter book or a picture book, its language and its page size.'],
  ['Write and shape it', 'Plan, write and revise, on your own or with the people you invite.'],
  ['Send it to print', 'Download the interior and cover files your printer asks for, or an ebook.'],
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
            <a href="#contents" onClick={jump('contents')}>What&rsquo;s inside</a>
            <a href={app}>Log in</a>
            <a className="lx-btn gold" href={app}>Start a book</a>
          </div>
        </nav>

        <BookWords />

        <div className="lx-hero-foot">
          <h1>One studio for writing books in English, <span lang="dv" dir="rtl">ދިވެހި</span> and <span lang="ar" dir="rtl">العربية</span>.</h1>
          <div className="lx-hero-cta">
            <a className="lx-btn gold big" href={app}>Start your first book</a>
            <p>Free. Sign in with Google.</p>
          </div>
        </div>
      </header>

      <main>
        <section className="lx-contents" id="contents">
          <h2>Contents</h2>
          <ol>
            {CONTENTS.map(([t, d]) => (
              <li key={t}>
                <h3><span>{t}</span></h3>
                <p>{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="lx-steps-wrap">
          <h2>From first line to printed copy</h2>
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

        <section className="lx-made">
          <p className="lx-made-dv" lang="dv" dir="rtl">ބަގީޗާގައި ކުޑަ ދޫނި ލަވައެއް ކިޔައިފި.</p>
          <div>
            <h2>Made in the Maldives</h2>
            <p>Lethun was built by a Maldivian children&rsquo;s author who wanted one place to write in Dhivehi and English and get her books ready for the printer.</p>
            <a className="lx-btn" href={app}>Start writing</a>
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
