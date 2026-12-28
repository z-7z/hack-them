import { useEffect, useState } from 'react';
import { deleteLink, linkStatus, listLinks, listUsers, setLinkDisabled, stats } from '../data.js';
import { verifyLinkUrl } from '../config.js';
import { CopyButton, ErrorBox, fmtDate, initials, StatusPill } from '../components/ui.jsx';
import { CustomizeLinkModal } from '../components/StyleEditor.jsx';

/* Owner dashboard: stats + link list with Customize. */

export function Dashboard({ subscription = null }) {
  const premium = Boolean(subscription?.isPremium);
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
                      {premium ? (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCustomizing(link)}>
                          Customize
                        </button>
                      ) : (
                        <a className="btn btn-ghost btn-sm" href="#/subscription">
                          Customize (Premium)
                        </a>
                      )}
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
