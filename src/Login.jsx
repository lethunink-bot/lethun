import { OpenBook } from './StoryArt.jsx';
import './landing.css';

export default function Login({ google }) {
  const failed = /error=google/.test(window.location.hash);
  return (
    <div className="auth">
      <aside className="auth-side">
        <a className="lx-brand" href="https://lethun.ink/">
          <span className="logo-mark" />
          <span>Lethun</span>
        </a>
        <OpenBook className="lx-hero-book" />
        <p>Plan, write and publish books in English, Dhivehi and Arabic, on your own or with your team.</p>
      </aside>
      <main className="auth-main">
        <div className="auth-box">
          <h1>Sign in to Lethun</h1>
          <p>New here? The same button creates your account.</p>
          {failed && <p className="error">Google sign-in didn&rsquo;t finish. Try again, and pick the account you want to use.</p>}
          {google ? (
            <a className="auth-google" href="/api/auth?google=start">
              <span className="g-mark" aria-hidden="true">G</span> Continue with Google
            </a>
          ) : (
            <p className="error">Sign-in is being set up. Try again in a few minutes.</p>
          )}
          <p className="auth-note">Invited to a book? Sign in with the Google account for the email the invite went to, and the book will be in your library.</p>
        </div>
      </main>
    </div>
  );
}
