import { useState } from 'react';
import { signInOwnerEmail, signInWithDiscord } from '../data.js';
import { isSupabaseConfigured } from '../supabase.js';
import { BrandMark } from '../components/ui.jsx';
import { PENDING_TOKEN_KEY, VISITOR_TOKEN_KEY } from '../session-keys.js';

/* Owner login (mandatory for dashboard pages). New owners register on
   the standalone #/register page. */

export function OwnerLogin({ authError = '' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Surface a Discord OAuth callback error instead of silently
  // returning to the login page.
  const [error, setError] = useState(authError);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await signInOwnerEmail(email.trim(), password);
      if (error) throw error;
      window.location.hash = '#/dashboard';
    } catch (err) {
      setError(err?.message || 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const continueWithDiscord = async () => {
    setError('');
    sessionStorage.removeItem(VISITOR_TOKEN_KEY);
    sessionStorage.removeItem(PENDING_TOKEN_KEY);
    try {
      const redirectTo = `${window.location.origin}${window.location.pathname}#/dashboard`;
      const { error } = await signInWithDiscord(redirectTo);
      if (error) setError(error.message);
    } catch (err) {
      setError(err?.message || 'Discord login failed.');
    }
  };

  return (
    <div className="verify-wrap">
      <div className="verify-card">
        <a className="brand brand-center" href="#/">
          <BrandMark variant="dark" large />
          <span className="brand-name dark">Verify</span>
        </a>
        <div className="verify-body">
          <h1>Owner login</h1>
          <p className="muted">Sign in to manage your verification links and users.</p>

          <button type="button" className="btn btn-secondary btn-block" disabled={!isSupabaseConfigured} onClick={continueWithDiscord}>
            Continue with Discord
          </button>
          <div className="divider"><span>or with email</span></div>

          <form onSubmit={submit} className="form">
            <label className="field">
              <span className="field-label">Email</span>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
            </label>
            <label className="field">
              <span className="field-label">Password</span>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" autoComplete="current-password" required />
            </label>
            {error && <p className="alert alert-error">{error}</p>}
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Please wait…' : 'Sign in'}
            </button>
          </form>

          <p className="muted small center">
            No account?{' '}
            <a className="text-link" href="#/register">Create one</a>
          </p>
        </div>
      </div>
      <p className="verify-foot muted">Protected by Verify</p>
    </div>
  );
}
