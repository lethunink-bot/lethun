import './landing.css';

export default function Login({ google }) {
  const failed = /error=google/.test(window.location.hash);
  return (
    <div className="auth">
      <div className="auth-box">
        <div className="lx-brand">
          <span className="logo-mark" />
          <span>Lethun</span>
        </div>
        <h1>Sign in</h1>
        {failed && <p className="error">Google sign-in didn&rsquo;t finish. Try again.</p>}
        {google ? (
          <a className="auth-google" href="/api/auth?google=start">Continue with Google</a>
        ) : (
          <p className="error">Sign-in is being set up. Try again in a few minutes.</p>
        )}
        <p className="auth-note">New here? The same button creates your account.</p>
      </div>
    </div>
  );
}
