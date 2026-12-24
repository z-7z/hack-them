import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PLAN, SETTINGS_KEY, DEFAULT_SETTINGS, loadSettings, planInfoFor } from './data.js';
import { Icon } from './shared.jsx';
import {
  LatestSection,
  OverviewSection,
  ProtectionSection,
  SettingsSection,
  UpdatesSection,
} from './sections-main.jsx';
import {
  AboutSection,
  AgentSection,
  ApiKeysSection,
  BillingSection,
  DocsSection,
  SupportSection,
} from './sections-extra.jsx';
import { Brand, DiscordIcon, InternalLink, ThemeToggle } from '../components/ui.jsx';
import { ZeoxLogo } from '../components/Logo.jsx';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import {
  fetchUserFiles,
  fetchUserSettings,
  saveUserSettings,
  uploadProtection,
  deleteUserFile,
  getProtectedDownloadUrl,
} from '../lib/zeoxApi.js';

// ترتيب الشريط الجانبي كما طلبه المستخدم، مع تابات مقترحة في الأخير
export const SECTIONS = [
  { groupStart: 'Overview', id: 'dashboard', label: 'Dashboard', icon: 'dashboard', path: '/dashboard' },
  { id: 'settings', label: 'Settings', icon: 'settings', path: '/dashboard/settings' },
  { divider: true, group: 'Protection' },
  { id: 'protection', label: 'Protection', icon: 'protection', path: '/dashboard/protection' },
  { id: 'latest', label: 'Latest', icon: 'latest', path: '/dashboard/latest' },
  { id: 'updates', label: 'Updates', icon: 'updates', path: '/dashboard/updates' },
  { divider: true, group: 'Resources' },
  { id: 'about', label: 'About Us', icon: 'about', path: '/dashboard/about' },
  { id: 'docs', label: 'Docs', icon: 'docs', path: '/dashboard/docs' },
  { id: 'agent', label: 'Agent', icon: 'agent', path: '/dashboard/agent' },
  { divider: true, group: 'Account' },
  { id: 'api-keys', label: 'API Keys', icon: 'key', path: '/dashboard/api-keys' },
  { id: 'billing', label: 'Billing', icon: 'billing', path: '/dashboard/billing' },
  { id: 'support', label: 'Support', icon: 'support', path: '/dashboard/support' },
];

export const SECTION_TITLES = Object.fromEntries(
  SECTIONS.filter((section) => section.id).map((section) => [
    section.path,
    `${section.label} — Zeox`,
  ]),
);

export function sectionFromRoute(route) {
  const match = SECTIONS.find((section) => section.path === route);
  return match ? match.id : null;
}

const SECTION_COMPONENTS = {
  dashboard: OverviewSection,
  settings: SettingsSection,
  protection: ProtectionSection,
  latest: LatestSection,
  updates: UpdatesSection,
  about: AboutSection,
  docs: DocsSection,
  agent: AgentSection,
  'api-keys': ApiKeysSection,
  billing: BillingSection,
  support: SupportSection,
};

export default function DashboardApp({ route, navigate, theme, setTheme, toggleTheme, user, authChecked }) {
  const sectionId = sectionFromRoute(route) || 'dashboard';
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [settings, setSettings] = useState(loadSettings);
  const [files, setFiles] = useState([]);
  const [profile, setProfile] = useState(null);
  const userId = user?.id ?? null;
  const appliedThemeUserRef = useRef(null);

  // إذا كان Supabase مفعّلًا ولا توجد جلسة، الدخول أولًا
  useEffect(() => {
    if (isSupabaseConfigured && authChecked && !user) {
      navigate('/login', { replace: true });
    }
  }, [authChecked, user, navigate]);

  // بروفايل المستخدم الحقيقي من Supabase (الاسم/الصورة/الخطة)
  useEffect(() => {
    if (!isSupabaseConfigured || !userId) {
      setProfile(null);
      return undefined;
    }
    let mounted = true;
    supabase
      .from('profiles')
      .select('id, username, avatar_url, plan, created_at')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!mounted) return;
        setProfile(data ?? null);
        if (data?.username) {
          setSettings((current) =>
            current.displayName === DEFAULT_SETTINGS.displayName
              ? { ...current, displayName: data.username }
              : current,
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, [userId]);

  // إعدادات المستخدم الحقيقية من user_settings (فوق كاش localStorage الفوري)
  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return undefined;
    let mounted = true;
    fetchUserSettings(userId)
      .then((row) => {
        if (!mounted || !row) return;
        setSettings((current) => {
          const merged = { ...current, ...row, displayName: current.displayName };
          try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
          } catch (e) {}
          return merged;
        });
        if (row.theme && appliedThemeUserRef.current !== userId) {
          appliedThemeUserRef.current = userId;
          if (row.theme !== theme) setTheme(row.theme);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
    // theme مقصود خارج التبعيات: نطبّق ثيم القاعدة مرة واحدة لكل مستخدم
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, setTheme]);

  const refreshFiles = useCallback(async () => {
    if (!isSupabaseConfigured || !userId) {
      setFiles([]);
      return;
    }
    try {
      setFiles(await fetchUserFiles(userId));
    } catch (e) {
      // إبقاء القائمة الحالية عند فشل الشبكة
    }
  }, [userId]);

  useEffect(() => {
    refreshFiles();
  }, [refreshFiles]);

  useEffect(() => {
    setMenuOpen(false);
  }, [route]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const saveSettings = useCallback(
    (next) => {
      const merged = { ...next, theme: next.theme ?? theme };
      setSettings(merged);
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
      } catch (e) {}
      if (next.displayName) {
        setProfile((current) =>
          current ? { ...current, username: next.displayName } : current,
        );
      }
      if (isSupabaseConfigured && userId) {
        saveUserSettings(userId, merged).catch(() => {});
      }
    },
    [theme, userId],
  );

  const resetSettings = useCallback(() => {
    const defaults = { ...DEFAULT_SETTINGS };
    saveSettings(defaults);
    return defaults;
  }, [saveSettings]);

  const handleSignOut = async () => {
    if (isSupabaseConfigured) await supabase.auth.signOut();
    navigate('/', { replace: true });
  };

  const SectionComponent = SECTION_COMPONENTS[sectionId];
  const metadata = user?.user_metadata || {};
  const emailName = user?.email ? user.email.split('@')[0] : '';
  const customSettingsName =
    settings.displayName && settings.displayName !== DEFAULT_SETTINGS.displayName
      ? settings.displayName
      : '';
  const displayName =
    profile?.username ||
    metadata.user_name ||
    metadata.preferred_username ||
    metadata.full_name ||
    metadata.name ||
    customSettingsName ||
    emailName ||
    settings.displayName ||
    'Zeox User';
  const avatarUrl = profile?.avatar_url || metadata.avatar_url || metadata.picture || '';
  const planInfo = planInfoFor(profile?.plan) || PLAN;
  const planLabel = planInfo.name;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const ctx = {
    navigate,
    theme,
    setTheme,
    user,
    profile,
    displayName,
    settings,
    saveSettings,
    resetSettings,
    files,
    setFiles,
    planInfo,
    refreshFiles,
    protectFile: ({ file, language, strength, options }) =>
      uploadProtection({ user, plan: profile?.plan, file, language, strength, options }),
    deleteFile: deleteUserFile,
    downloadFile: getProtectedDownloadUrl,
  };

  return (
    <div className="dash-shell">
      <button
        type="button"
        className={`dash-overlay${menuOpen ? ' dash-overlay-show' : ''}`}
        aria-label="Close menu"
        tabIndex={menuOpen ? 0 : -1}
        onClick={() => setMenuOpen(false)}
      />

      <aside className={`dash-sidebar${menuOpen ? ' dash-sidebar-open' : ''}`} aria-label="Dashboard">
        <div className="dash-sidebar-top">
          <Brand navigate={navigate} />
          <button
            type="button"
            className="icon-btn dash-menu-close"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <Icon name="close" />
          </button>
        </div>

        <nav className="dash-nav" aria-label="Dashboard sections">
          {SECTIONS.map((section, index) =>
            section.divider ? (
              <div key={`divider-${index}`} className="dash-nav-group">
                <hr className="dash-divider" />
                {section.group ? <span className="dash-nav-group-label">{section.group}</span> : null}
              </div>
            ) : (
              <Fragment key={section.id}>
                {section.groupStart ? (
                  <span className="dash-nav-group-label dash-nav-group-first">{section.groupStart}</span>
                ) : null}
              <InternalLink
                key={section.id}
                to={section.path}
                navigate={navigate}
                className={`dash-nav-item${sectionId === section.id ? ' dash-nav-active' : ''}`}
                aria-current={sectionId === section.id ? 'page' : undefined}
              >
                <Icon name={section.icon} />
                <span>{section.label}</span>
                {section.id === 'agent' ? <span className="nav-pill">AI</span> : null}
                {section.id === 'latest' && files.length ? (
                  <span className="nav-pill nav-count">{files.length}</span>
                ) : null}
                {section.id === 'protection' ? <span className="nav-pill nav-live">Luau · Lua · LuaJIT</span> : null}
              </InternalLink>
              </Fragment>
            ),
          )}
        </nav>

        <div className="dash-sidebar-foot">
          <div className="user-card">
            {avatarUrl ? (
              <img
                className="user-avatar user-avatar-img"
                src={avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="user-avatar" aria-hidden="true">
                {initials || 'Z'}
              </span>
            )}
            <span className="file-main">
              <span className="file-name">{displayName}</span>
              <span className="file-meta">
                {planLabel} plan · {user ? user.email : 'Preview'}
              </span>
            </span>
          </div>
          <div className="dash-foot-actions">
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <button type="button" className="btn btn-light btn-small" onClick={handleSignOut}>
              <Icon name="logout" className="dash-icon dash-icon-sm" /> Sign out
            </button>
          </div>
          <span className="powered-badge powered-badge-side">
            <DiscordIcon className="discord-icon discord-icon-small" />
            Powered by Discord
          </span>
        </div>
      </aside>

      <div className="dash-main-wrap">
        <header className="dash-topbar">
          <button
            type="button"
            className="icon-btn dash-menu-btn"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <div className="dash-crumb">
            <ZeoxLogo className="dash-crumb-logo" />
            <span className="dash-crumb-root">Zeox</span>
            <span className="dash-crumb-sep" aria-hidden="true">/</span>
            <span className="dash-topbar-title">
              {SECTIONS.find((section) => section.id === sectionId)?.label}
            </span>
          </div>
          <div className="dash-search">
            <Icon name="search" className="dash-icon dash-icon-sm dash-search-icon" />
            <input
              type="search"
              value={query}
              placeholder="Search sections or files…"
              aria-label="Search sections or files"
              onChange={(event) => { setQuery(event.target.value); setSearchOpen(true); }}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => window.setTimeout(() => setSearchOpen(false), 140)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') { setQuery(''); setSearchOpen(false); }
              }}
            />
            {searchOpen && query.trim() ? (
              <div className="dash-search-results" role="listbox" aria-label="Search results">
                {SECTIONS.filter((section) => section.id && section.label.toLowerCase().includes(query.trim().toLowerCase()))
                  .map((section) => (
                    <button key={section.id} type="button" className="dash-search-item"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => { navigate(section.path); setQuery(''); setSearchOpen(false); }}>
                      <Icon name={section.icon} className="dash-icon dash-icon-sm" />
                      <span>{section.label}</span>
                      <small>Section</small>
                    </button>
                  ))}
                {files.filter((file) => file.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 5)
                  .map((file) => (
                    <button key={file.id} type="button" className="dash-search-item"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => { navigate('/dashboard/latest'); setQuery(''); setSearchOpen(false); }}>
                      <Icon name="file" className="dash-icon dash-icon-sm" />
                      <span>{file.name}</span>
                      <small>{file.language} · {file.status}</small>
                    </button>
                  ))}
                {!SECTIONS.some((section) => section.id && section.label.toLowerCase().includes(query.trim().toLowerCase())) &&
                !files.some((file) => file.name.toLowerCase().includes(query.trim().toLowerCase())) ? (
                  <p className="dash-search-empty">No matches for “{query.trim()}”.</p>
                ) : null}
              </div>
            ) : null}
          </div>
          <InternalLink to="/dashboard/protection" navigate={navigate} className="btn btn-dark btn-small dash-topbar-protect">
            <Icon name="zap" className="dash-icon dash-icon-sm" /> Protect
          </InternalLink>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <button type="button" className="dash-user-chip" onClick={() => navigate('/dashboard/settings')} aria-label="Open settings">
            {avatarUrl ? <img src={avatarUrl} alt="" referrerPolicy="no-referrer" /> : <span>{initials || 'Z'}</span>}
            <span className="dash-user-chip-name">{displayName}</span>
          </button>
        </header>

        <main className="dash-main" key={sectionId}>
          <SectionComponent ctx={ctx} />
        </main>
      </div>

      {/* شريط تبويبات سفلي للجوال: أهم الأقسام + More يفتح القائمة الكاملة.
          Portal في body لأن أنميشن الصفحة يبقي transform فيكسر fixed */}
      {createPortal(
      <nav className="dash-tabbar" aria-label="Dashboard tabs">
        {['dashboard', 'protection', 'latest', 'agent'].map((id) => {
          const section = SECTIONS.find((item) => item.id === id);
          return (
            <InternalLink
              key={id}
              to={section.path}
              navigate={navigate}
              className={`dash-tab${sectionId === id ? ' dash-tab-active' : ''}`}
              aria-current={sectionId === id ? 'page' : undefined}
            >
              <span className="dash-tab-icon">
                <Icon name={section.icon} />
                {id === 'latest' && files.length ? (
                  <span className="dash-tab-badge">{files.length}</span>
                ) : null}
              </span>
              <span className="dash-tab-label">{section.label}</span>
            </InternalLink>
          );
        })}
        <button
          type="button"
          className={`dash-tab${menuOpen || !['dashboard', 'protection', 'latest', 'agent'].includes(sectionId) ? ' dash-tab-active' : ''}`}
          aria-label="Open all sections"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        >
          <span className="dash-tab-icon">
            <Icon name="more" />
          </span>
          <span className="dash-tab-label">More</span>
        </button>
      </nav>,
      document.body,
      )}
    </div>
  );
}
