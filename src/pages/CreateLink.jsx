import { useEffect, useState } from 'react';
import { createLink, deleteLink, linkStatus, listLinks, setLinkDisabled } from '../data.js';
import { DEFAULT_STYLE, EMAIL_ACCESS_TEXT, EMAIL_ACCESS_TITLE, validateStyle } from '../link-style.js';
import { verifyLinkUrl } from '../config.js';
import { CopyButton, ErrorBox, fmtDate, StatusPill } from '../components/ui.jsx';
import { CustomizeLinkModal, StyleEditor, StylePreview } from '../components/StyleEditor.jsx';

/* Create Link page, including the Custom Link Style editor. */

const EXPIRY_OPTIONS = [
  { label: '1 hour', hours: 1 },
  { label: '24 hours', hours: 24 },
  { label: '7 days', hours: 168 },
  { label: '30 days', hours: 720 },
  { label: 'Never expires', hours: 0 },
];

export function CreateLink({ subscription = null }) {
  const premium = Boolean(subscription?.isPremium);
  const [links, setLinks] = useState([]);
  const [serverName, setServerName] = useState('');
  const [expiry, setExpiry] = useState(168);
  const [maxUses, setMaxUses] = useState('');
  // Request email access defaults ON (owner can turn it off per link).
  // The email is still never shared/stored without the visitor pressing
  // Agree on the fixed consent screen; Disagree keeps it "Not shared".
  const [requestEmail, setRequestEmail] = useState(true);
  const [style, setStyle] = useState(() => ({ ...DEFAULT_STYLE }));
  const [customizing, setCustomizing] = useState(null);
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [linksLoaded, setLinksLoaded] = useState(false);

  const refresh = async () => {
    try {
      setLinks(await listLinks());
      setListError('');
    } catch (e) {
      setListError(e?.message || 'Could not load your links.');
    } finally {
      setLinksLoaded(true);
    }
  };

  useEffect(() => { refresh(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const checkedStyle = validateStyle(style);
    if (!checkedStyle.ok) {
      setError(checkedStyle.errors.join(' '));
      return;
    }
    const result = await createLink({
      server_name: serverName,
      expires_in_hours: expiry,
      max_uses: maxUses === '' ? 0 : Number(maxUses),
      request_email: requestEmail,
      style: premium ? checkedStyle.style : { ...DEFAULT_STYLE },
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setCreated(result.link);
    setServerName('');
    setMaxUses('');
    await refresh();
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Create Link</h1>
          <p className="muted">Generate a verification link for your server members.</p>
        </div>
      </div>

      <section className="panel">
        <form onSubmit={submit} className="form">
          <label className="field">
            <span className="field-label">Server name</span>
            <input
              className="input"
              value={serverName}
              onChange={(e) => setServerName(e.target.value)}
              placeholder="e.g. Astral Community"
              maxLength={80}
              required
            />
          </label>
          <div className="form-row">
            <label className="field">
              <span className="field-label">Expires after</span>
              <select className="input" value={expiry} onChange={(e) => setExpiry(Number(e.target.value))}>
                {EXPIRY_OPTIONS.map((o) => (
                  <option key={o.hours} value={o.hours}>{o.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Max uses <span className="muted">(empty = unlimited)</span></span>
              <input
                className="input"
                type="number"
                min="1"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                placeholder="Unlimited"
              />
            </label>
          </div>
          <label className="toggle-row">
            <span>
              <span className="field-label">Request email access</span>
              <span className="muted block">{EMAIL_ACCESS_TEXT} On by default — you can turn it off for this link. The email is only shared if the visitor presses Agree.</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={requestEmail}
              className={requestEmail ? 'toggle on' : 'toggle'}
              onClick={() => setRequestEmail(!requestEmail)}
            >
              <span className="toggle-knob" />
            </button>
          </label>
          <div className="style-section">
            <h2>Custom Link Style {premium ? '' : <span className="pill">Premium</span>}</h2>
            <p className="muted">
              Customize how this link’s verification page looks. The visitor
              warning and consent card stay fixed and cannot be hidden.
            </p>
            {!subscription ? (
              <p className="muted">Loading your plan…</p>
            ) : premium ? (
              <StyleEditor
                style={style}
                onChange={setStyle}
                serverName={serverName}
                requestEmail={requestEmail}
              />
            ) : (
              <div className="locked-style">
                <div className="locked-style-preview" aria-hidden="true">
                  <StylePreview
                    style={{ ...DEFAULT_STYLE }}
                    serverName={serverName}
                    requestEmail={requestEmail}
                  />
                </div>
                <div className="locked-style-prompt">
                  <h3>Custom Link Style is Premium</h3>
                  <p className="muted">
                    Your link will use the default style on the Free plan.
                    Upgrade to Premium to customize the full page, main
                    card, buttons, and textboxes.
                  </p>
                  <a className="btn btn-primary" href="#/subscription">View Premium</a>
                </div>
              </div>
            )}
          </div>
          {error && <p className="alert alert-error">{error}</p>}
          <div>
            <button type="submit" className="btn btn-primary">Create link</button>
          </div>
        </form>

        {created && (
          <div className="created-box">
            <p className="field-label">Your verification link for “{created.server_name}”</p>
            <div className="link-row">
              <code className="link-code">{verifyLinkUrl(created.token)}</code>
              <CopyButton text={verifyLinkUrl(created.token)} label="Copy link" />
              <a className="btn btn-ghost btn-sm" href={`#/verify/${created.token}`}>Open</a>
            </div>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Your links</h2></div>
        {listError ? (
          <ErrorBox message={listError} onRetry={refresh} />
        ) : !linksLoaded ? (
          <div className="empty"><p className="muted">Loading…</p></div>
        ) : links.length === 0 ? (
          <div className="empty"><p className="muted">No links yet. Create one above.</p></div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Server</th><th>Status</th><th>Uses</th><th>Email access</th><th>Expires</th><th>Link</th><th /></tr>
              </thead>
              <tbody>
                {links.map((link) => (
                  <tr key={link.id}>
                    <td className="strong">{link.server_name}</td>
                    <td><StatusPill status={linkStatus(link)} /></td>
                    <td>{link.uses}{link.max_uses > 0 ? ` / ${link.max_uses}` : ''}</td>
                    <td>{link.request_email ? 'Requested' : 'Not requested'}</td>
                    <td className="muted">{fmtDate(link.expires_at)}</td>
                    <td><CopyButton text={verifyLinkUrl(link.token)} /></td>
                    <td className="row-actions">
                      {premium ? (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setCustomizing(link)}
                        >
                          Customize
                        </button>
                      ) : (
                        <a className="btn btn-ghost btn-sm" href="#/subscription">
                          Customize (Premium)
                        </a>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={async () => {
                          setError('');
                          try { await setLinkDisabled(link.id, !link.disabled); await refresh(); }
                          catch (e) { setError(e?.message || 'Could not update this link.'); }
                        }}
                      >
                        {link.disabled ? 'Enable' : 'Disable'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm danger"
                        onClick={async () => {
                          if (!window.confirm(`Delete the link for “${link.server_name}”?`)) return;
                          setError('');
                          try { await deleteLink(link.id); await refresh(); }
                          catch (e) { setError(e?.message || 'Could not delete this link.'); }
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {customizing && (
        <CustomizeLinkModal
          link={customizing}
          onClose={() => setCustomizing(null)}
          onSaved={refresh}
        />
      )}
    </>
  );
}
