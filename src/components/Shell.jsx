import { SITE_ADMINS_LABEL } from '../admins.js';
import { BrandMark } from './ui.jsx';

/* Owner dashboard shell: sidebar (desktop) + bottom nav (mobile). */

const NAV = [
  { page: 'dashboard', label: 'Dashboard', href: '#/dashboard' },
  { page: 'create', label: 'Create Link', href: '#/create' },
  { page: 'users', label: 'All Users', href: '#/users' },
];

export function Shell({ page, children, onSignOut }) {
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
