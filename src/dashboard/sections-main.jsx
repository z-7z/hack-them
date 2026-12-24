import { useEffect, useMemo, useRef, useState } from 'react';
import { Dropdown, useConfirm } from '../components/controls.jsx';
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

  const queued = files.filter((file) => file.status === 'queued' || file.status === 'processing').length;
  const statCards = [
    { icon: 'protection', label: 'Files protected', value: files.length, suffix: '', hint: 'All time, across all languages', detail: `${stats.success} completed · ${queued} in progress` },
    { icon: 'chart', label: 'This month', value: stats.thisMonth.length, suffix: '', hint: `of ${plan.monthlyLimit} on ${plan.name}`, detail: `${Math.max(0, plan.monthlyLimit - stats.thisMonth.length)} builds remaining` },
    { icon: 'check', label: 'Success rate', value: successRate, suffix: '%', decimals: 0, hint: `${stats.failed} failed builds`, detail: files.length ? `${stats.success} of ${files.length} builds protected` : 'No builds yet' },
    { icon: 'layers', label: 'Protected size', value: stats.totalBytes / (1024 * 1024), suffix: ' MB', decimals: 1, hint: 'Total source size', detail: `Up to ${plan.maxFileMb} MB per file on ${plan.name}` },
  ];

  return (
    <>
      <SectionHead
        muted="Welcome back,"
        strong={`${displayName || settings.displayName || 'Zeox User'}.`}
        sub="Zeno and your Luau, Lua, FiveM and LuaJIT workspace at a glance."
      >
        <InternalLink to="/dashboard/agent" navigate={navigate} className="btn btn-dark btn-small dash-cta">
          <Icon name="agent" className="dash-icon dash-icon-sm" /> Ask Zeno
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
            <span className="stat-detail">{stat.detail}</span>
          </Card>
        ))}
      </div>

      <div className="quick-actions">
        {[
          ['/dashboard/agent', 'agent', 'Ask Zeno', 'Build Luau, Lua, FiveM or LuaJIT scripts'],
          ['/dashboard/protection', 'protection', 'Protection tool', 'Protect a file in any of the four languages'],
          ['/dashboard/latest', 'latest', 'Latest files', 'Search, download or delete your builds'],
          ['/dashboard/api-keys', 'key', 'API keys', 'Automate Zeno and protection from your bot'],
        ].map(([to, icon, title, text], index) => (
          <Card key={to} index={index + 1} className="quick-card">
            <InternalLink to={to} navigate={navigate} className="quick-link">
              <span className="stat-icon"><Icon name={icon} /></span>
              <span><strong>{title}</strong><small>{text}</small></span>
              <span className="quick-arrow" aria-hidden="true">→</span>
            </InternalLink>
          </Card>
        ))}
      </div>

      {files.length === 0 ? (
        <Card index={5} className="empty-card">
          <span className="empty-icon">
            <Icon name="file" />
          </span>
          <h2>No protected files yet</h2>
          <p>Ask Zeno to build your first Luau, Lua, FiveM or LuaJIT script, then protect it with the built-in tool.</p>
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
              <div className="bar-col" key={`${day.label}-${index}`} data-tip={`${day.label}: ${day.count}`}>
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
  const draftRef = useRef(draft);
  const saveTimerRef = useRef(null);

  // مزامنة المسودة مع الإعدادات المحفوظة (تحميل Supabase أو ثيم من الشريط)
  // حتى لا تحفظ المسودة القديمة فوق قيم أحدث
  useEffect(() => {
    draftRef.current = settings;
    setDraft(settings);
  }, [settings]);

  useEffect(() => () => clearTimeout(saveTimerRef.current), []);

  // حفظ تلقائي فور كل تغيير — زر الحفظ لم يعد شرطًا لبقاء الإعداد
  const set = (key, value) => {
    const next = { ...draftRef.current, [key]: value };
    draftRef.current = next;
    setDraft(next);
    if (key === 'displayName') {
      setSaved(false);
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveSettings(draftRef.current);
        setSaved(true);
      }, 700);
    } else {
      saveSettings(next);
      setSaved(true);
    }
  };

  const handleSave = (event) => {
    event.preventDefault();
    clearTimeout(saveTimerRef.current);
    saveSettings({ ...draftRef.current, theme });
    setSaved(true);
  };

  const handleReset = () => {
    clearTimeout(saveTimerRef.current);
    const defaults = resetSettings();
    draftRef.current = defaults;
    setDraft(defaults);
    setSaved(true);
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
              <Dropdown
                id="set-language"
                ariaLabel="Default language"
                value={draft.defaultLanguage}
                onChange={(value) => set('defaultLanguage', value)}
                options={AVAILABLE_LANGUAGES.map((lang) => ({
                  value: lang.id,
                  label: `${lang.label} (${lang.ext})`,
                  desc: lang.id === 'luau' ? 'Roblox & executor runtimes' : 'Plain Lua scripts',
                  icon: lang.ext.replace('.', ''),
                }))}
              />
            </div>
            <div className="field">
              <label htmlFor="set-strength">Default strength</label>
              <Dropdown
                id="set-strength"
                ariaLabel="Default strength"
                value={draft.defaultStrength}
                onChange={(value) => set('defaultStrength', value)}
                options={STRENGTHS.map((strength) => ({
                  value: strength,
                  label: strength,
                  desc: { Maximum: 'VM + Anti-Tamper + encryption', Normal: 'Balanced size and safety', Minimum: 'Smallest output, light protection' }[strength],
                }))}
              />
            </div>
            <div className="field">
              <label htmlFor="set-theme">Theme</label>
              <Dropdown
                id="set-theme"
                ariaLabel="Theme"
                value={theme}
                onChange={(value) => { setTheme(value); draftRef.current = { ...draftRef.current, theme: value }; setDraft(draftRef.current); setSaved(true); }}
                options={[
                  { value: 'light', label: 'Light', desc: 'Bright pixel background' },
                  { value: 'dark', label: 'Dark', desc: 'Easy on the eyes at night' },
                ]}
              />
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
            {saved ? '✓ Saved automatically — applied instantly.' : 'Saving…'}
          </span>
        </div>
      </form>
    </>
  );
}

/* ================= Protection ================= */

const PROTECTION_OPTIONS = [
  { id: 'antiTamper', label: 'Anti-Tamper', desc: 'Integrity canaries and hook detection that stop dumpers, loggers and runtime tampering.' },
  { id: 'vm', label: 'VM Virtualization', desc: 'Compile your code into a custom virtual machine — no readable source is left behind.' },
  { id: 'encryptStrings', label: 'String Encryption', desc: 'Every string constant encrypted with its own keystream; decoded only at runtime.' },
  { id: 'randomVm', label: 'Random VM Build', desc: 'A unique opcode map for every build, so no two outputs share the same VM layout.' },
];

const PROTECTION_PREFS_KEY = 'zeox-protection-prefs';

function loadProtectionPrefs(settings) {
  try {
    const saved = JSON.parse(localStorage.getItem(PROTECTION_PREFS_KEY) || 'null');
    if (saved) {
      return {
        language: LANGUAGES.some((lang) => lang.id === saved.language)
          ? saved.language
          : settings.defaultLanguage,
        strength: STRENGTHS.includes(saved.strength)
          ? saved.strength
          : settings.defaultStrength,
        options: {
          antiTamper: saved.options?.antiTamper !== false,
          vm: saved.options?.vm !== false,
          encryptStrings: saved.options?.encryptStrings !== false,
          randomVm: Boolean(saved.options?.randomVm),
        },
      };
    }
  } catch (e) {}
  return {
    language: settings.defaultLanguage,
    strength: settings.defaultStrength,
    options: { antiTamper: true, vm: true, encryptStrings: true, randomVm: false },
  };
}

export function ProtectionSection({ ctx }) {
  const { settings, planInfo, protectFile, refreshFiles } = ctx;
  const plan = planInfo || PLAN;
  const [file, setFile] = useState(null);
  const [initialPrefs] = useState(() => loadProtectionPrefs(settings));
  const [language, setLanguage] = useState(initialPrefs.language);
  const [strength, setStrength] = useState(initialPrefs.strength);
  const [options, setOptions] = useState(initialPrefs.options);

  // حفظ اختيارات الحماية تلقائيًا فور تغييرها
  useEffect(() => {
    try {
      localStorage.setItem(
        PROTECTION_PREFS_KEY,
        JSON.stringify({ language, strength, options }),
      );
    } catch (e) {}
  }, [language, strength, options]);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  // مرحلة حقيقية من عميل المحرك: uploading | protecting | done | failed
  const [stage, setStage] = useState(null);
  const [result, setResult] = useState(null);
  const [failedRowId, setFailedRowId] = useState(null);
  const inputRef = useRef(null);

  const pickFile = (picked) => {
    if (!picked) return;
    const detected = detectLanguage(picked.name);
    if (!detected) {
      setFile(null);
      setNotice({
        type: 'error',
        text: `Unsupported file type: "${picked.name}". The Protection tool supports Luau (.luau), Lua, FiveM and LuaJIT (.lua) files.`,
      });
      return;
    }
    setFile(picked);
    setNotice(null);
    setResult(null);
    setFailedRowId(null);
    setStage(null);
    setLanguage(detected);
  };

  const downloadResult = (protectedFile) => {
    if (!protectedFile?.outputText) return;
    const url = URL.createObjectURL(
      new Blob([protectedFile.outputText], { type: 'text/plain;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = protectedFile.outputName || 'protected.zeox.lua';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const handleProtect = async () => {
    if (!file || submitting) {
      if (!file) {
        setNotice({ type: 'error', text: 'Choose a file first, then press Protect.' });
        inputRef.current?.focus();
      }
      return;
    }
    setSubmitting(true);
    setNotice(null);
    setResult(null);
    setStage('uploading');
    try {
      // المحرك يُستدعى فعليًا الآن: رفع ثم protecting ثم نتيجة أو فشل صادق.
      // إعادة المحاولة بعد فشل تعيد على الصف نفسه (لا صف ولا عدّ جديد).
      const protectedFile = await protectFile({
        file,
        language,
        strength,
        options,
        onProgress: setStage,
        existing: failedRowId
          ? { id: failedRowId, inputPath: null, outputName: file.name.replace(/(\.[^.]+)$/, '.zeox$1') }
          : null,
      });
      setFailedRowId(null);
      setResult(protectedFile);
      await refreshFiles();
      setNotice({
        type: protectedFile.warning ? 'info' : 'success',
        text:
          `Protected — "${protectedFile.outputName}" (${languageLabel(language)}, ${strength}, ${formatBytes(protectedFile.outputSizeBytes)})` +
          (protectedFile.savedToLatest ? ' saved to Latest.' : '') +
          (protectedFile.warning ? ` ${protectedFile.warning}` : ''),
      });
      if (settings.autoDownload) downloadResult(protectedFile);
    } catch (error) {
      setStage('failed');
      if (error?.fileId) setFailedRowId(error.fileId);
      await refreshFiles().catch(() => {});
      setNotice({
        type: 'error',
        text: `${error.message || 'Protection failed.'} The file is kept here — press Retry to run the engine again.`,
      });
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
        sub="Drop a file, choose language and strength. The Zeox engine protects it now via api.zeox.xyz."
      />
      <ol className="protect-steps" aria-label="Protection steps">
        <li><span>1</span><strong>Upload</strong><small>Luau, Lua, FiveM or LuaJIT</small></li>
        <li><span>2</span><strong>Configure</strong><small>Language, strength &amp; options</small></li>
        <li><span>3</span><strong>Protect &amp; download</strong><small>Result saved in Latest</small></li>
      </ol>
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
                    setResult(null);
                    setFailedRowId(null);
                    setStage(null);
                  }}
                >
                  Remove file
                </button>
              </>
            ) : (
              <>
                <p className="dropzone-title">Drag &amp; drop your file</p>
                <p className="dropzone-sub">
                  Luau, Lua, FiveM or LuaJIT — up to {plan.maxFileMb} MB on {plan.name}.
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
                data-tip={lang.comingSoon ? `${lang.label} is coming soon` : undefined}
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
              <PreviewBadge>api.zeox.xyz</PreviewBadge>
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
                <dt>Options</dt>
                <dd>{Object.entries(options).filter(([, on]) => on).length} of 4 enabled</dd>
              </div>
              <div>
                <dt>Plan limit</dt>
                <dd>{plan.maxFileMb} MB · {plan.name}</dd>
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
              <Icon name="protection" className="dash-icon dash-icon-sm" />{' '}
              {submitting
                ? stage === 'protecting'
                  ? 'Protecting…'
                  : 'Uploading…'
                : stage === 'failed' && file
                  ? 'Retry protection'
                  : 'Protect file'}
            </button>
            {submitting ? (
              <p className="auth-status" role="status" aria-live="polite">
                {stage === 'protecting'
                  ? `Protecting "${file?.name}" on the Zeox engine (${languageLabel(language)}, ${strength})…`
                  : `Uploading "${file?.name}"…`}
              </p>
            ) : (
              <p
                className={`auth-status${notice ? ` auth-status-${notice.type}` : ''}`}
                role={notice?.type === 'error' ? 'alert' : 'status'}
                aria-live="polite"
              >
                {notice ? notice.text : ' '}
              </p>
            )}
            {result?.outputText ? (
              <button
                type="button"
                className="btn btn-light btn-small dash-cta"
                onClick={() => downloadResult(result)}
              >
                <Icon name="download" className="dash-icon dash-icon-sm" /> Download {result.outputName}
              </button>
            ) : null}
          </Card>
        </div>
      </div>
    </>
  );
}

/* ================= Latest ================= */

export function LatestSection({ ctx }) {
  const { files, settings, navigate, deleteFile, downloadFile: getDownloadUrl, refreshFiles, retryFile } = ctx;
  const [confirmElement, askConfirm] = useConfirm();
  const [query, setQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [notice, setNotice] = useState(null);
  const [retryingId, setRetryingId] = useState(null);
  const [retryStage, setRetryStage] = useState(null);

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
    if (settings.confirmDelete && !(await askConfirm({ title: 'Delete file?', body: `Delete ${file.name}? This also removes its stored file.`, confirmLabel: 'Delete' }))) return;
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
        setNotice({
          type: 'info',
          text:
            file.status === 'failed'
              ? `No output for "${file.name}" — protection failed${file.errorMessage ? `: ${file.errorMessage}` : ''}. Press Retry to run the engine again.`
              : `No protected output yet for "${file.name}". Press Retry to run the engine now.`,
        });
        return;
      }
      const link = document.createElement('a');
      link.href = url;
      link.download = file.outputName || '';
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Could not create a download link.' });
    }
  };

  const handleRetry = async (file) => {
    if (retryingId) return;
    setRetryingId(file.id);
    setRetryStage('uploading');
    setNotice(null);
    try {
      const protectedFile = await retryFile({ file, onProgress: setRetryStage });
      await refreshFiles();
      setNotice({
        type: protectedFile.warning ? 'info' : 'success',
        text:
          `Protected — "${protectedFile.outputName}" (${formatBytes(protectedFile.outputSizeBytes)})` +
          (protectedFile.savedToLatest ? ' saved to Latest. Download is ready.' : '') +
          (protectedFile.warning ? ` ${protectedFile.warning}` : ''),
      });
    } catch (error) {
      await refreshFiles().catch(() => {});
      setNotice({
        type: 'error',
        text: `${error.message || 'Protection failed.'} Press Retry to try again.`,
      });
    } finally {
      setRetryingId(null);
      setRetryStage(null);
    }
  };

  return (
    <>
      <SectionHead
        muted="Latest"
        strong="Protected Files."
        sub="Your most recent protection builds."
      >
        <InternalLink to="/dashboard/agent" navigate={navigate} className="btn btn-dark btn-small dash-cta">
          <Icon name="agent" className="dash-icon dash-icon-sm" /> Ask Zeno
        </InternalLink>
      </SectionHead>
      {confirmElement}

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
          <Dropdown
            ariaLabel="Filter by language"
            value={languageFilter}
            onChange={setLanguageFilter}
            options={[
              { value: 'all', label: 'All languages', desc: 'Luau, Lua, FiveM and LuaJIT together' },
              ...AVAILABLE_LANGUAGES.map((lang) => ({ value: lang.id, label: lang.label, desc: `${lang.ext} files only`, icon: lang.ext.replace('.', '') })),
            ]}
          />
          <Dropdown
            ariaLabel="Filter by status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'protected', label: 'Protected', desc: 'Build finished, ready to download' },
              { value: 'queued', label: 'Queued', desc: 'Not run yet — Retry runs the engine' },
              { value: 'processing', label: 'Processing', desc: 'Engine is working now' },
              { value: 'failed', label: 'Failed', desc: 'Build did not complete' },
            ]}
          />
          <Dropdown
            ariaLabel="Sort files"
            value={sort}
            onChange={setSort}
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'oldest', label: 'Oldest first' },
              { value: 'largest', label: 'Largest first' },
              { value: 'name', label: 'Name A–Z' },
            ]}
          />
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
              <h3 className="file-card-name">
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
                {file.outputPath ? (
                  <button
                    type="button"
                    className="btn btn-light btn-small"
                    data-tip="Download protected file"
                    onClick={() => handleDownload(file)}
                  >
                    <Icon name="download" className="dash-icon dash-icon-sm" /> Download
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-dark btn-small"
                    disabled={retryingId === file.id}
                    data-tip="Run the protection engine on the stored original"
                    onClick={() => handleRetry(file)}
                  >
                    <Icon name="protection" className="dash-icon dash-icon-sm" />{' '}
                    {retryingId === file.id
                      ? retryStage === 'protecting'
                        ? 'Protecting…'
                        : 'Uploading…'
                      : 'Retry protection'}
                  </button>
                )}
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
