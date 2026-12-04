import './landing.css';

export default function Login({ google, paused }) {
  const failed = /error=google/.test(window.location.hash);
  const closed = /error=closed/.test(window.location.hash);
  const isPaused = paused || /error=paused/.test(window.location.hash);
  return (
    <div className="auth">
      <div className="auth-box">
        <div className="lx-brand">
          <span className="logo-mark" />
          <span>Lethun Ink</span>
        </div>
        <h1>Sign in</h1>
        {failed && <p className="error">Google sign-in didn&rsquo;t finish. Try again.</p>}
        {closed && <p className="error">Lethun Ink is invite only right now. Ask someone to share a book with your email, then sign in.</p>}
        {isPaused && <p className="error">This account has been paused. Please contact Lethun Ink.</p>}
        {google ? (
          <a className="auth-google" href="/api/auth?google=start">Continue with Google</a>
        ) : (
          <p className="error">Sign-in is being set up. Try again in a few minutes.</p>
        )}
        <p className="auth-note">New here? The same button creates your account.</p>
        <p className="auth-legal"><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p>
      </div>
    </div>
  );
}
