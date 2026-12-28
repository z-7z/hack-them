import { SITE_ADMINS_LABEL } from '../admins.js';
import { BrandMark } from './ui.jsx';
import { PlanBadge } from './PlanCards.jsx';

/* Owner dashboard shell: sidebar (desktop) + bottom nav (mobile). */

const NAV = [
  { page: 'dashboard', label: 'Dashboard', href: '#/dashboard' },
  { page: 'create', label: 'Create Link', href: '#/create' },
  { page: 'custom-auth', label: 'Custom Auth', href: '#/custom-auth' },
  { page: 'users', label: 'All Users', href: '#/users' },
  { page: 'subscription', label: 'Subscription', href: '#/subscription' },
];

export function Shell({ page, children, onSignOut, subscription = null }) {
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
          <p className="sidebar-plan">
            <span>Your plan</span>
            <PlanBadge subscription={subscription} />
          </p>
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
          <PlanBadge subscription={subscription} />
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
