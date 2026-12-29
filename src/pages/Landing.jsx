import { SITE_ADMINS_LABEL } from '../admins.js';
import { BrandMark, initials } from '../components/ui.jsx';
import { PlanCards } from '../components/PlanCards.jsx';

/* Public landing page (root). App routes stay login-gated. */

const PREVIEW_ROWS = [
  { name: 'alex', email: 'alex@example.com', ip: '203.0.113.7', consent: 'Agreed', pill: 'pill-active' },
  { name: 'sara', email: 'Not shared', ip: '198.51.100.4', consent: 'Declined', pill: 'pill-disabled' },
  { name: 'omar', email: 'omar@example.com', ip: '203.0.113.7', consent: 'Agreed', pill: 'pill-active', duplicate: true },
];

export function Landing({ signedIn, authError = '' }) {
  const primaryHref = signedIn ? '#/dashboard' : '#/register';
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
          <button type="button" className="landing-nav-link" onClick={() => scrollTo('pricing')}>Pricing</button>
        </nav>
        <div className="landing-nav-actions">
          {signedIn ? (
            <a className="btn btn-primary btn-sm" href="#/dashboard">Open Dashboard</a>
          ) : (
            <>
              <a className="btn btn-ghost btn-sm" href="#/login">Sign in</a>
              <a className="btn btn-primary btn-sm" href="#/register">Register</a>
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
              <h3>Custom Link Style <span className="pill">Premium</span></h3>
              <p>Colors, logo, background, custom texts, and full-page sandboxed HTML/CSS per link — with a fixed visitor warning that custom code cannot hide.</p>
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

        <section id="pricing" className="landing-section">
          <h2>Pricing</h2>
          <p className="muted landing-section-sub">
            Start free with the default link style. Premium unlocks Custom
            Link Style for your own links.
          </p>
          <PlanCards signedIn={signedIn} />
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
        {!signedIn && <a className="text-link" href="#/register">Register</a>}
      </footer>
    </div>
  );
}
