import { useMemo, useRef, useState } from 'react';
import {
  AVAILABLE_LANGUAGES,
  LANGUAGES,
  PLAN,
  STRENGTHS,
  UPDATES,
  detectLanguage,
  formatBytes,
  formatDate,
  languageLabel,
  timeAgo,
} from './data.js';
import {
  Card,
  CountUp,
  Icon,
  PreviewBadge,
  ProgressBar,
  SectionHead,
  StatusPill,
  Toggle,
} from './shared.jsx';
import { InternalLink } from '../components/ui.jsx';

/* ================= Dashboard (إحصائيات) ================= */

export function OverviewSection({ ctx }) {
  const { files, navigate, settings, displayName, planInfo } = ctx;
  const plan = planInfo || PLAN;
  const [range, setRange] = useState(30);

  const stats = useMemo(() => {
    const now = new Date();
    const thisMonth = files.filter((file) => {
      const date = new Date(file.protectedAt);
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    });
    const success = files.filter((file) => file.status === 'protected').length;
    const failed = files.filter((file) => file.status === 'failed').length;
    const totalBytes = files.reduce((sum, file) => sum + file.sizeBytes, 0);
    const byLanguage = AVAILABLE_LANGUAGES.map((lang) => ({
      ...lang,
      count: files.filter((file) => file.language === lang.id).length,
    })).sort((a, b) => b.count - a.count);

    const days = [];
    for (let i = range - 1; i >= 0; i -= 1) {
      const day = new Date(now.getTime() - i * 86400000);
      const count = files.filter((file) => {
        const date = new Date(file.protectedAt);
        return (
          date.getDate() === day.getDate() &&
          date.getMonth() === day.getMonth() &&
          date.getFullYear() === day.getFullYear()
        );
      }).length;
      days.push({ label: day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), count });
    }
    return { thisMonth, success, failed, totalBytes, byLanguage, days };
  }, [files, range]);

  const maxDay = Math.max(1, ...stats.days.map((day) => day.count));
  const successRate = files.length ? (stats.success / files.length) * 100 : 0;
  const usagePercent = Math.min(100, (stats.thisMonth.length / plan.monthlyLimit) * 100);

  const statCards = [
    { icon: 'protection', label: 'Files protected', value: files.length, suffix: '', hint: 'All time' },
    { icon: 'chart', label: 'This month', value: stats.thisMonth.length, suffix: '', hint: `of ${plan.monthlyLimit} on ${plan.name}` },
    { icon: 'check', label: 'Success rate', value: successRate, suffix: '%', decimals: 0, hint: `${stats.failed} failed builds` },
    { icon: 'layers', label: 'Protected size', value: stats.totalBytes / (1024 * 1024), suffix: ' MB', decimals: 1, hint: 'Total source size' },
  ];

  return (
    <>
      <SectionHead
        muted="Welcome back,"
        strong={`${displayName || settings.displayName || 'Zeox User'}.`}
        sub="Your protection activity at a glance."
      >
        <InternalLink to="/dashboard/protection" navigate={navigate} className="btn btn-dark btn-small dash-cta">
          <Icon name="zap" className="dash-icon dash-icon-sm" /> Protect a file
        </InternalLink>
      </SectionHead>

      <div className="stat-grid">
        {statCards.map((stat, index) => (
          <Card key={stat.label} index={index + 1} className="stat-card">
            <span className="stat-icon">
              <Icon name={stat.icon} />
            </span>
            <span className="stat-value">
              <CountUp value={stat.value} suffix={stat.suffix} decimals={stat.decimals || 0} />
            </span>
            <span className="stat-label">{stat.label}</span>
            <span className="stat-hint">{stat.hint}</span>
          </Card>
        ))}
      </div>

      {files.length === 0 ? (
        <Card index={5} className="empty-card">
          <span className="empty-icon">
            <Icon name="file" />
          </span>
          <h2>No protected files yet</h2>
          <p>Protect your first Luau or Lua file — it will appear here with your real activity and usage.</p>
          <InternalLink to="/dashboard/protection" navigate={navigate} className="btn btn-dark btn-small">
            Protect a file
          </InternalLink>
        </Card>
      ) : null}

      <div className="dash-grid-2">
        <Card index={5} className="chart-card">
          <div className="card-head">
            <h2>Activity</h2>
            <div className="segmented" role="group" aria-label="Activity range">
              {[7, 30].map((days) => (
                <button
                  key={days}
                  type="button"
                  className={range === days ? 'segmented-active' : ''}
                  aria-pressed={range === days}
                  onClick={() => setRange(days)}
                >
                  {days}d
                </button>
              ))}
            </div>
          </div>
          <div className="bar-chart" role="img" aria-label={`Files protected per day, last ${range} days`}>
            {stats.days.map((day, index) => (
              <div className="bar-col" key={`${day.label}-${index}`} title={`${day.label}: ${day.count}`}>
                <span
                  className="bar"
                  style={{ '--h': day.count / maxDay, '--i': index }}
                />
              </div>
            ))}
          </div>
          <p className="card-foot">
            {stats.days.reduce((sum, day) => sum + day.count, 0)} files in the last {range} days
          </p>
        </Card>

        <Card index={6}>
          <div className="card-head">
            <h2>Plan usage</h2>
            <span className="chip chip-static">{plan.name} plan</span>
          </div>
          <p className="usage-line">
            <strong>
              <CountUp value={stats.thisMonth.length} />
            </strong>{' '}
            / {plan.monthlyLimit} files this month
          </p>
          <ProgressBar percent={usagePercent} label="Monthly plan usage" />
          <p className="card-foot">Up to {plan.maxFileMb} MB per file on the {plan.name} plan.</p>
          <InternalLink to="/dashboard/billing" navigate={navigate} className="text-link">
            View plans →
          </InternalLink>

          <h3 className="mini-title">Languages</h3>
          <ul className="lang-list">
            {stats.byLanguage.map((lang) => (
              <li key={lang.id}>
                <span>{lang.label}</span>
                <ProgressBar
                  percent={files.length ? (lang.count / files.length) * 100 : 0}
                  label={`${lang.label} share`}
                />
                <span className="lang-count">{lang.count}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card index={7}>
        <div className="card-head">
          <h2>Recent activity</h2>
          <InternalLink to="/dashboard/latest" navigate={navigate} className="text-link">
            View all →
          </InternalLink>
        </div>
        {files.length === 0 ? (
          <p className="card-text">Nothing here yet — your protected files will show up here.</p>
        ) : (
        <ul className="file-rows">
          {files.slice(0, 5).map((file) => (
            <li key={file.id}>
              <span className="file-icon">
                <Icon name="file" />
              </span>
              <span className="file-main">
                <span className="file-name">{file.name}</span>
                <span className="file-meta">
                  {languageLabel(file.language)} · {file.strength} · {timeAgo(file.protectedAt)}
                </span>
              </span>
              <StatusPill status={file.status} />
            </li>
          ))}
        </ul>
        )}
      </Card>
    </>
  );
}

/* ================= Settings ================= */

export function SettingsSection({ ctx }) {
  const { settings, saveSettings, resetSettings, theme, setTheme, user } = ctx;
  const [draft, setDraft] = useState(settings);
  const [saved, setSaved] = useState(false);

  const set = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setSaved(false);
  };

  const handleSave = (event) => {
    event.preventDefault();
    saveSettings(draft);
    setSaved(true);
  };

  const handleReset = () => {
    const defaults = resetSettings();
    setDraft(defaults);
    setSaved(false);
  };

  return (
    <>
      <SectionHead
        muted="Your"
        strong="Settings."
        sub="Saved to your account and applied instantly — on every device."
      />
      <form onSubmit={handleSave} className="dash-stack">
        <Card index={1}>
          <div className="card-head">
            <h2>Profile</h2>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="set-name">Display name</label>
              <input
                id="set-name"
                type="text"
                value={draft.displayName}
                maxLength={40}
                onChange={(event) => set('displayName', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="set-email">Email</label>
              <input
                id="set-email"
                type="email"
                value={user?.email || ''}
                placeholder="Connect Supabase to show your email"
                disabled
              />
            </div>
          </div>
        </Card>

        <Card index={2}>
          <div className="card-head">
            <h2>Protection defaults</h2>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="set-language">Default language</label>
              <select
                id="set-language"
                value={draft.defaultLanguage}
                onChange={(event) => set('defaultLanguage', event.target.value)}
              >
                {AVAILABLE_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.label} ({lang.ext})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="set-strength">Default strength</label>
              <select
                id="set-strength"
                value={draft.defaultStrength}
                onChange={(event) => set('defaultStrength', event.target.value)}
              >
                {STRENGTHS.map((strength) => (
                  <option key={strength} value={strength}>
                    {strength}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="set-theme">Theme</label>
              <select
                id="set-theme"
                value={theme}
                onChange={(event) => { setTheme(event.target.value); set('theme', event.target.value); }}
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>
          </div>
          <div className="toggle-list">
            <Toggle
              label="Auto-download after protection"
              description="Download the protected file as soon as a build finishes."
              checked={draft.autoDownload}
              onChange={(value) => set('autoDownload', value)}
            />
            <Toggle
              label="Confirm before deleting"
              description="Ask before removing files or API keys."
              checked={draft.confirmDelete}
              onChange={(value) => set('confirmDelete', value)}
            />
          </div>
        </Card>

        <Card index={3}>
          <div className="card-head">
            <h2>Notifications</h2>
          </div>
          <div className="toggle-list">
            <Toggle
              label="Build notifications"
              description="Notify me when a protection build finishes or fails."
              checked={draft.notifications}
              onChange={(value) => set('notifications', value)}
            />
            <Toggle
              label="Email reports"
              description="Weekly summary of protected files by email."
              checked={draft.emailReports}
              onChange={(value) => set('emailReports', value)}
            />
          </div>
        </Card>

        <Card index={4}>
          <div className="card-head">
            <h2>Account &amp; password</h2>
          </div>
          <p className="card-text">
            Your account is secured by Supabase Auth. To change your password, sign out and
            use Forgot password on the login page — we will email you a reset link.
          </p>
          <button type="button" className="btn btn-light btn-small" disabled>
            Managed by Supabase Auth
          </button>
        </Card>

        <div className="form-actions anim-card" style={{ '--i': 5 }}>
          <button type="submit" className="btn btn-dark btn-small dash-cta">
            Save settings
          </button>
          <button type="button" className="btn btn-light btn-small" onClick={handleReset}>
            Reset defaults
          </button>
          <span className="save-status" role="status" aria-live="polite">
            {saved ? '✓ Saved — applied instantly.' : ''}
          </span>
        </div>
      </form>
    </>
  );
}

/* ================= Protection ================= */

const PROTECTION_OPTIONS = [
  { id: 'antiTamper', label: 'Anti-Tamper', desc: 'Integrity checks that stop dumpers and hooks.' },
  { id: 'vm', label: 'VM Virtualization', desc: 'Compile your code into a custom virtual machine.' },
  { id: 'encryptStrings', label: 'String Encryption', desc: 'Per-string keystream encryption for constants.' },
  { id: 'randomVm', label: 'Random VM Build', desc: 'Unique opcode map for every build.' },
];

export function ProtectionSection({ ctx }) {
  const { settings, planInfo, protectFile, refreshFiles } = ctx;
  const plan = planInfo || PLAN;
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState(settings.defaultLanguage);
  const [strength, setStrength] = useState(settings.defaultStrength);
  const [options, setOptions] = useState({
    antiTamper: true,
    vm: true,
    encryptStrings: true,
    randomVm: false,
  });
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  const pickFile = (picked) => {
    if (!picked) return;
    const detected = detectLanguage(picked.name);
    if (!detected) {
      setFile(null);
      setNotice({
        type: 'error',
        text: `Unsupported file type: "${picked.name}". Zeox currently protects Luau (.luau) and Lua (.lua) files. LuaJIT is coming soon.`,
      });
      return;
    }
    setFile(picked);
    setNotice(null);
    setLanguage(detected);
  };

  const handleProtect = async () => {
    if (!file) {
      setNotice({ type: 'error', text: 'Choose a file first, then press Protect.' });
      inputRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setNotice(null);
    try {
      // رفع حقيقي للمخزن الخاص + صف queued — المحرك يعالجه لاحقًا (لا نتيجة مزيفة)
      await protectFile({ file, language, strength, options });
      await refreshFiles();
      setNotice({
        type: 'success',
        text: `Queued — "${file.name}" (${languageLabel(language)}, ${strength}) uploaded and waiting for the protection engine. Track it in Latest.`,
      });
      setFile(null);
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Upload failed. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const outputName = file ? file.name.replace(/(\.[^.]+)$/, '.zeox$1') : '—';

  return (
    <>
      <SectionHead
        muted="Protect"
        strong="Your Files."
        sub="Drop a file, choose language and strength. The engine connects via api.zeox.xyz."
      />
      <div className="dash-grid-2 dash-grid-protect">
        <Card index={1}>
          <div
            className={`dropzone${dragging ? ' dropzone-dragging' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              pickFile(event.dataTransfer.files?.[0]);
            }}
          >
            <span className="dropzone-icon">
              <Icon name="upload" />
            </span>
            {file ? (
              <>
                <p className="dropzone-title">{file.name}</p>
                <p className="dropzone-sub">
                  {formatBytes(file.size)} · detected {languageLabel(detectLanguage(file.name) || language)}
                </p>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setFile(null);
                    setNotice(null);
                  }}
                >
                  Remove file
                </button>
              </>
            ) : (
              <>
                <p className="dropzone-title">Drag &amp; drop your file</p>
                <p className="dropzone-sub">
                  Luau (.luau) or Lua (.lua) — up to {plan.maxFileMb} MB on {plan.name}. LuaJIT is coming soon.
                </p>
                <button
                  type="button"
                  className="btn btn-dark btn-small"
                  onClick={() => inputRef.current?.click()}
                >
                  Browse files
                </button>
              </>
            )}
            <input
              ref={inputRef}
              type="file"
              className="visually-hidden"
              accept=".lua,.luau"
              aria-label="Choose a file to protect"
              onChange={(event) => pickFile(event.target.files?.[0])}
            />
          </div>

          <h3 className="mini-title">Language</h3>
          <div className="chip-row" role="group" aria-label="Language">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.id}
                type="button"
                className={`chip${language === lang.id ? ' chip-active' : ''}${lang.comingSoon ? ' chip-soon' : ''}`}
                aria-pressed={language === lang.id}
                disabled={lang.comingSoon}
                title={lang.comingSoon ? `${lang.label} is coming soon` : undefined}
                onClick={() => setLanguage(lang.id)}
              >
                {lang.label} <span className="chip-ext">{lang.ext}</span>
                {lang.comingSoon ? <span className="chip-soon-badge">Coming Soon</span> : null}
              </button>
            ))}
          </div>

          <h3 className="mini-title">Strength</h3>
          <div className="chip-row" role="group" aria-label="Strength">
            {STRENGTHS.map((level) => (
              <button
                key={level}
                type="button"
                className={`chip${strength === level ? ' chip-active' : ''}`}
                aria-pressed={strength === level}
                onClick={() => setStrength(level)}
              >
                {level}
              </button>
            ))}
          </div>
        </Card>

        <div className="dash-stack">
          <Card index={2}>
            <div className="card-head">
              <h2>Options</h2>
            </div>
            <div className="toggle-list">
              {PROTECTION_OPTIONS.map((option) => (
                <Toggle
                  key={option.id}
                  label={option.label}
                  description={option.desc}
                  checked={options[option.id]}
                  onChange={(value) =>
                    setOptions((current) => ({ ...current, [option.id]: value }))
                  }
                />
              ))}
            </div>
          </Card>

          <Card index={3}>
            <div className="card-head">
              <h2>Summary</h2>
              <PreviewBadge>Engine offline</PreviewBadge>
            </div>
            <dl className="summary-list">
              <div>
                <dt>File</dt>
                <dd>{file ? file.name : 'No file chosen'}</dd>
              </div>
              <div>
                <dt>Size</dt>
                <dd>{file ? formatBytes(file.size) : '—'}</dd>
              </div>
              <div>
                <dt>Language</dt>
                <dd>{languageLabel(language)}</dd>
              </div>
              <div>
                <dt>Strength</dt>
                <dd>{strength}</dd>
              </div>
              <div>
                <dt>Output</dt>
                <dd>{outputName}</dd>
              </div>
            </dl>
            <button
              type="button"
              className="btn btn-dark btn-auth dash-cta"
              onClick={handleProtect}
              disabled={submitting}
            >
              <Icon name="protection" className="dash-icon dash-icon-sm" /> {submitting ? 'Uploading…' : 'Protect file'}
            </button>
            <p
              className={`auth-status${notice ? ` auth-status-${notice.type}` : ''}`}
              role={notice?.type === 'error' ? 'alert' : 'status'}
              aria-live="polite"
            >
              {notice ? notice.text : ' '}
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}

/* ================= Latest ================= */

export function LatestSection({ ctx }) {
  const { files, settings, navigate, deleteFile, downloadFile: getDownloadUrl, refreshFiles } = ctx;
  const [query, setQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [notice, setNotice] = useState(null);

  const visible = useMemo(() => {
    const filtered = files.filter((file) => {
      if (query && !file.name.toLowerCase().includes(query.toLowerCase())) return false;
      if (languageFilter !== 'all' && file.language !== languageFilter) return false;
      if (statusFilter !== 'all' && file.status !== statusFilter) return false;
      return true;
    });
    const sorted = [...filtered];
    if (sort === 'newest') sorted.sort((a, b) => new Date(b.protectedAt) - new Date(a.protectedAt));
    if (sort === 'oldest') sorted.sort((a, b) => new Date(a.protectedAt) - new Date(b.protectedAt));
    if (sort === 'largest') sorted.sort((a, b) => b.sizeBytes - a.sizeBytes);
    if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    return sorted;
  }, [files, query, languageFilter, statusFilter, sort]);

  const removeFile = async (file) => {
    if (settings.confirmDelete && !window.confirm(`Delete ${file.name}? This also removes its stored file.`)) return;
    try {
      await deleteFile(file);
      await refreshFiles();
      setNotice({ type: 'success', text: `Deleted "${file.name}" — its row and stored copies were removed.` });
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Delete failed. Please try again.' });
    }
  };

  const handleDownload = async (file) => {
    try {
      const url = await getDownloadUrl(file);
      if (!url) {
        setNotice({ type: 'info', text: `No protected output yet for "${file.name}" — it is still queued for the engine.` });
        return;
      }
      window.open(url, '_blank', 'noopener');
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Could not create a download link.' });
    }
  };

  return (
    <>
      <SectionHead
        muted="Latest"
        strong="Protected Files."
        sub="Your most recent protection builds."
      >
        <InternalLink to="/dashboard/protection" navigate={navigate} className="btn btn-dark btn-small dash-cta">
          <Icon name="zap" className="dash-icon dash-icon-sm" /> Protect a file
        </InternalLink>
      </SectionHead>

      <Card index={1} className="toolbar-card">
        <div className="toolbar">
          <label className="search-box">
            <Icon name="search" className="dash-icon dash-icon-sm" />
            <input
              type="search"
              placeholder="Search files…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search files"
            />
          </label>
          <select
            value={languageFilter}
            onChange={(event) => setLanguageFilter(event.target.value)}
            aria-label="Filter by language"
          >
            <option value="all">All languages</option>
            {AVAILABLE_LANGUAGES.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.label}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="protected">Protected</option>
            <option value="queued">Queued</option>
            <option value="processing">Processing</option>
            <option value="failed">Failed</option>
          </select>
          <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort files">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="largest">Largest first</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
        <p className="card-foot">
          Showing {visible.length} of {files.length} files
        </p>
        {notice ? (
          <p className={`auth-status auth-status-${notice.type || 'success'}`} role="status">
            {notice.text}
          </p>
        ) : null}
      </Card>

      {visible.length === 0 ? (
        <Card index={2} className="empty-card">
          <span className="empty-icon">
            <Icon name="file" />
          </span>
          <h2>No files match</h2>
          <p>Try a different search or filter — or protect your first file.</p>
          <InternalLink to="/dashboard/protection" navigate={navigate} className="btn btn-dark btn-small">
            Protect a file
          </InternalLink>
        </Card>
      ) : (
        <div className="file-grid">
          {visible.map((file, index) => (
            <Card key={file.id} index={Math.min(index, 11) + 2} className="file-card">
              <div className="file-card-top">
                <span className="file-icon">
                  <Icon name="file" />
                </span>
                <StatusPill status={file.status} />
              </div>
              <h3 className="file-card-name" title={file.name}>
                {file.name}
              </h3>
              <p className="file-meta">
                {languageLabel(file.language)} · {file.strength} · {formatBytes(file.sizeBytes)}
              </p>
              <p className="file-meta">
                {formatDate(file.protectedAt)} · {timeAgo(file.protectedAt)}
              </p>
              {file.status === 'failed' && file.errorMessage ? (
                <p className="file-meta">{file.errorMessage}</p>
              ) : null}
              <div className="file-card-actions">
                <button
                  type="button"
                  className="btn btn-light btn-small"
                  disabled={!file.outputPath}
                  title={file.outputPath ? 'Download protected file' : 'No output yet — waiting for the protection engine'}
                  onClick={() => handleDownload(file)}
                >
                  <Icon name="download" className="dash-icon dash-icon-sm" /> Download
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn-danger"
                  aria-label={`Delete ${file.name}`}
                  onClick={() => removeFile(file)}
                >
                  <Icon name="trash" className="dash-icon dash-icon-sm" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

/* ================= Updates ================= */

export function UpdatesSection() {
  return (
    <>
      <SectionHead
        muted="Protection"
        strong="Updates."
        sub="What changed in the Zeox protection engine, newest first."
      />
      <div className="timeline">
        {UPDATES.map((update, index) => (
          <Card key={update.version} index={index + 1} className="timeline-card">
            <span className="timeline-dot" aria-hidden="true" />
            <div className="timeline-meta">
              <span className="version-pill">{update.version}</span>
              <span className="tag-pill">{update.tag}</span>
              <time dateTime={update.date}>{formatDate(update.date)}</time>
            </div>
            <h2>{update.title}</h2>
            <ul className="change-list">
              {update.changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}
