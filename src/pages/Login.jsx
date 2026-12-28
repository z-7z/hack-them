import { useState } from 'react';
import { signInOwnerEmail, signInWithDiscord, signUpOwnerEmail } from '../data.js';
import { isSupabaseConfigured } from '../supabase.js';
import { BrandMark } from '../components/ui.jsx';
import { PENDING_TOKEN_KEY, VISITOR_TOKEN_KEY } from '../session-keys.js';

/* Owner login / sign-up (mandatory for dashboard pages). */

export function OwnerLogin({ authError = '' }) {
  const [mode, setMode] = useState('signin'); // signin | signup
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Surface a Discord OAuth callback error instead of silently
  // returning to the login page.
  const [error, setError] = useState(authError);
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const isSignup = mode === 'signup';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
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
      if (isSignup) {
        const redirectTo = `${window.location.origin}${window.location.pathname}#/dashboard`;
        const { data, error } = await signUpOwnerEmail(email.trim(), password, redirectTo);
        if (error) throw error;
        if (!data.session) {
          setInfo('Account created — check your email to confirm, then sign in.');
        }
      } else {
        const { error } = await signInOwnerEmail(email.trim(), password);
        if (error) throw error;
      }
    } catch (err) {
      setError(err?.message || 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const continueWithDiscord = async () => {
    setError('');
    setInfo('');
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
          <h1>{isSignup ? 'Create owner account' : 'Owner login'}</h1>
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
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" autoComplete={isSignup ? 'new-password' : 'current-password'} required />
            </label>
            {error && <p className="alert alert-error">{error}</p>}
            {info && <p className="muted">{info}</p>}
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <p className="muted small center">
            {isSignup ? 'Already have an account?' : 'New owner?'}{' '}
            <button
              type="button"
              className="text-link"
              onClick={() => { setMode(isSignup ? 'signin' : 'signup'); setError(''); setInfo(''); }}
            >
              {isSignup ? 'Sign in' : 'Create account'}
            </button>
          </p>
        </div>
      </div>
      <p className="verify-foot muted">Protected by Verify</p>
    </div>
  );
}
