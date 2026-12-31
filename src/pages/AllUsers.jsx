import { useEffect, useState } from 'react';
import { getMyLinkVisits, listMyBotVerifications, listUsers } from '../data.js';
import { buildUsersZip } from '../users-export.js';
import { CopyButton, ErrorBox, fmtDate, initials } from '../components/ui.jsx';

/* All Users page: owner-scoped verified users + Download Users zip. */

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

export function AllUsers() {
  const [users, setUsers] = useState([]);
  const [botUsers, setBotUsers] = useState([]);
  const [botError, setBotError] = useState('');
  const [visits, setVisits] = useState([]);
  const [visitsError, setVisitsError] = useState('');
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
      try {
        setBotUsers(await listMyBotVerifications());
        setBotError('');
      } catch (e) {
        setBotUsers([]);
        setBotError(e?.message || 'Could not load bot verifications.');
      }
      try {
        setVisits(await getMyLinkVisits());
        setVisitsError('');
      } catch (e) {
        setVisits([]);
        setVisitsError(e?.message || 'Could not load link visits.');
      }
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

      {loaded && (
        <section className="panel">
          <div className="panel-head">
            <h2>Link visits</h2>
            <span className="muted">IP addresses recorded when your verification links were opened.</span>
          </div>
          {visitsError ? (
            <p className="alert alert-error">{visitsError}</p>
          ) : visits.length === 0 ? (
            <div className="empty">
              <p>No link visits recorded yet.</p>
              <p className="muted">Open one of your verification links and its IP will appear here.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Server</th><th>IP address</th><th>First seen</th><th>Last seen</th><th>Visits</th></tr>
                </thead>
                <tbody>
                  {visits.map((v) => (
                    <tr key={v.id}>
                      <td>{v.server_name}</td>
                      <td className="mono">{v.ip}</td>
                      <td className="muted">{fmtDate(v.first_seen_at)}</td>
                      <td className="muted">{fmtDate(v.last_seen_at)}</td>
                      <td>{v.visits}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {loaded && (
        <section className="panel">
          <div className="panel-head">
            <h2>Bot verifications</h2>
            <span className="muted">Alt-account checks from the ZigZag bot. Visible only to the server owner account and mrd.dev; emails and IPs are stored like regular verifications, and the alt-detection hash is never shown.</span>
          </div>
          {botError ? (
            <p className="alert alert-error">{botError}</p>
          ) : botUsers.length === 0 ? (
            <div className="empty">
              <p>No bot verifications for this account yet.</p>
              <p className="muted">Rows appear here only for the Discord account that owns the server the member verified in, and for mrd.dev. If you just verified, wait a few seconds and refresh; if it stays empty, run .verify status in Discord.</p>
            </div>
          ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Discord ID</th><th>Email</th><th>IP address</th>
                  <th>Server</th><th>Verify channel</th><th>Consent</th>
                  <th>Status</th><th>Verified</th><th>Role granted</th><th>Notified</th><th />
                </tr>
              </thead>
              <tbody>
                {botUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="mono">{u.discord_id}</td>
                    <td>{u.email ? u.email : <span className="muted">Not shared</span>}</td>
                    <td className="mono">{u.ip || <span className="muted" title="Stored before raw-IP collection began; only a salted hash exists for this row">Hash only</span>}</td>
                    <td>{u.guild_name || u.guild_id}</td>
                    <td className="mono">{u.channel_id || <span className="muted">—</span>}</td>
                    <td><span className="pill pill-active">Agreed (auto)</span></td>
                    <td>
                      {u.status === 'verified'
                        ? <span className="pill pill-active">Verified</span>
                        : <span className="pill pill-warn">Duplicate IP — review</span>}
                    </td>
                    <td className="muted">{u.completed_at ? fmtDate(u.completed_at) : '—'}</td>
                    <td className="muted">{u.role_granted_at ? fmtDate(u.role_granted_at) : '—'}</td>
                    <td className="muted">{u.notified_at ? fmtDate(u.notified_at) : '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setSelected({
                          id: u.id,
                          name: null,
                          discord_id: u.discord_id,
                          email_shared: !!u.email,
                          email: u.email || null,
                          consent: 'agreed',
                          ip: u.ip || 'Hash only (raw IP never stored)',
                          server_name: u.guild_name || u.guild_id,
                          duplicate_ip: u.status === 'duplicate',
                          verified_at: u.completed_at,
                        })}
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </section>
      )}

      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="User details">
            <div className="panel-head">
              <h2>{selected.name || selected.discord_id || 'User details'}</h2>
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
