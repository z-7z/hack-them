import { useCallback, useEffect, useRef, useState } from 'react';
import PixelCanvas from './components/PixelCanvas.jsx';
import { content } from './content.js';
import { supabase, isSupabaseConfigured } from './lib/supabase.js';
import { Brand, DiscordIcon, InternalLink, ThemeToggle } from './components/ui.jsx';
import { ZeoxLogo } from './components/Logo.jsx';
import DashboardApp, { SECTION_TITLES, sectionFromRoute } from './dashboard/DashboardApp.jsx';
import HomeSections from './home/HomeSections.jsx';

function EyeIcon({ className, crossed }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
      {crossed ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}

const getInitialTheme = () => {
  if (typeof document !== 'undefined' && document.documentElement.dataset.theme) {
    return document.documentElement.dataset.theme;
  }
  try {
    const saved = localStorage.getItem('zeox-theme');
    if (saved === 'dark' || saved === 'light') return saved;
    const fromSettings = JSON.parse(localStorage.getItem('zeox-settings') || '{}').theme;
    if (fromSettings === 'dark' || fromSettings === 'light') return fromSettings;
  } catch (e) {}
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

// توجيه خفيف بالمسار الحقيقي (/ و /login و /dashboard) دون مكتبة
const normalizePath = (path) => {
  if (!path || path === '/') return '/';
  return path.replace(/\/+$/, '') || '/';
};

function useRoute() {
  const [route, setRoute] = useState(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPopState = () => setRoute(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to, { replace = false } = {}) => {
    const path = normalizePath(to);
    if (path !== normalizePath(window.location.pathname)) {
      if (replace) window.history.replaceState({}, '', path);
      else window.history.pushState({}, '', path);
    }
    setRoute(path);
    window.scrollTo(0, 0);
  }, []);

  return [route, navigate];
}

function SiteFooter({ navigate }) {
  const columns = [
    { title: 'Product', links: [['Zeno Agent', '#agent'], ['Features', '#features'], ['Languages', '#languages'], ['Protection tools', '#protection']] },
    { title: 'Dashboard', links: [['Zeno', '/dashboard/agent'], ['Overview', '/dashboard'], ['Protection tool', '/dashboard/protection'], ['Latest files', '/dashboard/latest']] },
    { title: 'Resources', links: [['Docs', '/dashboard/docs'], ['FAQ', '#faq'], ['About Us', '/dashboard/about'], ['Support', '/dashboard/support']] },
    { title: 'Zeox', links: content.footerLinks.map((link) => [link, `https://${link}`]) },
  ];
  return (
    <footer className="site-footer site-footer-rich">
      <div className="footer-grid">
        <div className="footer-brand">
          <Brand navigate={navigate} />
          <p>Zeno is the Zeox AI Agent specialized in Luau, Lua, FiveM and LuaJIT, with built-in protection tools.</p>
          <span className="powered-badge">
            <DiscordIcon className="discord-icon" />
            {content.poweredByLabel}
          </span>
        </div>
        {columns.map((column) => (
          <nav key={column.title} className="footer-col" aria-label={column.title}>
            <h3>{column.title}</h3>
            {column.links.map(([label, href]) =>
              href.startsWith('/') ? (
                <InternalLink key={label} to={href} navigate={navigate}>{label}</InternalLink>
              ) : (
                <a key={label} href={href}>{label}</a>
              ),
            )}
          </nav>
        ))}
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Zeox — Zeno AI Agent.</span>
        <span>Luau · Lua · FiveM · LuaJIT</span>
      </div>
    </footer>
  );
}

function HomePage({ theme, toggleTheme, navigate, user }) {
  return (
    <>
      <header className="nav nav-home">
        <Brand navigate={navigate} />
        <nav className="nav-links" aria-label="Primary">
          <a href="#agent">Zeno</a>
          <a href="#features">Features</a>
          <a href="#languages">Languages</a>
          <a href="#protection">Protection</a>
          <a href="#updates">Updates</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="nav-actions">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <InternalLink
            to={user ? '/dashboard' : '/login'}
            navigate={navigate}
            className="btn btn-light btn-small"
          >
            {user ? 'Dashboard' : content.loginLabel}
          </InternalLink>
          <a className="btn btn-dark btn-small btn-discord" href="#">
            <DiscordIcon className="discord-icon discord-icon-small" />
            {content.joinDiscordLabel}
          </a>
        </div>
      </header>

      <div className="hero hero-home">
        <span className="hero-eyebrow"><span className="hero-dot" /> AI Agent for Luau · Lua · FiveM · LuaJIT</span>
        <h1 className="headline">
          <span className="headline-muted">{content.headlineMuted}</span>
          <span className="headline-strong">{content.headlineStrong}</span>
        </h1>
        <p className="subtext">{content.subtext}</p>
        <div className="hero-actions">
          <InternalLink
            to={user ? '/dashboard/agent' : '/login'}
            navigate={navigate}
            className="btn btn-dark btn-cta"
          >
            {content.ctaLabel}
          </InternalLink>
          <a className="btn btn-light btn-cta hero-secondary" href="#protection">
            See protection tools
          </a>
        </div>
        <p className="cta-hint" aria-live="polite">
          {user ? 'Zeno is ready in your dashboard.' : 'Sign in with Discord or email to start with Zeno.'}
        </p>
        <ul className="hero-trust" aria-label="Zeox highlights">
          <li><strong>Zeno</strong><span>Writes &amp; edits code</span></li>
          <li><strong>4 languages</strong><span>Luau · Lua · FiveM · LuaJIT</span></li>
          <li><strong>Protection</strong><span>VM + Anti-Tamper tools</span></li>
          <li><strong>API</strong><span>api.zeox.xyz</span></li>
        </ul>
        <a className="scroll-hint" href="#features" aria-label="Scroll to features">
          Scroll
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M5 9l7 7 7-7" />
          </svg>
        </a>
      </div>

      <HomeSections navigate={navigate} user={user} />

      <SiteFooter navigate={navigate} />
    </>
  );
}

const NOT_CONNECTED_MESSAGE =
  'Login is not connected yet — add the Supabase keys to enable sign-in.';

function LoginPage({ theme, toggleTheme, navigate }) {
  const [mode, setMode] = useState('signin'); // signin | signup
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [status, setStatus] = useState(null); // { type: 'error' | 'success' | 'info', text }
  const [loading, setLoading] = useState(null); // 'discord' | 'email' | 'reset'
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const isSignup = mode === 'signup';

  const switchMode = (next) => {
    setMode(next);
    setFieldErrors({});
    setStatus(null);
  };

  const validate = ({ passwordRequired = true } = {}) => {
    const errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (passwordRequired) {
      if (!password) errors.password = 'Enter your password.';
      else if (isSignup && password.length < 8)
        errors.password = 'Password must be at least 8 characters.';
    }
    setFieldErrors(errors);
    if (errors.email) emailRef.current?.focus();
    else if (errors.password) passwordRef.current?.focus();
    return Object.keys(errors).length === 0;
  };

  const handleDiscord = async () => {
    setStatus(null);
    if (!isSupabaseConfigured) {
      setStatus({ type: 'info', text: NOT_CONNECTED_MESSAGE });
      return;
    }
    setLoading('discord');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'discord',
      options: { redirectTo: `${window.location.origin}/dashboard` },
    });
    if (error) {
      setLoading(null);
      setStatus({ type: 'error', text: error.message });
    }
    // عند النجاح يحوّل Supabase المتصفح إلى Discord مباشرة
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus(null);
    if (!validate()) return;
    if (!isSupabaseConfigured) {
      setStatus({ type: 'info', text: NOT_CONNECTED_MESSAGE });
      return;
    }
    setLoading('email');
    try {
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/dashboard` },
        });
        if (error) throw error;
        if (data.session) {
          navigate('/dashboard');
          return;
        }
        setStatus({
          type: 'success',
          text: 'Account created — check your email to confirm, then sign in.',
        });
        setMode('signin');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        navigate('/dashboard');
        return;
      }
    } catch (error) {
      setStatus({ type: 'error', text: error.message || 'Something went wrong. Try again.' });
    } finally {
      setLoading(null);
    }
  };

  const handleForgot = async () => {
    setStatus(null);
    if (!validate({ passwordRequired: false })) return;
    if (!isSupabaseConfigured) {
      setStatus({ type: 'info', text: NOT_CONNECTED_MESSAGE });
      return;
    }
    setLoading('reset');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`,
    });
    setLoading(null);
    if (error) setStatus({ type: 'error', text: error.message });
    else
      setStatus({
        type: 'success',
        text: 'Password reset link sent — check your email.',
      });
  };

  return (
    <>
      <header className="nav nav-simple">
        <Brand navigate={navigate} />
        <div className="nav-actions">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <InternalLink to="/" navigate={navigate} className="btn btn-light btn-small">
            Back home
          </InternalLink>
        </div>
      </header>

      <div className="auth-wrap">
        <h1 className="headline headline-auth">
          <span className="headline-muted">{isSignup ? 'Create your' : 'Welcome back to'}</span>
          <span className="headline-strong">{isSignup ? 'Zeox Account.' : 'Zeox Login.'}</span>
        </h1>
        <p className="subtext subtext-auth">
          {isSignup
            ? 'Create an account to start building with Zeno.'
            : 'Sign in to continue with Zeno.'}
        </p>

        <div className="auth-layout">
        <aside className="auth-benefits" aria-label="What you get with Zeox">
          <h2>One Agent for every Lua script.</h2>
          <ul>
            <li><strong>Build with Zeno</strong><span>Write, edit and explain Luau, Lua, FiveM and LuaJIT code, attach files and get files back.</span></li>
            <li><strong>Protection tools built in</strong><span>VM virtualization, Anti-Tamper and string encryption when your script is ready to ship.</span></li>
            <li><strong>Track every build</strong><span>Latest files, activity, plan usage and language mix — saved to your account.</span></li>
          </ul>
          <span className="powered-badge"><DiscordIcon className="discord-icon" /> Powered by Discord</span>
        </aside>
        <div className="auth-card">
          <div className="auth-logo" aria-hidden="true">
            <ZeoxLogo className="auth-logo-mark" />
          </div>
          <button
            type="button"
            className="btn btn-dark btn-auth btn-discord"
            onClick={handleDiscord}
            disabled={loading !== null}
          >
            <DiscordIcon className="discord-icon" />
            {loading === 'discord' ? 'Redirecting to Discord…' : 'Continue with Discord'}
          </button>

          <div className="auth-divider" aria-hidden="true">
            <span>or</span>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <input
                ref={emailRef}
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
              />
              {fieldErrors.email ? (
                <p className="field-error" id="auth-email-error">
                  {fieldErrors.email}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <div className="password-wrap">
                <input
                  ref={passwordRef}
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  <EyeIcon className="eye-icon" crossed={showPassword} />
                </button>
              </div>
              {fieldErrors.password ? (
                <p className="field-error" id="auth-password-error">
                  {fieldErrors.password}
                </p>
              ) : null}
            </div>

            {!isSignup ? (
              <div className="auth-row">
                <button
                  type="button"
                  className="auth-link"
                  onClick={handleForgot}
                  disabled={loading !== null}
                >
                  {loading === 'reset' ? 'Sending…' : 'Forgot password?'}
                </button>
              </div>
            ) : null}

            <button
              type="submit"
              className="btn btn-dark btn-auth"
              disabled={loading !== null}
            >
              {loading === 'email'
                ? isSignup
                  ? 'Creating account…'
                  : 'Signing in…'
                : isSignup
                  ? 'Create account'
                  : 'Sign in'}
            </button>
          </form>

          <p
            className={`auth-status${status ? ` auth-status-${status.type}` : ''}`}
            role={status?.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
          >
            {status ? status.text : ' '}
          </p>

          <p className="auth-switch">
            {isSignup ? 'Already have an account?' : 'New to Zeox?'}{' '}
            <button
              type="button"
              className="auth-link auth-link-strong"
              onClick={() => switchMode(isSignup ? 'signin' : 'signup')}
            >
              {isSignup ? 'Sign in' : 'Create account'}
            </button>
          </p>
        </div>

        </div>
        {!isSupabaseConfigured ? (
          <p className="auth-note">Preview — authentication is not connected yet.</p>
        ) : null}
      </div>

      <SiteFooter navigate={navigate} />
    </>
  );
}

function NotFoundPage({ theme, toggleTheme, navigate }) {
  return (
    <>
      <header className="nav nav-simple">
        <Brand navigate={navigate} />
        <div className="nav-actions">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </header>
      <div className="hero">
        <h1 className="headline">
          <span className="headline-muted">Page</span>
          <span className="headline-strong">Not Found.</span>
        </h1>
        <p className="subtext">This page does not exist on Zeox.</p>
        <InternalLink to="/" navigate={navigate} className="btn btn-dark btn-cta">
          Back home
        </InternalLink>
        <p className="cta-hint" aria-live="polite">
          {' '}
        </p>
      </div>
      <SiteFooter navigate={navigate} />
    </>
  );
}

const PAGE_TITLES = {
  '/': 'Zeox — Zeno AI Agent for Luau, Lua, FiveM & LuaJIT',
  '/login': 'Login — Zeox',
  ...SECTION_TITLES,
};

export default function App() {
  const [theme, setThemeState] = useState(getInitialTheme);
  const [route, navigate] = useRoute();
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured);

  // تطبيق الثيم وحفظه فورًا. ختم الوقت يُكتب عند تغيير المستخدم فقط،
  // حتى نقارنه بوقت تحديث Supabase ولا تطغى نسخة قديمة على اختيار أحدث.
  const applyTheme = useCallback((value, { userChange = false } = {}) => {
    if (value !== 'dark' && value !== 'light') return;
    setThemeState(value);
    document.documentElement.dataset.theme = value;
    document.documentElement.style.colorScheme = value;
    try {
      localStorage.setItem('zeox-theme', value);
      if (userChange) localStorage.setItem('zeox-theme-updated-at', String(Date.now()));
    } catch (e) {}
  }, []);

  const setTheme = useCallback(
    (value) => applyTheme(value, { userChange: true }),
    [applyTheme],
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem('zeox-theme', theme);
    } catch (e) {}
  }, [theme]);

  // مزامنة الثيم بين تبويبات المتصفح فورًا
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === 'zeox-theme') applyTheme(event.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [applyTheme]);

  useEffect(() => {
    document.title = PAGE_TITLES[route] || 'Zeox — Zeno AI Agent';
  }, [route]);

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUser(data.session?.user ?? null);
      setAuthChecked(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthChecked(true);
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const toggleTheme = useCallback(
    () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    [setTheme, theme],
  );

  return (
    <main className="page">
      <section className={`card${sectionFromRoute(route) ? ' card-dash' : ''}`}>
        <PixelCanvas theme={theme} />
        <div
          className="page-transition"
          key={sectionFromRoute(route) ? 'dashboard' : route}
        >
        {route === '/' ? (
          <HomePage theme={theme} toggleTheme={toggleTheme} navigate={navigate} user={user} />
        ) : route === '/login' ? (
          <LoginPage theme={theme} toggleTheme={toggleTheme} navigate={navigate} />
        ) : sectionFromRoute(route) ? (
          <DashboardApp
            route={route}
            navigate={navigate}
            theme={theme}
            setTheme={setTheme}
            toggleTheme={toggleTheme}
            user={user}
            authChecked={authChecked}
          />
        ) : (
          <NotFoundPage theme={theme} toggleTheme={toggleTheme} navigate={navigate} />
        )}
        </div>
      </section>
    </main>
  );
}
