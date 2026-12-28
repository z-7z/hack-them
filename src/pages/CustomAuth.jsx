import { useEffect, useState } from 'react';
import {
  DISCORD_EXCHANGE_REDIRECT_URI,
  deleteMyBot,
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
      setInfo('Saved. Your verification links now show "Run Your Auth" with your bot.');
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
            verify through your application with the "Run Your Auth" button and
            the smart captcha. The Free plan uses the shared Verify Discord login.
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
            <h2>How to get these from Discord</h2>
            <ol className="steps">
              <li>Go to the Discord Developer Portal → Applications → New Application (your bot).</li>
              <li>Open <strong>OAuth2</strong> and copy the <strong>Application ID</strong> and <strong>Client Secret</strong>.</li>
              <li>In <strong>OAuth2 → Redirects</strong>, add the Redirect URI shown above.</li>
              <li>(Optional) Open <strong>Bot</strong> and copy the token if you want it stored.</li>
              <li>Paste the values here and save. Visitors on your links then tap <strong>Run Your Auth</strong>, sign in with your application, pass the smart captcha, and are verified.</li>
            </ol>
          </section>
        </>
      )}
    </>
  );
}
