export default function Login({ google }) {
  const failed = /error=google/.test(window.location.hash);
  return (
    <div className="login">
      <div className="login-card">
        <div className="brand">
          <div className="logo-mark big" />
          <div>
            <h1>Lethun</h1>
            <p className="muted">Book studio · plan, write, edit, publish</p>
          </div>
        </div>
        <p>Sign in or create your account with Google.</p>
        {failed && <p className="error">Google sign-in did not work. Please try again.</p>}
        {google ? (
          <a className="btn google-btn wide" href="/api/auth?google=start">
            <span className="g-mark" aria-hidden="true">G</span> Continue with Google
          </a>
        ) : (
          <p className="error">Sign-in is being set up. Please try again a little later.</p>
        )}
        <p className="muted small">Invited to a book? Sign in with the Google account for the email it was shared to, and it will be waiting in your library.</p>
      </div>
    </div>
  );
}
