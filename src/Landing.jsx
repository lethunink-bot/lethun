import { useState } from 'react';
import { onLandingHost, APP_URL } from './App.jsx';
import './landing.css';

const ICONS = {
  plan: <path d="M5 6h14M5 12h14M5 18h9" />,
  write: <path d="M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3" />,
  publish: <path d="M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4V4zM5 16a4 4 0 0 1 4-4h10" />,
  picture: <path d="M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9.5a1.5 1.5 0 1 0 0-.01" />,
  team: <path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19a6 6 0 0 1 12 0M16 11a3 3 0 1 0 0-6M17 13.5a6 6 0 0 1 4 5.5" />,
  check: <path d="M4 12l5 5L20 6" />,
  lock: <path d="M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3" />,
  history: <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4l3 2" />,
};

const FEATURES = [
  ['plan', 'Plan your story', 'Outline chapters, keep notes on characters and places on a story board, and set word goals.'],
  ['write', 'Write in three languages', 'English, Dhivehi and Arabic, right to left done properly, with Thaana and Arabic fonts built in.'],
  ['picture', 'Picture books', 'Lay out each page and double spread with your illustrations, and see it as it will print.'],
  ['team', 'Write together', 'Invite a co-writer or editor to a book by email. Comment, suggest changes and see who is working.'],
  ['check', 'Spelling and grammar', 'A free checker for English and Arabic, right inside the editor.'],
  ['history', 'Never lose a word', 'Every change is saved automatically, with a full version history to go back to.'],
  ['lock', 'Private by default', 'Your books are yours. Only you and the people you invite can open them.'],
  ['publish', 'Ready for print', 'Download print-ready PDFs with cover and spine, EPUB ebooks or Word files.'],
];

const STEPS = [
  ['Sign in with Google', 'No new password to remember. Your account is ready in seconds.'],
  ['Start a book', 'Choose a chapter book or a picture book, its language and its page size.'],
  ['Write, then publish', 'Plan, write and revise, then download the files your printer needs.'],
];

const FAQ = [
  ['Is Lethun Ink free?', 'Yes. Writing, sharing and downloading your books is free.'],
  ['Who can see my books?', 'Only you and the people you share a book with. Your books are confidential: not even Lethun Ink admins can open them.'],
  ['Which languages can I write in?', 'English, Dhivehi (Thaana) and Arabic, and you can mix them in one book. Dhivehi and Arabic run right to left automatically.'],
  ['Can I print my book?', 'Yes. Lethun Ink makes print-ready PDF files for the inside pages and the cover, sized for common book formats, which you can send to any printer. You can also download an EPUB ebook or a Word file.'],
  ['Do I need to install anything?', 'No. Lethun Ink works in the browser on your computer, tablet or phone.'],
  ['How do I write with someone else?', 'Open your book, tap Share and enter their email. When they sign in with that email, the book is waiting in their library.'],
];

function ContactForm() {
  const [f, setF] = useState({ name: '', email: '', topic: 'question', message: '', website: '' });
  const [state, setState] = useState('');
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const send = async (e) => {
    e.preventDefault();
    setState('sending');
    setErr('');
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Your message could not be sent. Please try again.');
      setState('sent');
    } catch (e2) {
      setErr(e2.message);
      setState('');
    }
  };
  if (state === 'sent') return <div className="lx-sent"><strong>Thank you, your message is on its way.</strong><p>We&rsquo;ll reply to {f.email} as soon as we can.</p></div>;
  return (
    <form className="lx-form" onSubmit={send}>
      <div className="lx-form-row">
        <label>Your name<input required maxLength={80} value={f.name} onChange={set('name')} autoComplete="name" /></label>
        <label>Email<input required type="email" value={f.email} onChange={set('email')} autoComplete="email" /></label>
      </div>
      <label>About
        <select value={f.topic} onChange={set('topic')}>
          <option value="question">A question</option>
          <option value="problem">A problem</option>
          <option value="idea">An idea or request</option>
          <option value="account">My account</option>
          <option value="other">Something else</option>
        </select>
      </label>
      <label>Message<textarea required rows={5} maxLength={4000} value={f.message} onChange={set('message')} dir="auto" /></label>
      <label className="lx-hp" aria-hidden="true">Leave this empty<input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} /></label>
      {err && <p className="lx-err" role="alert">{err}</p>}
      <button className="lx-btn" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send message'}</button>
    </form>
  );
}

export default function Landing() {
  const app = onLandingHost() ? APP_URL + '/#/' : '#/';
  const jump = (id) => (e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); };
  return (
    <div className="lx">
      <div className="lx-top">
      <header className="lx-nav">
        <a className="lx-brand" href="/">
          <span className="logo-mark" />
          <span>Lethun Ink</span>
        </a>
        <nav>
          <a className="lx-navlink" href="#features" onClick={jump('features')}>Features</a>
          <a className="lx-navlink" href="#faq" onClick={jump('faq')}>FAQ</a>
          <a className="lx-navlink" href="#contact" onClick={jump('contact')}>Contact</a>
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
        <section className="lx-section" id="features">
          <h2 className="lx-h2">Everything a book needs</h2>
          <p className="lx-sub">From the first idea to the file your printer asks for.</p>
          <div className="lx-points">
            {FEATURES.map(([k, t, d], i) => (
              <div key={t} className={'pt-' + ['plan', 'write', 'publish'][i % 3]}>
                <svg className="lx-ico" viewBox="0 0 24 24" aria-hidden="true">{ICONS[k]}</svg>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="lx-steps">
          <div className="lx-section">
            <h2 className="lx-h2">Start in a minute</h2>
            <ol>
              {STEPS.map(([t, d], i) => (
                <li key={t}><span className="lx-step-n">{i + 1}</span><h3>{t}</h3><p>{d}</p></li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lx-section lx-faq" id="faq">
          <h2 className="lx-h2">Questions</h2>
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>

        <section className="lx-made">
          <h2>Made in the Maldives</h2>
          <p>Lethun Ink was built by a Maldivian children&rsquo;s author who wanted one place to write in Dhivehi and English and get her books ready for print.</p>
          <a className="lx-btn gold" href={app}>Start your book</a>
        </section>

        <section className="lx-section lx-contact" id="contact">
          <div>
            <h2 className="lx-h2">Get in touch</h2>
            <p className="lx-sub">Questions, problems, ideas for new features, or interested in using Lethun Ink for your school or publishing house? Send us a message.</p>
          </div>
          <ContactForm />
        </section>
      </main>

      <footer className="lx-footer">
        <div className="lx-footer-in">
          <div>
            <a className="lx-brand" href="/"><span className="logo-mark" /><span>Lethun Ink</span></a>
            <p>A book studio for writers, made in the Maldives.</p>
          </div>
          <nav aria-label="Footer">
            <a href="#features" onClick={jump('features')}>Features</a>
            <a href="#faq" onClick={jump('faq')}>FAQ</a>
            <a href="#contact" onClick={jump('contact')}>Contact</a>
          </nav>
          <nav aria-label="Legal">
            <a href="/privacy">Privacy policy</a>
            <a href="/terms">Terms of use</a>
            <a href={app}>Log in</a>
          </nav>
        </div>
        <p className="lx-copy">&copy; {new Date().getFullYear()} Lethun Ink. All rights reserved.</p>
      </footer>
    </div>
  );
}
