import { useEffect, useState } from 'react';
import {
  buildCustomAuthUrl,
  claimCustomDiscord,
  DISCORD_EXCHANGE_REDIRECT_URI,
  deleteMyBot,
  getCurrentSessionUser,
  getMyBot,
  saveMyBot,
} from '../data.js';
import { CopyButton } from '../components/ui.jsx';

/* Custom Auth: register your OWN Discord application so visitors verify
   through YOUR bot (the "Run Your Auth" button on your links) instead of
   the shared Verify Discord login. Premium feature. The OAuth Secret is
   stored server-side behind owner-only RLS and exchanged by the
   discord-exchange edge function; it is never sent to visitors. */

export function CustomAuth({ subscription = null }) {
  const premium = Boolean(subscription?.isPremium);
  const [appId, setAppId] = useState('');
  const [secret, setSecret] = useState('');
  const [botToken, setBotToken] = useState('');
  const [bot, setBot] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testError, setTestError] = useState('');

  const refresh = async () => {
    try {
      const saved = await getMyBot();
      setBot(saved);
      if (saved.configured) setAppId(saved.application_id || '');
    } catch (e) {
      setError(e?.message || 'Could not load your bot.');
    }
  };

  useEffect(() => { refresh(); }, []);

  // Dashboard OAuth2 test return: ?auth_code=... lands here after the
  // owner authorizes their own application. Claim it once and show
  // whether the owner's OAuth2 setup actually works.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authCode = params.get('auth_code');
    const authError = params.get('auth_error');
    if (!authCode && !authError) return;
    params.delete('auth_code');
    params.delete('auth_error');
    const qs = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    if (authError) {
      setTestError('OAuth2 test failed or was cancelled. Check your Application ID, Secret, and Redirect URI.');
      return;
    }
    let mounted = true;
    claimCustomDiscord(authCode)
      .then((profile) => {
        if (mounted && profile?.discord_id) setTestResult(profile);
      })
      .catch((e) => {
        if (mounted) setTestError(e?.message || 'OAuth2 test failed.');
      });
    return () => { mounted = false; };
  }, []);

  const runTest = async () => {
    setError('');
    setTestError('');
    setTestResult(null);
    setTestBusy(true);
    try {
      const user = await getCurrentSessionUser();
      if (!user) throw new Error('You must sign in to test your bot.');
      window.location.href = buildCustomAuthUrl({
        token: '__test__',
        applicationId: bot.application_id,
        origin: window.location.origin,
        test: true,
        ownerId: user.id,
      });
    } catch (e) {
      setTestBusy(false);
      setTestError(e?.message || 'Could not start the OAuth2 test.');
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const saved = await saveMyBot({
        application_id: appId,
        client_secret: secret,
        bot_token: botToken,
      });
      setBot(saved);
      setAppId(saved.application_id || '');
      setSecret('');
      setBotToken('');
      setInfo('Saved. Your verification links now show "Login With Discord" with your bot.');
    } catch (err) {
      setError(err?.message || 'Could not save your bot.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Remove your Discord bot? Your links will fall back to the shared Verify Discord login.')) return;
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await deleteMyBot();
      setBot({ configured: false, application_id: '', has_bot_token: false, updated_at: null });
      setAppId('');
      setSecret('');
      setBotToken('');
      setInfo('Bot removed.');
    } catch (err) {
      setError(err?.message || 'Could not remove your bot.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Custom Auth</h1>
          <p className="muted">
            Verify visitors through your own Discord application instead of the
            shared Verify Discord login.
          </p>
        </div>
      </div>

      {!subscription ? (
        <section className="panel">
          <p className="muted">Loading your plan…</p>
        </section>
      ) : !premium ? (
        <section className="panel">
          <h2>Custom Auth is Premium</h2>
          <p className="muted">
            Add your own Discord bot (Application ID + OAuth Secret) so visitors
            verify through your application with the "Login With Discord" button.
            The Free plan uses the shared Verify Discord login.
          </p>
          <a className="btn btn-primary" href="#/subscription">View Premium</a>
        </section>
      ) : (
        <>
          <section className="panel">
            <div className="panel-head">
              <h2>Your Discord application</h2>
              {bot?.configured && <span className="pill pill-active">Active</span>}
            </div>
            {bot?.configured ? (
              <p className="muted">
                Active bot: <span className="mono">{bot.application_id}</span>
                {bot.has_bot_token ? ' (bot token saved)' : ''}
                {bot.updated_at ? ` — saved ${new Date(bot.updated_at).toLocaleString()}` : ''}
              </p>
            ) : (
              <p className="muted">No bot saved yet. Paste your application credentials below.</p>
            )}

            <form onSubmit={submit} className="form">
              <label className="field">
                <span className="field-label">Application ID</span>
                <input
                  className="input mono"
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  placeholder="e.g. 1584942997231898647"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                />
              </label>
              <label className="field">
                <span className="field-label">OAuth Secret</span>
                <input
                  className="input mono"
                  type="password"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder={bot?.configured ? 'Saved — leave blank to keep the current secret' : 'From Discord Developer Portal → OAuth2'}
                  autoComplete="off"
                />
              </label>
              <label className="field">
                <span className="field-label">Bot Token <span className="muted">(optional)</span></span>
                <input
                  className="input mono"
                  type="password"
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  placeholder={bot?.has_bot_token ? 'Saved — leave blank to keep' : 'From Discord Developer Portal → Bot'}
                  autoComplete="off"
                />
              </label>

              <label className="field">
                <span className="field-label">Redirect URI — add this in your Discord app</span>
                <span className="redirect-uri mono">{DISCORD_EXCHANGE_REDIRECT_URI || 'Not configured'}</span>
              </label>
              {DISCORD_EXCHANGE_REDIRECT_URI && (
                <CopyButton text={DISCORD_EXCHANGE_REDIRECT_URI} label="Copy Redirect URI" />
              )}

              {error && <p className="alert alert-error">{error}</p>}
              {info && <p className="alert alert-success">{info}</p>}

              <div className="row-actions">
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Saving…' : bot?.configured ? 'Update bot' : 'Save bot'}
                </button>
                {bot?.configured && (
                  <button type="button" className="btn btn-ghost danger" disabled={busy} onClick={remove}>
                    Remove bot
                  </button>
                )}
              </div>
            </form>
            <p className="muted small">
              Your secret is stored server-side and only used by Verify to finish the
              Discord login on your behalf. Visitors never see it.
            </p>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Test your OAuth2</h2>
            </div>
            <p className="muted">
              Not sure your bot details work? Run a live test: you will be sent to
              Discord to authorize your own application, then come back here with
              the result.
            </p>
            {testResult && (
              <p className="alert alert-success">
                OAuth2 works — connected as {testResult.username || 'unknown user'} (Discord ID {testResult.discord_id})
                {testResult.email ? `, email ${testResult.email}` : ''}.
              </p>
            )}
            {testError && <p className="alert alert-error">{testError}</p>}
            <button
              type="button"
              className="btn btn-primary"
              disabled={!bot?.configured || testBusy}
              onClick={runTest}
            >
              {testBusy ? 'Opening Discord…' : 'Run Your Auth'}
            </button>
            {!bot?.configured && <p className="muted small">Save your bot first, then run the test.</p>}
          </section>

          <section className="panel">
            <h2>How to get these from Discord</h2>
            <ol className="steps">
              <li>Go to the Discord Developer Portal → Applications → New Application (your bot).</li>
              <li>Open <strong>OAuth2</strong> and copy the <strong>Application ID</strong> and <strong>Client Secret</strong>.</li>
              <li>In <strong>OAuth2 → Redirects</strong>, add the Redirect URI shown above.</li>
              <li>(Optional) Open <strong>Bot</strong> and copy the token if you want it stored.</li>
              <li>Paste the values here, save, and run the test above. Visitors on your links then tap <strong>Login With Discord</strong> and sign in with your application to get verified.</li>
            </ol>
          </section>
        </>
      )}
    </>
  );
}
