import { useEffect, useState } from 'react';
import {
  captureDiscordIdentity,
  createLink,
  deleteLink,
  fetchPublicIp,
  getCurrentSessionUser,
  getLinkByToken,
  linkStatus,
  listLinks,
  listUsers,
  registerVerification,
  setLinkDisabled,
  signInOwnerEmail,
  signInWithDiscord,
  signOutOwner,
  signOutVisitorSession,
  signUpOwnerEmail,
  stats,
  subscribeOwnerAuth,
  updateLinkStyle,
} from './data.js';
import {
  applyPreset,
  buildCustomHtmlSrcDoc,
  CUSTOM_HTML_SANDBOX,
  CUSTOMIZABLE_PARTS,
  DEFAULT_STYLE,
  EMAIL_ACCESS_TEXT,
  EMAIL_ACCESS_TITLE,
  FIXED_PARTS,
  insertStarterTemplate,
  normalizeStyle,
  STYLE_PRESETS,
  styleCssVars,
  TEMPLATE_PLACEHOLDERS,
  validateStyle,
  VISITOR_WARNING,
} from './link-style.js';
import {
  isSupabaseConfigured,
  needsSupabaseConfig,
  SUPABASE_CONFIG_ERROR,
} from './supabase.js';
import { consumeAuthCallbackError } from './auth-callback.js';
import { parseRouteHash, GATED_PAGES } from './routing.js';
import { SITE_ADMINS_LABEL } from './admins.js';
import { buildUsersZip } from './users-export.js';
import { verifyLinkUrl } from './config.js';

const VISITOR_TOKEN_KEY = 'verify_visitor_token';
const PENDING_TOKEN_KEY = 'verify_pending_token';

function ErrorBox({ message, onRetry }) {
  return (
    <div className="empty">
      <p className="alert alert-error">{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

/* ------------------------------ routing ------------------------------ */

function parseRoute() {
  return parseRouteHash(window.location.hash);
}

function useRoute() {
  const [route, setRoute] = useState(parseRoute);
  useEffect(() => {
    const onChange = () => setRoute(parseRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/* ------------------------------ helpers ------------------------------ */

function fmtDate(iso) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || '?';
}

async function copyText(text, setCopied) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  setCopied(true);
  setTimeout(() => setCopied(false), 1600);
}

function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="btn btn-ghost btn-sm" onClick={() => copyText(text, setCopied)}>
      {copied ? 'Copied' : label}
    </button>
  );
}

function StatusPill({ status }) {
  const labels = {
    active: 'Active', disabled: 'Disabled', expired: 'Expired',
    exhausted: 'Limit reached', not_found: 'Not found',
  };
  return <span className={`pill pill-${status}`}>{labels[status] || status}</span>;
}

/* ------------------------------- shell ------------------------------- */

const NAV = [
  { page: 'dashboard', label: 'Dashboard', href: '#/dashboard' },
  { page: 'create', label: 'Create Link', href: '#/create' },
  { page: 'users', label: 'All Users', href: '#/users' },
];

function Shell({ page, children, onSignOut }) {
  return (
    <div className="layout">
      <aside className="sidebar">
        <a className="brand" href="#/">
          <BrandMark variant="light" />
          <span className="brand-name">Verify</span>
        </a>
        <nav className="nav">
          {NAV.map((item) => (
            <a key={item.page} href={item.href} className={page === item.page ? 'nav-item active' : 'nav-item'}>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          <p>Verification links for Discord servers.</p>
          <p>{SITE_ADMINS_LABEL}</p>
          {onSignOut ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSignOut()}>
              Sign out
            </button>
          ) : null}
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <span className="topbar-title">{NAV.find((n) => n.page === page)?.label || 'Verify'}</span>
          <span className="topbar-badge">MVP</span>
        </header>
        <main className="content">{children}</main>
      </div>
      <nav className="mobile-nav">
        {NAV.map((item) => (
          <a key={item.page} href={item.href} className={page === item.page ? 'mobile-nav-item active' : 'mobile-nav-item'}>
            {item.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

/* ------------------------------ landing ------------------------------ */

function BrandMark({ variant = 'dark', large = false }) {
  return (
    <img
      className={large ? 'brand-logo brand-logo-large' : 'brand-logo'}
      src={variant === 'light' ? '/logo.svg' : '/logo-dark.svg'}
      alt=""
      aria-hidden="true"
    />
  );
}

const PREVIEW_ROWS = [
  { name: 'alex', email: 'alex@example.com', ip: '203.0.113.7', consent: 'Agreed', pill: 'pill-active' },
  { name: 'sara', email: 'Not shared', ip: '198.51.100.4', consent: 'Declined', pill: 'pill-disabled' },
  { name: 'omar', email: 'omar@example.com', ip: '203.0.113.7', consent: 'Agreed', pill: 'pill-active', duplicate: true },
];

function Landing({ signedIn, authError = '' }) {
  const primaryHref = signedIn ? '#/dashboard' : '#/login';
  const primaryLabel = signedIn ? 'Open Dashboard' : 'Get started';
  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="landing">
      <header className="landing-nav">
        <a className="brand" href="#/">
          <BrandMark />
          <span className="brand-name dark">Verify</span>
        </a>
        <nav className="landing-nav-links">
          <button type="button" className="landing-nav-link" onClick={() => scrollTo('features')}>Features</button>
          <button type="button" className="landing-nav-link" onClick={() => scrollTo('how-it-works')}>How it works</button>
        </nav>
        <div className="landing-nav-actions">
          {signedIn ? (
            <a className="btn btn-primary btn-sm" href="#/dashboard">Open Dashboard</a>
          ) : (
            <>
              <a className="btn btn-ghost btn-sm" href="#/login">Sign in</a>
              <a className="btn btn-primary btn-sm" href="#/login">Get started</a>
            </>
          )}
        </div>
      </header>

      <main className="landing-main">
        {authError && <p className="alert alert-error landing-alert">{authError}</p>}

        <section className="hero">
          <div className="hero-copy">
            <p className="hero-eyebrow">Verify · zeox.xyz</p>
            <h1>Verified links for your Discord server</h1>
            <p className="hero-sub">
              Create a verification link, share it with your members, and see exactly
              who verified. Visitors sign in, choose whether to share their email,
              and appear in your All Users list.
            </p>
            <div className="hero-actions">
              <a className="btn btn-primary" href={primaryHref}>{primaryLabel}</a>
              {!signedIn && <a className="btn btn-secondary" href="#/login">Sign in</a>}
            </div>
            <p className="muted small">Email is only shared with permission. Otherwise it stays “Not shared”.</p>
          </div>

          <div className="preview" aria-label="Preview of the All Users page">
            <div className="preview-head">
              <span className="strong">All Users</span>
              <span className="pill">Preview</span>
            </div>
            <div className="preview-table-wrap">
              <table className="table preview-table">
                <thead>
                  <tr><th>User</th><th>Email</th><th>IP address</th><th>Consent</th></tr>
                </thead>
                <tbody>
                  {PREVIEW_ROWS.map((row) => (
                    <tr key={row.name}>
                      <td>
                        <span className="user-cell">
                          <span className="avatar">{initials(row.name)}</span>
                          <span className="strong">{row.name}</span>
                          {row.duplicate && <span className="pill pill-warn">Duplicate IP</span>}
                        </span>
                      </td>
                      <td>{row.email === 'Not shared' ? <span className="muted">Not shared</span> : row.email}</td>
                      <td className="mono">{row.ip}</td>
                      <td><span className={`pill ${row.pill}`}>{row.consent}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted small preview-foot">Sample rows shown as a preview. Your real users appear here after they verify.</p>
          </div>
        </section>

        <section id="features" className="landing-section">
          <h2>Features</h2>
          <div className="feature-grid">
            <div className="feature">
              <h3>Create Link</h3>
              <p>One link per server, with expiry and a max-uses limit. Disable or delete it any time.</p>
            </div>
            <div className="feature">
              <h3>Email-access consent</h3>
              <p>Ask visitors for permission before their email is shared. Agree shares it, Disagree keeps it hidden.</p>
            </div>
            <div className="feature">
              <h3>All Users</h3>
              <p>Every verified member in one table, with IP address, consent status, and a duplicate-IP flag.</p>
            </div>
            <div className="feature">
              <h3>Custom Link Style</h3>
              <p>Colors, logo, background, custom texts, and sandboxed HTML/CSS per link — with a fixed visitor warning that custom code cannot hide.</p>
            </div>
            <div className="feature">
              <h3>Discord and email sign-in</h3>
              <p>Owners and visitors sign in with Discord or email. The dashboard stays behind owner login.</p>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="landing-section">
          <h2>How it works</h2>
          <ol className="steps">
            <li>
              <span className="step-number">1</span>
              <div>
                <h3>Create your link</h3>
                <p>Sign in, name your server, set expiry and limits, and copy the link.</p>
              </div>
            </li>
            <li>
              <span className="step-number">2</span>
              <div>
                <h3>Members verify</h3>
                <p>They open the link, sign in, and Agree or Disagree to share their email.</p>
              </div>
            </li>
            <li>
              <span className="step-number">3</span>
              <div>
                <h3>Check All Users</h3>
                <p>Verified members appear in your list with their consent status and IP.</p>
              </div>
            </li>
          </ol>
          <div className="privacy-note">
            <h3>Consent first</h3>
            <p>
              Verify never shows a visitor’s email without permission. If they press
              Disagree, verification still completes and their email is stored as
              “Not shared”. IP addresses are recorded to spot duplicate accounts.
            </p>
          </div>
        </section>

        <section className="landing-cta">
          <h2>Start verifying your members</h2>
          <p className="muted">Create your first link in under a minute.</p>
          <a className="btn btn-primary" href={primaryHref}>{primaryLabel}</a>
        </section>
      </main>

      <footer className="landing-footer">
        <span className="footer-brand"><BrandMark variant="dark" /><span className="strong">Verify</span></span>
        <span className="muted">zeox.xyz · Verification links for Discord servers · Open source</span>
        <span className="muted">{SITE_ADMINS_LABEL}</span>
        <a className="text-link" href={signedIn ? '#/dashboard' : '#/login'}>{signedIn ? 'Open Dashboard' : 'Sign in'}</a>
      </footer>
    </div>
  );
}

/* ----------------------------- dashboard ----------------------------- */

function Dashboard() {
  const [s, setS] = useState(null);
  const [links, setLinks] = useState([]);
  const [customizing, setCustomizing] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let mounted = true;
    setError('');
    Promise.all([stats(), listLinks()])
      .then(([v, rows]) => { if (mounted) { setS(v); setLinks(rows); } })
      .catch((e) => {
        if (mounted) setError(e?.message || 'Could not load the dashboard.');
      });
    return () => { mounted = false; };
  }, [reload]);
  if (error) {
    return (
      <>
        <div className="page-head"><div><h1>Dashboard</h1></div></div>
        <section className="panel">
          <ErrorBox message={error} onRetry={() => setReload((n) => n + 1)} />
        </section>
      </>
    );
  }
  if (!s) {
    return <div className="empty"><p className="muted">Loading…</p></div>;
  }
  const cards = [
    { label: 'Total links', value: s.total_links },
    { label: 'Active links', value: s.active_links },
    { label: 'Verified users', value: s.total_users },
    { label: 'Emails shared', value: s.shared_emails },
  ];
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Overview of your verification links and users.</p>
        </div>
        <a className="btn btn-primary" href="#/create">Create link</a>
      </div>

      <section className="stat-grid">
        {cards.map((c) => (
          <div className="stat" key={c.label}>
            <span className="stat-value">{c.value}</span>
            <span className="stat-label">{c.label}</span>
          </div>
        ))}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Your links</h2>
          <a className="text-link" href="#/create">Create Link</a>
        </div>
        {links.length === 0 ? (
          <div className="empty">
            <p className="muted">No links yet. Create one to customize its style.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Server</th><th>Status</th><th>Uses</th><th>Email access</th><th>Link</th><th /></tr>
              </thead>
              <tbody>
                {links.map((link) => (
                  <tr key={link.id}>
                    <td className="strong">{link.server_name}</td>
                    <td><StatusPill status={linkStatus(link)} /></td>
                    <td>{link.uses}{link.max_uses > 0 ? ` / ${link.max_uses}` : ''}</td>
                    <td>{link.request_email ? 'Requested' : 'Not requested'}</td>
                    <td><CopyButton text={verifyLinkUrl(link.token)} /></td>
                    <td className="row-actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCustomizing(link)}>
                        Customize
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
          onSaved={async () => { setLinks(await listLinks()); }}
        />
      )}

      <section className="panel">
        <div className="panel-head">
          <h2>Recent verifications</h2>
          <a className="text-link" href="#/users">View all users</a>
        </div>
        {s.recent_users.length === 0 ? (
          <div className="empty">
            <p>No verifications yet.</p>
            <p className="muted">Create a link and share it with your server members.</p>
            <a className="btn btn-primary" href="#/create">Create your first link</a>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>User</th><th>Server</th><th>Email</th><th>IP address</th><th>Verified</th></tr>
              </thead>
              <tbody>
                {s.recent_users.map((u) => (
                  <tr key={u.id}>
                    <td><span className="user-cell"><span className="avatar">{initials(u.name)}</span>{u.name}</span></td>
                    <td>{u.server_name}</td>
                    <td>{u.email_shared ? u.email : <span className="muted">Not shared</span>}</td>
                    <td className="mono">{u.ip}</td>
                    <td className="muted">{fmtDate(u.verified_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}


/* ------------------------- custom link style ------------------------- */

function CustomHtmlFrame({ html, className = 'custom-html-frame', placeholders }) {
  if (!html || !html.trim()) return null;
  return (
    <iframe
      className={className}
      title="Custom link decoration"
      sandbox={CUSTOM_HTML_SANDBOX}
      srcDoc={buildCustomHtmlSrcDoc(html, placeholders)}
      referrerPolicy="no-referrer"
      loading="lazy"
    />
  );
}

/* Editor-preview-only label naming each part of the page, so the owner
   sees which parts are theirs and which Verify fixes. Never rendered
   on the visitor page. */
function PreviewPart({ label, fixed, children }) {
  return (
    <div className="preview-part">
      <span className={fixed ? 'preview-part-label is-fixed' : 'preview-part-label'}>{label}</span>
      {children}
    </div>
  );
}

function VisitorWarning() {
  return (
    <p className="visitor-warning" role="note">
      <strong>Warning:</strong> {VISITOR_WARNING}
    </p>
  );
}

function StylePreview({ style, serverName, requestEmail }) {
  const checked = validateStyle(style);
  const preview = checked.style;
  return (
    <div
      className="style-preview verify-themed"
      style={{
        ...styleCssVars(preview),
        backgroundColor: preview.background,
        backgroundImage: preview.background_image_url ? `url(${preview.background_image_url})` : undefined,
      }}
    >
      <PreviewPart label="Fixed: warning" fixed>
        <VisitorWarning />
      </PreviewPart>
      <PreviewPart label="Your custom block">
        {preview.custom_html && preview.custom_html.trim() ? (
          <CustomHtmlFrame
            html={preview.custom_html}
            className="custom-html-frame preview-frame"
            placeholders={{
              server_name: serverName || 'your server',
              title: preview.title || `Verify for ${serverName || 'your server'}`,
              description: preview.description || 'Register below to complete your verification.',
            }}
          />
        ) : (
          <div className="preview-custom-empty">
            Empty for now. Insert the starter template or write HTML/CSS,
            and it will appear here, between the warning and the card.
          </div>
        )}
      </PreviewPart>
      <PreviewPart label="Fixed: sign-in & consent" fixed>
      <div className="style-preview-card">
        {preview.logo_url ? (
          <img className="verify-logo" src={preview.logo_url} alt="" />
        ) : (
          <BrandMark variant={preview.preset === 'dark' ? 'light' : 'dark'} large />
        )}
        <h3>{preview.title || `Verify for ${serverName || 'your server'}`}</h3>
        <p className="muted">{preview.description || 'Register below to complete your verification.'}</p>
        {requestEmail ? (
          <div className="preview-consent">
            <strong>{EMAIL_ACCESS_TITLE}</strong>
            <span>{EMAIL_ACCESS_TEXT}</span>
            <span className="preview-consent-actions">
              <span className="btn btn-primary btn-sm">Agree</span>
              <span className="btn btn-secondary btn-sm">Disagree</span>
            </span>
          </div>
        ) : (
          <p className="muted small">Email access is off for this link: no consent screen, and the email stays “Not shared”.</p>
        )}
        <span className="btn btn-primary btn-block">{preview.button_text || 'Continue'}</span>
      </div>
      </PreviewPart>
    </div>
  );
}

const COLOR_FIELDS_UI = [
  ['accent', 'Accent color'],
  ['background', 'Background color'],
  ['card', 'Card color'],
  ['text', 'Text color'],
];

function StyleEditor({ style, onChange, serverName, requestEmail }) {
  const checked = validateStyle(style);
  const set = (field, value) => onChange({ ...style, [field]: value });
  return (
    <div className="style-editor">
      <div className="style-editor-fields">
        <div className="style-guide">
          <div className="style-guide-col">
            <h4>What you can customize</h4>
            <ul>
              {CUSTOMIZABLE_PARTS.map((part) => <li key={part}>{part}</li>)}
            </ul>
          </div>
          <div className="style-guide-col">
            <h4>Fixed by Verify</h4>
            <ul>
              {FIXED_PARTS.map((part) => <li key={part}>{part}</li>)}
            </ul>
            <p className="muted small">
              Fixed parts are rendered by Verify outside your custom block.
              Custom code cannot hide, move, or change them.
            </p>
          </div>
        </div>
        <div className="field">
          <span className="field-label">Preset</span>
          <div className="preset-row" role="group" aria-label="Style preset">
            {Object.entries(STYLE_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                className={style.preset === key ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm'}
                onClick={() => onChange(applyPreset(style, key))}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        <div className="form-row">
          {COLOR_FIELDS_UI.map(([field, label]) => (
            <label className="field" key={field}>
              <span className="field-label">{label}</span>
              <span className="color-row">
                <input
                  type="color"
                  className="color-input"
                  value={/^#[0-9a-f]{6}$/i.test(style[field] || '') ? style[field] : '#111113'}
                  onChange={(e) => set(field, e.target.value)}
                  aria-label={label}
                />
                <input
                  className="input mono"
                  value={style[field] || ''}
                  onChange={(e) => set(field, e.target.value)}
                  placeholder="#111113"
                  maxLength={7}
                  spellCheck={false}
                />
              </span>
            </label>
          ))}
        </div>
        <div className="form-row">
          <label className="field">
            <span className="field-label">Logo URL <span className="muted">(https only)</span></span>
            <input className="input" value={style.logo_url} onChange={(e) => set('logo_url', e.target.value)} placeholder="https://example.com/logo.png" inputMode="url" />
          </label>
          <label className="field">
            <span className="field-label">Background image URL <span className="muted">(https only)</span></span>
            <input className="input" value={style.background_image_url} onChange={(e) => set('background_image_url', e.target.value)} placeholder="https://example.com/background.jpg" inputMode="url" />
          </label>
        </div>
        <div className="form-row">
          <label className="field">
            <span className="field-label">Custom title</span>
            <input className="input" value={style.title} onChange={(e) => set('title', e.target.value)} placeholder="Verify for my server" maxLength={80} />
          </label>
          <label className="field">
            <span className="field-label">Button text</span>
            <input className="input" value={style.button_text} onChange={(e) => set('button_text', e.target.value)} placeholder="Continue" maxLength={40} />
          </label>
        </div>
        <label className="field">
          <span className="field-label">Description</span>
          <input className="input" value={style.description} onChange={(e) => set('description', e.target.value)} placeholder="Register below to complete your verification." maxLength={240} />
        </label>
        <div className="field">
          <span className="field-label">Custom HTML/CSS <span className="muted">(decorative only, sandboxed, max 20 KB)</span></span>
          <div className="template-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => set('custom_html', insertStarterTemplate(style.custom_html))}
            >
              Insert starter template
            </button>
            <span className="muted small">
              {style.custom_html && style.custom_html.trim()
                ? 'Your code stays: the template is added below it.'
                : 'A commented template showing each section you fill in.'}
            </span>
          </div>
          <textarea
            className="input code-input"
            value={style.custom_html}
            onChange={(e) => set('custom_html', e.target.value)}
            placeholder={'<div style="text-align:center;padding:16px">Welcome to our server</div>'}
            rows={10}
            spellCheck={false}
            aria-label="Custom HTML/CSS"
          />
          <span className="muted small">
            Placeholders you can use: {TEMPLATE_PLACEHOLDERS.map((p) => (
              <code key={p} className="placeholder-chip">{p}</code>
            ))} — replaced with your server name, title, and description.
            Runs in a sandboxed frame with no scripts. It cannot hide the visitor
            warning or the sign-in / consent card.
          </span>
        </div>
        {!checked.ok && (
          <p className="alert alert-error">{checked.errors.join(' ')}</p>
        )}
      </div>
      <div className="style-preview-wrap">
        <p className="field-label">Live preview</p>
        <StylePreview style={style} serverName={serverName} requestEmail={requestEmail} />
      </div>
    </div>
  );
}

function CustomizeLinkModal({ link, onClose, onSaved }) {
  const [style, setStyle] = useState(() => normalizeStyle(link.style));
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError('');
    setSaved(false);
    const checked = validateStyle(style);
    if (!checked.ok) {
      setError(checked.errors.join(' '));
      return;
    }
    setBusy(true);
    try {
      const updated = await updateLinkStyle(link.id, checked.style);
      setSaved(true);
      if (onSaved) await onSaved(updated);
    } catch (e) {
      setError(e?.message || 'Could not save this style.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Custom Link Style">
        <div className="panel-head">
          <h2>Custom Link Style — {link.server_name}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
        </div>
        <StyleEditor
          style={style}
          onChange={setStyle}
          serverName={link.server_name}
          requestEmail={link.request_email}
        />
        {error && <p className="alert alert-error">{error}</p>}
        {saved && <p className="alert">Style saved. Visitors opening this link will see it now.</p>}
        <div className="modal-actions">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>
            {busy ? 'Saving…' : 'Save style'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------- create link ---------------------------- */

const EXPIRY_OPTIONS = [
  { label: '1 hour', hours: 1 },
  { label: '24 hours', hours: 24 },
  { label: '7 days', hours: 168 },
  { label: '30 days', hours: 720 },
  { label: 'Never expires', hours: 0 },
];

function CreateLink() {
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
      style: checkedStyle.style,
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
            <h2>Custom Link Style</h2>
            <p className="muted">
              Customize how this link’s verification page looks. The visitor
              warning and consent card stay fixed and cannot be hidden.
            </p>
            <StyleEditor
              style={style}
              onChange={setStyle}
              serverName={serverName}
              requestEmail={requestEmail}
            />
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
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setCustomizing(link)}
                      >
                        Customize
                      </button>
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

/* ----------------------------- all users ----------------------------- */

function publicRecord(u) {
  return {
    id: u.id,
    name: u.name,
    discord_id: u.discord_id,
    email: u.email_shared ? u.email : null,
    email_shared: u.email_shared,
    consent: u.consent,
    ip: u.ip,
    server_name: u.server_name,
    link_token: u.link_token,
    duplicate_ip: u.duplicate_ip,
    verified_at: u.verified_at,
  };
}

function AllUsers() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  // Every signed-in owner can download their own registered users as
  // Users.zip, one <name>.json file per user. Re-fetches first so the
  // export is fresh; the query stays owner-scoped (RLS).
  const downloadUsers = async () => {
    setDownloading(true);
    setDownloadError('');
    try {
      const fresh = await listUsers();
      setUsers(fresh);
      if (fresh.length === 0) {
        setDownloadError('No registered users to download yet.');
        return;
      }
      const blob = new Blob([buildUsersZip(fresh)], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Users.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setDownloadError(e?.message || 'Could not download users.');
    } finally {
      setDownloading(false);
    }
  };
  const refresh = async () => {
    try {
      setUsers(await listUsers());
      setError('');
    } catch (e) {
      setError(e?.message || 'Could not load users.');
    } finally {
      setLoaded(true);
    }
  };
  useEffect(() => { refresh(); }, []);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);

  const filtered = users.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [u.name, u.email || '', u.ip, u.server_name, u.discord_id || '']
      .some((v) => v.toLowerCase().includes(q));
  });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>All Users</h1>
          <p className="muted">
            Everyone who verified through your links.
          </p>
        </div>
        <div className="page-head-actions">
          <span className="download-users">
            <button
              type="button"
              className="btn btn-primary"
              onClick={downloadUsers}
              disabled={downloading || !loaded || users.length === 0}
              title={users.length === 0 ? 'No registered users to download yet.' : 'Download Users.zip with one JSON file per user'}
            >
              {downloading ? 'Preparing…' : 'Download Users'}
            </button>
            {loaded && users.length === 0 && (
              <span className="muted">No users to download yet.</span>
            )}
          </span>
          <input
            className="input search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, IP, server…"
          />
        </div>
      </div>

      {downloadError && <p className="alert alert-error download-error">{downloadError}</p>}

      <section className="panel">
        {error ? (
          <ErrorBox message={error} onRetry={refresh} />
        ) : !loaded ? (
          <div className="empty"><p className="muted">Loading…</p></div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <p>{users.length === 0 ? 'No verified users yet.' : 'No users match your search.'}</p>
            {users.length === 0 && <p className="muted">Share a verification link to get started.</p>}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>User</th><th>Discord ID</th><th>Email</th><th>IP address</th>
                  <th>Server</th><th>Consent</th><th>Verified</th><th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <span className="user-cell">
                        <span className="avatar">{initials(u.name)}</span>
                        <span className="strong">{u.name}</span>
                        {u.duplicate_ip && <span className="pill pill-warn" title="Another account verified from this IP address">Duplicate IP</span>}
                      </span>
                    </td>
                    <td className="mono">{u.discord_id || <span className="muted">—</span>}</td>
                    <td>{u.email_shared ? u.email : <span className="muted">Not shared</span>}</td>
                    <td className="mono">{u.ip}</td>
                    <td>{u.server_name}</td>
                    <td>
                      {u.consent === 'agreed' && <span className="pill pill-active">Agreed</span>}
                      {u.consent === 'declined' && <span className="pill pill-disabled">Declined</span>}
                      {u.consent === 'not_requested' && <span className="pill pill-expired">Not requested</span>}
                    </td>
                    <td className="muted">{fmtDate(u.verified_at)}</td>
                    <td><button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(u)}>Details</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="User details">
            <div className="panel-head">
              <h2>{selected.name}</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>Close</button>
            </div>
            <pre className="json">{JSON.stringify(publicRecord(selected), null, 2)}</pre>
            <CopyButton text={JSON.stringify(publicRecord(selected), null, 2)} label="Copy JSON" />
          </div>
        </div>
      )}
    </>
  );
}

/* ----------------------------- verify page ---------------------------- */

function VerifyPage({ token, authError = '' }) {
  const [link, setLink] = useState(null);
  const [linkLoaded, setLinkLoaded] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [reload, setReload] = useState(0);
  const [discordId, setDiscordId] = useState(null);
  // 'visitor' = this session came from Discord OAuth started on this link;
  // 'existing' = a session already existed before opening the link (likely
  // the owner) and must not be silently replaced.
  const [sessionKind, setSessionKind] = useState(null);
  const [sessionEmail, setSessionEmail] = useState('');
  const [step, setStep] = useState('form'); // form | consent | done
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  // Surface a Discord OAuth callback error instead of silently
  // returning to the form.
  const [error, setError] = useState(authError);
  const [busy, setBusy] = useState(false);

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

  const finish = async (consent) => {
    setBusy(true);
    setError('');
    const ip = await fetchPublicIp();
    const result = await registerVerification({ token, name, email, discord_id: discordId, ip, consent });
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

  const submitForm = (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) { setError('Please enter your name.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Please enter a valid email address.'); return; }
    if (link.request_email) setStep('consent');
    else finish('not_requested');
  };

  const pageStyle = normalizeStyle(link?.style);
  const themed = Boolean(link);
  return (
    <div
      className={themed ? 'verify-wrap verify-themed' : 'verify-wrap'}
      style={themed ? {
        ...styleCssVars(pageStyle),
        backgroundColor: pageStyle.background,
        backgroundImage: pageStyle.background_image_url
          ? `url(${pageStyle.background_image_url})`
          : undefined,
      } : undefined}
    >
      {/* Fixed warning: outside the custom HTML frame, always visible. */}
      <VisitorWarning />
      {themed && (
        <CustomHtmlFrame
          html={pageStyle.custom_html}
          placeholders={{
            server_name: link.server_name,
            title: pageStyle.title || `Verify for ${link.server_name}`,
            description: pageStyle.description || 'Register below to complete your verification.',
          }}
        />
      )}
      <div className="verify-card">
        <a className="brand brand-center" href="#/">
          {themed && pageStyle.logo_url ? (
            <img className="verify-logo" src={pageStyle.logo_url} alt="" />
          ) : (
            <BrandMark variant={themed && pageStyle.preset === 'dark' ? 'light' : 'dark'} large />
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
              <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={() => finish('agreed')}>
                {busy ? 'Verifying…' : 'Agree'}
              </button>
              <button type="button" className="btn btn-secondary btn-block" disabled={busy} onClick={() => finish('declined')}>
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
                  className="btn btn-secondary btn-block"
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
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-block"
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
              <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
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

/* ------------------------------ owner login ----------------------------- */

function OwnerLogin({ authError = '' }) {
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

/* --------------------------------- app -------------------------------- */

function ConfigErrorScreen() {
  return (
    <div className="verify-wrap">
      <div className="verify-card">
        <div className="verify-body center">
          <h1>Verify is not configured</h1>
          <p className="alert alert-error">{SUPABASE_CONFIG_ERROR}</p>
          <p className="muted">
            Links and users are stored in Supabase. Without this configuration
            the site cannot store anything, so it will not pretend to work.
          </p>
        </div>
      </div>
      <p className="verify-foot muted">Protected by Verify</p>
    </div>
  );
}

export default function App() {
  const route = useRoute();
  const [ownerUser, setOwnerUser] = useState(undefined);
  const [authError, setAuthError] = useState('');
  // Read (and strip) any Supabase/Discord callback error from the URL
  // once, so a failed Discord login shows its real reason.
  const [callbackError] = useState(() => consumeAuthCallbackError());

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    return subscribeOwnerAuth((user, error) => {
      if (error) setAuthError(error.message || 'Could not check your session.');
      setOwnerUser(user || null);
      if (user) {
        // Visitor returning from Discord OAuth: restore the pending verify link.
        const pending = sessionStorage.getItem(PENDING_TOKEN_KEY);
        if (pending && !window.location.hash.startsWith('#/verify/')) {
          window.location.hash = `#/verify/${pending}`;
        }
      }
    });
  }, []);

  // Signed-in owners who open the login page go straight to the dashboard.
  useEffect(() => {
    if (route.page === 'login' && ownerUser) window.location.hash = '#/dashboard';
  }, [route.page, ownerUser]);

  // Production without Supabase env: clear error, never a fake local site.
  if (needsSupabaseConfig) return <ConfigErrorScreen />;

  if (route.page === 'verify') return <VerifyPage token={route.token} authError={callbackError} />;

  // Public landing page at the root; no login required to view it.
  if (route.page === 'landing') {
    return (
      <Landing
        signedIn={Boolean(ownerUser) || !isSupabaseConfigured}
        authError={callbackError}
      />
    );
  }

  // Login is mandatory for Dashboard / Create Link / All Users whenever
  // Supabase is configured (always, in production).
  if (isSupabaseConfigured && ownerUser === undefined) {
    return (
      <div className="verify-wrap">
        <div className="verify-card">
          <div className="verify-body center">
            <p className="muted">Loading…</p>
          </div>
        </div>
      </div>
    );
  }

  if (isSupabaseConfigured && !ownerUser) {
    return (
      <>
        {authError && (
          <div className="verify-wrap" style={{ paddingBottom: 0 }}>
            <p className="alert alert-error">{authError}</p>
          </div>
        )}
        <OwnerLogin authError={callbackError} />
      </>
    );
  }

  // Login route with a session (or local dev fallback): dashboard.
  const page = GATED_PAGES.includes(route.page) ? route.page : 'dashboard';

  return (
    <Shell
      page={page}
      onSignOut={isSupabaseConfigured ? async () => {
        sessionStorage.removeItem(VISITOR_TOKEN_KEY);
        sessionStorage.removeItem(PENDING_TOKEN_KEY);
        try {
          await signOutOwner();
          window.location.hash = '#/';
        } catch (e) { window.alert(e?.message || 'Sign out failed.'); }
      } : undefined}
    >
      {page === 'dashboard' && <Dashboard />}
      {page === 'create' && <CreateLink />}
      {page === 'users' && <AllUsers />}
    </Shell>
  );
}
