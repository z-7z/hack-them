import { useEffect, useState } from 'react';
import {
  captureDiscordIdentity,
  completeBotVerification,
  fetchPublicIp,
  getBotVerifySession,
  getCurrentSessionUser,
  signInWithDiscord,
  signOutVisitorSession,
} from '../data.js';
import { isSupabaseConfigured } from '../supabase.js';
import { BrandMark } from '../components/ui.jsx';
import { PENDING_BOT_TOKEN_KEY, VISITOR_TOKEN_KEY } from '../session-keys.js';

/* Bot verification page (ZigZag .send -> Verify Now button).
   One-time personal link bound to a Discord ID + guild. Discord sign-in
   is mandatory and must match the link owner (enforced server-side in
   complete_bot_verification). The consent screen below is fixed: nothing
   is stored before Agree, and Disagree completes nothing. Only a salted
   hash of the IP is kept, to flag alt accounts in the same server. */

const RESULT_TEXT = {
  verified: 'You are verified. Your role is granted in the server within a few seconds — returning you to the server now.',
  duplicate: 'This connection was already used to verify another account in this server, so verification is paused for manual review. You have not been banned. Contact the server staff if this is a shared network or a mistake.',
  mismatch: 'This verification link belongs to a different Discord account. Sign in with the account that pressed Verify Now, then open the link again.',
  expired: 'This verification link has expired. Go back to the server and press Verify Now again for a new link.',
  used: 'This verification link was already used. If you are not verified yet, press Verify Now in the server for a new link.',
  not_found: 'This verification link does not exist. Press Verify Now in the server to get a personal link.',
  no_ip: 'We could not read your connection address, so the alt-account check cannot run. Disable any blocker for this page and try again.',
  no_consent: 'Verification was not completed because you did not agree. Nothing was stored.',
};

export function BotVerifyPage({ token, authError = '' }) {
  const [session, setSession] = useState(undefined); // undefined=loading, null=not found
  const [loadError, setLoadError] = useState('');
  const [identity, setIdentity] = useState(null);
  const [signedIn, setSignedIn] = useState(false);
  const [step, setStep] = useState('start'); // start | consent | done
  const [result, setResult] = useState(null);
  const [outcome, setOutcome] = useState(null);
  const [countdown, setCountdown] = useState(3);
  const [error, setError] = useState(authError);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    getBotVerifySession(token)
      .then((row) => { if (mounted) setSession(row); })
      .catch((e) => {
        if (!mounted) return;
        setSession(null);
        setLoadError(e?.message || 'Could not load this verification link.');
      });
    (async () => {
      try {
        const user = await getCurrentSessionUser();
        if (!mounted || !user) return;
        setSignedIn(true);
        const id = await captureDiscordIdentity();
        if (mounted && id) setIdentity(id);
      } catch { /* sign-in state surfaces on action */ }
    })();
    return () => { mounted = false; };
  }, [token]);

  const startDiscord = async () => {
    setError('');
    try {
      sessionStorage.setItem(VISITOR_TOKEN_KEY, token);
      sessionStorage.setItem(PENDING_BOT_TOKEN_KEY, token);
      const { error: err } = await signInWithDiscord(
        `${window.location.origin}${window.location.pathname}#/bot-verify/${token}`,
      );
      if (err) setError(err.message);
    } catch (e) {
      setError(e?.message || 'Discord login failed.');
    }
  };

  const agree = async () => {
    setBusy(true);
    setError('');
    try {
      const ip = await fetchPublicIp();
      const outcome = await completeBotVerification({ token, ip, consent: 'agreed' });
      setResult(outcome.status);
      setOutcome(outcome);
      setStep('done');
      try { await signOutVisitorSession(); } catch { /* result already stored */ }
      sessionStorage.removeItem(VISITOR_TOKEN_KEY);
      sessionStorage.removeItem(PENDING_BOT_TOKEN_KEY);
    } catch (e) {
      setError(e?.message || 'Verification failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const guildName = session?.guild_name || 'the server';
  const sessionState = session?.status;
  // Success only: return to the server (verify channel when known).
  // Duplicate/other results never auto-redirect as success.
  const returnGuildId = outcome?.guild_id || session?.guild_id || null;
  const returnChannelId = outcome?.channel_id || session?.channel_id || null;
  const returnUrl = result === 'verified' && returnGuildId
    ? `https://discord.com/channels/${returnGuildId}${returnChannelId ? `/${returnChannelId}` : ''}`
    : null;

  useEffect(() => {
    if (!returnUrl) return undefined;
    setCountdown(3);
    const tick = setInterval(() => setCountdown((n) => Math.max(0, n - 1)), 1000);
    const go = setTimeout(() => { window.location.href = returnUrl; }, 3000);
    return () => { clearInterval(tick); clearTimeout(go); };
  }, [returnUrl]);

  return (
    <div className="verify-wrap">
      <div className="verify-card">
        <a className="brand brand-center" href="#/">
          <BrandMark variant="dark" large />
          <span className="brand-name dark">Verify</span>
        </a>
        {session === undefined ? (
          <div className="verify-body center"><p className="muted">Loading…</p></div>
        ) : step === 'done' ? (
          <div className="verify-body center">
            <h1>{result === 'verified' ? 'You are verified' : 'Verification not completed'}</h1>
            <p className="muted">{RESULT_TEXT[result] || 'Something went wrong. Press Verify Now in the server for a new link.'}</p>
            {returnUrl && (
              <>
                <a className="btn btn-primary btn-block" href={returnUrl}>Return to server</a>
                <p className="muted">Redirecting in {countdown}s… your verified role appears within a few seconds.</p>
              </>
            )}
          </div>
        ) : !session || sessionState !== 'pending' ? (
          <div className="verify-body center">
            <h1>Link unavailable</h1>
            <p className="muted">
              {loadError || RESULT_TEXT[sessionState === 'verified' || sessionState === 'duplicate' ? 'used' : sessionState] || RESULT_TEXT.not_found}
            </p>
          </div>
        ) : step === 'consent' ? (
          <div className="verify-body">
            <h1>Alt-account check</h1>
            <p className="consent-text">
              To verify for <strong>“{guildName}”</strong>, your IP address will be
              checked against accounts already verified in this server and stored
              only as a one-way hash for alt-account comparison. Your raw IP and
              your email are not shown to the bot or the server staff.
            </p>
            <p className="muted">
              If you disagree, verification will not be completed and nothing will be stored.
            </p>
            {error && <p className="alert alert-error">{error}</p>}
            <div className="consent-actions">
              <button type="button" className="btn btn-primary btn-block btn-agree" disabled={busy} onClick={agree}>
                {busy ? 'Verifying…' : 'Agree'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-block btn-disagree"
                disabled={busy}
                onClick={() => { setResult('no_consent'); setStep('done'); }}
              >
                Disagree
              </button>
            </div>
          </div>
        ) : (
          <div className="verify-body">
            <h1>Verify for {guildName}</h1>
            <p className="muted">
              This link is personal and works once. Sign in with the Discord
              account that pressed Verify Now in the server.
            </p>
            {error && <p className="alert alert-error">{error}</p>}
            {identity ? (
              <>
                <p className="muted">Signed in as <strong>{identity.name || identity.discord_id}</strong>.</p>
                <button type="button" className="btn btn-primary btn-block" onClick={() => setStep('consent')}>
                  Continue
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-block btn-discord"
                disabled={!isSupabaseConfigured}
                onClick={startDiscord}
              >
                {signedIn ? 'Continue with Discord' : 'Sign in with Discord'}
              </button>
            )}
          </div>
        )}
      </div>
      <p className="verify-foot muted">Protected by Verify</p>
    </div>
  );
}
