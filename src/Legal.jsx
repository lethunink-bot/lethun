import { onLandingHost, APP_URL } from './App.jsx';
import './landing.css';

const UPDATED = '4 December 2026';
const CONTACT = 'avaathy@gmail.com';

function Shell({ title, children }) {
  const app = onLandingHost() ? APP_URL + '/#/' : '/#/';
  return (
    <div className="lx">
      <header className="lx-nav">
        <a className="lx-brand" href="/">
          <span className="logo-mark" />
          <span>Lethun Ink</span>
        </a>
        <a className="lx-login" href={app}>Log in</a>
      </header>
      <main className="legal">
        <h1>{title}</h1>
        <p className="legal-date">Last updated {UPDATED}</p>
        {children}
      </main>
    </div>
  );
}

export function Privacy() {
  return (
    <Shell title="Privacy policy">
      <p>Lethun Ink is a book writing studio made in the Maldives. This page explains what we keep about you and why.</p>
      <h2>What we keep</h2>
      <ul>
        <li>From your Google account when you sign in: your name, email address and profile picture.</li>
        <li>What you add yourself: your pen name, bio, profile photo, and the books, pictures and comments you create.</li>
        <li>Earlier versions of your books, so you can go back to them.</li>
        <li>Basic activity, such as when you signed in, started or shared a book. This helps us keep Lethun Ink running and safe.</li>
      </ul>
      <h2>How we use it</h2>
      <p>Only to run Lethun Ink: to sign you in, save your books, share them with the people you invite and keep the service working. We don&rsquo;t sell your information and we don&rsquo;t show ads.</p>
      <h2>Who can see your books</h2>
      <p>Your books are private and confidential. Only you and the people you choose to share a book with can open it. Lethun Ink admins can see account details (name, email, when you joined) and how many books an account has and how much space they use, but never the titles or contents of your books.</p>
      <h2>Other services we use</h2>
      <ul>
        <li>Google, to sign you in.</li>
        <li>Cloudflare, which hosts Lethun Ink and stores its data.</li>
        <li>LanguageTool, when you use the grammar checker: the text you check is sent to it.</li>
      </ul>
      <h2>Deleting your data</h2>
      <p>You can delete any of your books at any time. To delete your whole account, email us and we will remove it along with the books you own.</p>
      <h2>Contact</h2>
      <p>Questions about privacy: <a href={`mailto:${CONTACT}`}>{CONTACT}</a></p>
    </Shell>
  );
}

export function Terms() {
  return (
    <Shell title="Terms of use">
      <p>By using Lethun Ink you agree to these terms.</p>
      <h2>Your work is yours</h2>
      <p>You own everything you write and upload. You give Lethun Ink permission only to store it and show it to you and the people you share it with, so the service can work.</p>
      <h2>Using Lethun Ink fairly</h2>
      <ul>
        <li>Only upload pictures and text you have the right to use.</li>
        <li>Don&rsquo;t use Lethun Ink for anything illegal, hateful or harmful, or to harass others.</li>
        <li>Don&rsquo;t try to break, overload or get around the security of the service.</li>
      </ul>
      <p>We may pause or close accounts that break these rules.</p>
      <h2>Keep your own copies</h2>
      <p>We work hard to keep your books safe, but Lethun Ink is provided as it is, without guarantees. Please download copies of important work from time to time (PDF, EPUB or Word).</p>
      <h2>Changes</h2>
      <p>We may update Lethun Ink and these terms. If something important changes, we&rsquo;ll let you know in the app.</p>
      <h2>Contact</h2>
      <p><a href={`mailto:${CONTACT}`}>{CONTACT}</a></p>
    </Shell>
  );
}
