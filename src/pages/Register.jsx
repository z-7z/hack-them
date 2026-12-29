import { useState } from 'react';
import { signInWithDiscord, signUpOwnerEmail } from '../data.js';
import { isSupabaseConfigured } from '../supabase.js';
import { BrandMark } from '../components/ui.jsx';
import { PENDING_TOKEN_KEY, VISITOR_TOKEN_KEY } from '../session-keys.js';

/* Standalone owner registration page (#/register), separate from Login.
   Discord (PKCE) is the primary option; email + password uses Supabase
   Auth signUp. No dashboard data is shown here. */

function friendlySignUpError(err) {
  const message = String(err?.message || '');
  if (/already registered|already exists|user already/i.test(message)) {
    return 'An account with this email already exists. Sign in instead.';
  }
  if (/signups? (are )?disabled|email.*disabled|provider.*disabled/i.test(message)) {
    return 'Email registration is currently disabled. Continue with Discord instead.';
  }
  if (/password/i.test(message)) {
    return `Password rejected: ${message}`;
  }
  if (/rate limit|too many/i.test(message)) {
    return 'Too many attempts. Wait a minute and try again.';
  }
  return message || 'Registration failed. Please try again.';
}

export function OwnerRegister({ authError = '' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState(authError);
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Re-enter the same password twice.');
      return;
    }
    setBusy(true);
    try {
      const redirectTo = `${window.location.origin}${window.location.pathname}#/dashboard`;
      const { data, error: signUpError } = await signUpOwnerEmail(email.trim(), password, redirectTo);
      if (signUpError) throw signUpError;
      if (data?.session) {
        // Session issued immediately: straight to the dashboard.
        window.location.hash = '#/dashboard';
        return;
      }
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        // Supabase returns an empty identities list when the email is
        // already registered and confirmation is required.
        setError('An account with this email already exists. Sign in instead.');
        return;
      }
      setInfo(
        'Account created. Check your email and press the confirmation link, '
        + 'then sign in to open your dashboard.',
      );
    } catch (err) {
      setError(friendlySignUpError(err));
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
      const { error: discordError } = await signInWithDiscord(redirectTo);
      if (discordError) setError(discordError.message);
    } catch (err) {
      setError(err?.message || 'Discord registration failed.');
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
          <h1>Create your account</h1>
          <p className="muted">Register to create verification links and manage your users.</p>

          <button type="button" className="btn btn-secondary btn-block" disabled={!isSupabaseConfigured} onClick={continueWithDiscord}>
            Continue with Discord
          </button>
          <div className="divider"><span>or register with email</span></div>

          <form onSubmit={submit} className="form">
            <label className="field">
              <span className="field-label">Email</span>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
            </label>
            <label className="field">
              <span className="field-label">Password</span>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete="new-password" required />
            </label>
            <label className="field">
              <span className="field-label">Confirm password</span>
              <input className="input" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Repeat your password" autoComplete="new-password" required />
            </label>
            {error && <p className="alert alert-error">{error}</p>}
            {info && <p className="alert-success">{info}</p>}
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Please wait…' : 'Create account'}
            </button>
          </form>

          <p className="muted small center">
            Already have an account?{' '}
            <a className="text-link" href="#/login">Sign in</a>
          </p>
        </div>
      </div>
      <p className="verify-foot muted">Protected by Verify</p>
    </div>
  );
}
