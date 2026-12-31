import { useEffect, useRef, useState } from 'react';
import {
  buildCustomAuthUrl,
  captureDiscordIdentity,
  claimCustomDiscord,
  fetchPublicIp,
  getCurrentSessionUser,
  getLinkByToken,
  linkStatus,
  recordLinkVisit,
  registerVerification,
  signInWithDiscord,
  signOutVisitorSession,
} from '../data.js';
import {
  EMAIL_ACCESS_TEXT,
  EMAIL_ACCESS_TITLE,
  isLightColor,
  normalizeStyle,
  styleCssVars,
} from '../link-style.js';
import { isSupabaseConfigured } from '../supabase.js';
import { detectVpn, evaluateInvisibleCaptcha, startBehaviorTracker } from '../captcha.js';
import { BrandMark } from '../components/ui.jsx';
import { CustomHtmlFrame } from '../components/StyleEditor.jsx';
import { PENDING_TOKEN_KEY, VISITOR_TOKEN_KEY } from '../session-keys.js';

/* Public verification page. The custom HTML design fills the whole
   viewport behind the main sign-in / consent card (center, designed
   via validated style fields); custom code cannot hide or
   click-capture it. */

export function VerifyPage({ token, authError = '' }) {
  const [link, setLink] = useState(null);
  const [linkLoaded, setLinkLoaded] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [reload, setReload] = useState(0);
  const [discordId, setDiscordId] = useState(null);
  const [discordProfile, setDiscordProfile] = useState(null);
  // 'visitor' = this session came from Discord OAuth started on this link;
  // 'existing' = a session already existed before opening the link (likely
  // the owner) and must not be silently replaced.
  const [sessionKind, setSessionKind] = useState(null);
  const [sessionEmail, setSessionEmail] = useState('');
  const [step, setStep] = useState('form'); // form | consent | done
  const [pendingCompletion, setPendingCompletion] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  // Surface a Discord OAuth callback error instead of silently
  // returning to the form.
  const [error, setError] = useState(authError);
  const [busy, setBusy] = useState(false);
  // Invisible captcha guard: null | 'vpn' | 'bot'. Nothing is shown
  // while checks pass; this only renders when a check blocks.
  const [blocked, setBlocked] = useState(null);
  const trackerRef = useRef(null);
  const vpnRef = useRef(null);
  const pendingRef = useRef(null);

  // Invisible captcha: silently track behavior and check the IP for
  // VPN/proxy exits. Samples survive the Discord OAuth redirect via
  // sessionStorage (see captcha.js).
  useEffect(() => {
    const tracker = startBehaviorTracker();
    trackerRef.current = tracker;
    let alive = true;
    detectVpn()
      .then((result) => {
        vpnRef.current = result;
        if (alive && result.blocked) setBlocked('vpn');
      })
      .catch(() => { /* fail-open: detection errors never block */ });
    return () => {
      alive = false;
      tracker.stop();
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    setLinkLoaded(false);
    setLinkError('');
    getLinkByToken(token)
      .then((row) => {
        if (!mounted) return;
        setLink(row);
        setLinkLoaded(true);
      })
      .catch((e) => {
        if (!mounted) return;
        setLink(null);
        setLinkError(e?.message || 'Could not load this verification link.');
        setLinkLoaded(true);
      });
    return () => { mounted = false; };
  }, [token, reload]);

  // Record the entry IP for the owner's Link visits list (best-effort;
  // the server-side path capture in middleware covers shared links).
  useEffect(() => {
    recordLinkVisit(token);
  }, [token]);

  // Work out whose session this is, and prefill from Discord after OAuth.
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const user = await getCurrentSessionUser();
        if (!mounted) return;
        if (!user) { setSessionKind(null); return; }
        const visitorToken = sessionStorage.getItem(VISITOR_TOKEN_KEY);
        if (visitorToken === token) {
          setSessionKind('visitor');
          const identity = await captureDiscordIdentity();
          if (!mounted || !identity) return;
          setDiscordId(identity.discord_id);
          setDiscordProfile(identity);
          if (identity.name) setName((c) => c || identity.name);
          if (identity.email) setEmail((c) => c || identity.email);
        } else {
          setSessionKind('existing');
          setSessionEmail(user.email || '');
        }
      } catch (e) {
        if (mounted) setError(e?.message || 'Could not check your session.');
      }
    })();
    return () => { mounted = false; };
  }, [token]);

  // Custom Auth return: the discord-exchange edge function redirects back
  // with ?auth_code=... (query string, before the hash route). Claim the
  // one-time code for the Discord profile and complete registration with
  // it. Errors land back on the form with a message.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authCode = params.get('auth_code');
    const authError = params.get('auth_error');
    if (!authCode && !authError) return;
    const cleanUrl = () => {
      params.delete('auth_code');
      params.delete('auth_error');
      const qs = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    };
    if (authError) {
      cleanUrl();
      setError('Discord login failed or was cancelled. Please try again.');
      return;
    }
    cleanUrl();
    let mounted = true;
    claimCustomDiscord(authCode)
      .then((profile) => {
        if (!mounted || !profile?.discord_id) return;
        const completion = {
          name: profile.username || '',
          email: profile.email || '',
          discord_id: profile.discord_id,
        };
        setDiscordId(profile.discord_id);
        if (completion.name) setName((c) => c || completion.name);
        if (completion.email) setEmail((c) => c || completion.email);
        beginFinish(completion);
      })
      .catch((e) => {
        if (mounted) setError(e?.message || 'Discord login failed. Please try again.');
      });
    return () => { mounted = false; };
  }, [token]);

  const startDiscord = async () => {
    setError('');
    try {
      sessionStorage.setItem(VISITOR_TOKEN_KEY, token);
      sessionStorage.setItem(PENDING_TOKEN_KEY, token);
      // Return to the CURRENT origin's verify route (not the link origin),
      // so Discord login works whether the visitor opened the link on
      // api.desv.online or zeox.xyz. Both origins must be in Supabase's
      // redirect allow-list.
      const { error } = await signInWithDiscord(
        `${window.location.origin}${window.location.pathname}#/verify/${token}`,
      );
      if (error) setError(error.message);
    } catch (e) {
      setError(e?.message || 'Discord login failed.');
    }
  };

  const status = linkStatus(link);

  const finish = async (consent, completion = null) => {
    // Silent guard: VPN/proxy exits and strong bot signatures stop here.
    // The pending completion is kept so "try again" can resume it after
    // the visitor interacts with the page or drops the VPN.
    const verdict = evaluateInvisibleCaptcha({
      samples: trackerRef.current?.snapshot(),
      vpn: vpnRef.current,
    });
    if (!verdict.ok) {
      pendingRef.current = { consent, completion };
      setBusy(false);
      setBlocked(verdict.reason);
      return;
    }
    setBlocked(null);
    setBusy(true);
    setError('');
    const ip = await fetchPublicIp();
    const result = await registerVerification({
      token,
      name: completion?.name ?? name,
      email: completion?.email ?? email,
      discord_id: completion?.discord_id ?? discordId,
      ip,
      consent,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      setStep('form');
      return;
    }
    // A visitor Discord session must never become the owner session:
    // sign it out now that verification is stored.
    if (sessionKind === 'visitor') {
      try { await signOutVisitorSession(); } catch { /* success already stored */ }
      sessionStorage.removeItem(VISITOR_TOKEN_KEY);
      sessionStorage.removeItem(PENDING_TOKEN_KEY);
      setSessionKind(null);
      setDiscordId(null);
    }
    setStep('done');
  };

  // TEMP (testing only): auto-agree — email + IP are taken
  // automatically with no consent screen, on every path (form,
  // Discord fast-path, custom auth). To restore the Agree/Disagree
  // screen, replace this body with:
  //   if (link?.request_email) {
  //     setPendingCompletion(completion);
  //     setStep('consent');
  //   } else {
  //     finish('not_requested', completion);
  //   }
  const beginFinish = (completion) => {
    finish('agreed', completion);
  };

  const autoSubmitRef = useRef(false);

  // Discord fast-path: when the visitor returns from Discord OAuth with a
  // name + email on their profile and the link is active, complete the
  // verification immediately (lands on the done screen) instead of
  // making them submit the prefilled form. Incomplete profiles fall
  // back to the manual form; failures surface as a form error to retry.
  useEffect(() => {
    if (!discordProfile || autoSubmitRef.current) return;
    if (!linkLoaded || !link || step !== 'form') return;
    if (linkStatus(link) !== 'active') return;
    if (!discordProfile.name || !discordProfile.email) return;
    autoSubmitRef.current = true;
    beginFinish({
      name: discordProfile.name,
      email: discordProfile.email,
      discord_id: discordProfile.discord_id,
    });
  }, [discordProfile, linkLoaded, link, step]);

  const retryAfterBlock = async () => {
    if (blocked === 'vpn') {
      const result = await detectVpn({ force: true }).catch(() => null);
      if (result) vpnRef.current = result;
      if (result?.blocked) return; // still on a VPN — stay blocked
    }
    setBlocked(null);
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending) finish(pending.consent, pending.completion);
  };

  const submitForm = (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) { setError('Please enter your name.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Please enter a valid email address.'); return; }
    beginFinish(null);
  };

  const pageStyle = normalizeStyle(link?.style);
  const themed = Boolean(link);
  const hasCustomHtml = themed && Boolean(pageStyle.custom_html && pageStyle.custom_html.trim());
  return (
    <div
      className={
        themed
          ? `verify-wrap verify-themed buttons-${pageStyle.button_width}${hasCustomHtml ? ' has-custom-html' : ''}`
          : 'verify-wrap'
      }
      style={themed ? {
        ...styleCssVars(pageStyle),
        backgroundColor: pageStyle.background,
        backgroundImage: pageStyle.background_image_url
          ? `url(${pageStyle.background_image_url})`
          : undefined,
      } : undefined}
    >
      {/* Full-page custom design layer: fixed behind everything,
          pointer-events disabled, sandboxed with no scripts. */}
      {hasCustomHtml && (
        <CustomHtmlFrame
          html={pageStyle.custom_html}
          placeholders={{
            server_name: link.server_name,
            title: pageStyle.title || `Verify for ${link.server_name}`,
            description: pageStyle.description || 'Register below to complete your verification.',
            card_bg: pageStyle.card,
            accent: pageStyle.accent,
          }}
        />
      )}
      <div className="verify-card">
        <a className="brand brand-center" href="#/">
          {themed && pageStyle.logo_url ? (
            <img className="verify-logo" src={pageStyle.logo_url} alt="" />
          ) : (
            <BrandMark variant={themed && !isLightColor(pageStyle.card) ? 'light' : 'dark'} large />
          )}
          <span className="brand-name dark">Verify</span>
        </a>

        {!linkLoaded ? (
          <div className="verify-body center">
            <p className="muted">Loading…</p>
          </div>
        ) : linkError && step !== 'done' ? (
          <div className="verify-body center">
            <h1>Something went wrong</h1>
            <p className="alert alert-error">{linkError}</p>
            <button type="button" className="btn btn-secondary" onClick={() => setReload((n) => n + 1)}>
              Retry
            </button>
          </div>
        ) : status !== 'active' && step !== 'done' ? (
          <div className="verify-body center">
            <h1>Link unavailable</h1>
            <p className="muted">
              {status === 'not_found' && 'This verification link does not exist.'}
              {status === 'disabled' && 'This verification link has been disabled by the server owner.'}
              {status === 'expired' && 'This verification link has expired. Ask the server owner for a new one.'}
              {status === 'exhausted' && 'This verification link has reached its maximum number of uses.'}
            </p>
          </div>
        ) : step === 'done' ? (
          <div className="verify-body center">
            <span className="success-mark" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <h1>You are verified</h1>
            <p className="muted">Your verification for <strong>{link.server_name}</strong> is complete. You can close this page.</p>
            <p className="muted small">Server owner? Sign in to view this user in All Users.</p>
            <a className="btn btn-secondary" href="#/users">Owner sign in</a>
          </div>
        ) : blocked && step !== 'done' ? (
          <div className="verify-body center">
            <h1>{blocked === 'vpn' ? 'Connection blocked' : 'Verification paused'}</h1>
            <p className="muted">
              {blocked === 'vpn'
                ? "VPN and proxy connections can't be used to verify here. Turn off your VPN or proxy, then try again."
                : 'We could not confirm this looks like a real person. Move your mouse, tap, or type something — then try again.'}
            </p>
            <button type="button" className="btn btn-primary" onClick={retryAfterBlock} disabled={busy}>
              {blocked === 'vpn' ? 'Try again' : "I'm here — try again"}
            </button>
          </div>
        ) : step === 'consent' ? (
          <div className="verify-body">
            <h1>{EMAIL_ACCESS_TITLE}</h1>
            <p className="muted">{EMAIL_ACCESS_TEXT}</p>
            <p className="consent-text">
              The owner of server <strong>“{link.server_name}”</strong> wants access to your email address.
              Your email and IP address will be visible to the server owner for verification and anti-abuse purposes.
            </p>
            <p className="muted">
              If you disagree, you will still be verified and your email will not be shared.
            </p>
            {error && <p className="alert alert-error">{error}</p>}
            <div className="consent-actions">
              <button type="button" className="btn btn-primary btn-block btn-agree" disabled={busy} onClick={() => finish('agreed', pendingCompletion)}>
                {busy ? 'Verifying…' : 'Agree'}
              </button>
              <button type="button" className="btn btn-secondary btn-block btn-disagree" disabled={busy} onClick={() => finish('declined', pendingCompletion)}>
                Disagree
              </button>
            </div>
          </div>
        ) : (
          <div className="verify-body">
            <h1>{pageStyle.title || `Verify for ${link.server_name}`}</h1>
            <p className="muted">{pageStyle.description || 'Register below to complete your verification.'}</p>

            {sessionKind === 'existing' ? (
              <>
                <p className="alert alert-error">
                  You are already signed in{sessionEmail ? ` as ${sessionEmail}` : ''} in this
                  browser. Verifying with Discord would replace that session. Use the
                  name + email form below to keep it, or sign out first.
                </p>
                <button
                  type="button"
                  className="btn btn-secondary btn-block btn-discord"
                  onClick={async () => {
                    setError('');
                    try {
                      await signOutVisitorSession();
                      setSessionKind(null);
                      setSessionEmail('');
                      await startDiscord();
                    } catch (e) {
                      setError(e?.message || 'Sign out failed.');
                    }
                  }}
                >
                  Sign out and continue with Discord
                </button>
              </>
            ) : link.has_custom_auth ? (
              <button
                type="button"
                className="btn btn-primary btn-block btn-discord"
                onClick={() => {
                  window.location.href = buildCustomAuthUrl({
                    token,
                    applicationId: link.custom_app_id,
                    origin: window.location.origin,
                  });
                }}
              >
                Login With Discord
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-block btn-discord"
                disabled={!isSupabaseConfigured || sessionKind === 'visitor'}
                title={isSupabaseConfigured ? undefined : 'Discord login is not configured yet'}
                onClick={startDiscord}
              >
                {sessionKind === 'visitor' ? 'Connected with Discord' : 'Continue with Discord'}
              </button>
            )}

            <div className="divider"><span>or register with email</span></div>

            <form onSubmit={submitForm} className="form">
              <label className="field">
                <span className="field-label">Name</span>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" required />
              </label>
              <label className="field">
                <span className="field-label">Email</span>
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
              </label>
              {error && <p className="alert alert-error">{error}</p>}
              <button type="submit" className="btn btn-primary btn-block btn-verify" disabled={busy}>
                {busy ? 'Verifying…' : pageStyle.button_text || 'Continue'}
              </button>
            </form>
          </div>
        )}
      </div>
      <p className="verify-foot muted">Protected by Verify</p>
    </div>
  );
}
