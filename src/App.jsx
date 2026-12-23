import { useCallback, useEffect, useRef, useState } from 'react';
import PixelCanvas from './components/PixelCanvas.jsx';
import { content } from './content.js';
import { supabase, isSupabaseConfigured } from './lib/supabase.js';

// أيقونة Discord (Clyde) — مسار SVG مرسوم، بدون صور خارجية
function DiscordIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M20.317 4.3698a19.7913 19.7913 0 0 0-4.8851-1.5152.0741.0741 0 0 0-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 0 0-.0785-.037 19.7363 19.7363 0 0 0-4.8852 1.515.0699.0699 0 0 0-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 0 0 .0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 0 0 .0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 0 0-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 0 1-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 0 1 .0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 0 1 .0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 0 1-.0066.1276 12.2986 12.2986 0 0 1-1.873.8914.0766.0766 0 0 0-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 0 0 .0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 0 0 .0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 0 0-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z" />
    </svg>
  );
}

// أيقونتا الشمس والقمر لزر تبديل الثيم — SVG مرسومة
function SunIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  );
}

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

// رابط داخلي: تنقّل دون إعادة تحميل، ويحترم فتح تبويب جديد
function InternalLink({ to, navigate, className, children, ...rest }) {
  const onClick = (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    navigate(to);
  };
  return (
    <a href={to} className={className} onClick={onClick} {...rest}>
      {children}
    </a>
  );
}

function ThemeToggle({ theme, onToggle }) {
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={onToggle}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={theme === 'dark'}
      title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
    >
      {theme === 'dark' ? (
        <SunIcon className="theme-icon" />
      ) : (
        <MoonIcon className="theme-icon" />
      )}
    </button>
  );
}

function Brand({ navigate }) {
  return (
    <InternalLink to="/" navigate={navigate} className="brand" aria-label={content.brand}>
      <span className="brand-mark" aria-hidden="true" />
      {content.brand}
    </InternalLink>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <nav className="footer-domains" aria-label="Zeox domains">
        {content.footerLinks.map((link) => (
          <a key={link} href={`https://${link}`}>
            {link}
          </a>
        ))}
      </nav>
      <span className="powered-badge">
        <DiscordIcon className="discord-icon" />
        {content.poweredByLabel}
      </span>
    </footer>
  );
}

function HomePage({ theme, toggleTheme, navigate, user }) {
  return (
    <>
      <header className="nav">
        <Brand navigate={navigate} />
        <nav className="nav-links" aria-label="Primary">
          {content.navLinks.map((link) => (
            <a key={link} href="#">
              {link}
            </a>
          ))}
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

      <div className="hero">
        <h1 className="headline">
          <span className="headline-muted">{content.headlineMuted}</span>
          <span className="headline-strong">{content.headlineStrong}</span>
        </h1>
        <p className="subtext">{content.subtext}</p>

        <InternalLink
          to={user ? '/dashboard' : '/login'}
          navigate={navigate}
          className="btn btn-dark btn-cta"
        >
          {content.ctaLabel}
        </InternalLink>
        <p className="cta-hint" aria-live="polite">
          {user ? ' ' : 'Sign in to open your dashboard.'}
        </p>
      </div>

      <SiteFooter />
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
            ? 'Create an account to open your obfuscator dashboard.'
            : 'Sign in to open your obfuscator dashboard.'}
        </p>

        <div className="auth-card">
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

        {!isSupabaseConfigured ? (
          <p className="auth-note">Preview — authentication is not connected yet.</p>
        ) : null}
      </div>

      <SiteFooter />
    </>
  );
}

function DashboardPage({ theme, toggleTheme, navigate, user, authChecked }) {
  // إذا كان Supabase مفعّلًا ولا توجد جلسة، الدخول أولًا
  useEffect(() => {
    if (isSupabaseConfigured && authChecked && !user) {
      navigate('/login', { replace: true });
    }
  }, [authChecked, user, navigate]);

  const handleSignOut = async () => {
    if (isSupabaseConfigured) await supabase.auth.signOut();
    navigate('/', { replace: true });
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

      <div className="hero">
        <h1 className="headline">
          <span className="headline-muted">Your</span>
          <span className="headline-strong">Dashboard.</span>
        </h1>
        <p className="subtext">
          {user
            ? `Signed in as ${user.email || 'your account'}. The obfuscator dashboard is coming soon.`
            : 'The obfuscator dashboard is coming soon — language selection and file uploads will live here.'}
        </p>
        {user ? (
          <button type="button" className="btn btn-dark btn-cta" onClick={handleSignOut}>
            Sign out
          </button>
        ) : (
          <InternalLink to="/login" navigate={navigate} className="btn btn-dark btn-cta">
            Go to Login
          </InternalLink>
        )}
        <p className="cta-hint" aria-live="polite">
          {' '}
        </p>
      </div>

      <SiteFooter />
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
      <SiteFooter />
    </>
  );
}

const PAGE_TITLES = {
  '/': 'Zeox — Obfuscator Files',
  '/login': 'Login — Zeox',
  '/dashboard': 'Dashboard — Zeox',
};

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [route, navigate] = useRoute();
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem('zeox-theme', theme);
    } catch (e) {}
  }, [theme]);

  useEffect(() => {
    document.title = PAGE_TITLES[route] || 'Zeox — Obfuscator Files';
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

  const toggleTheme = () =>
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));

  return (
    <main className="page">
      <section className="card">
        <PixelCanvas theme={theme} />
        {route === '/' ? (
          <HomePage theme={theme} toggleTheme={toggleTheme} navigate={navigate} user={user} />
        ) : route === '/login' ? (
          <LoginPage theme={theme} toggleTheme={toggleTheme} navigate={navigate} />
        ) : route === '/dashboard' ? (
          <DashboardPage
            theme={theme}
            toggleTheme={toggleTheme}
            navigate={navigate}
            user={user}
            authChecked={authChecked}
          />
        ) : (
          <NotFoundPage theme={theme} toggleTheme={toggleTheme} navigate={navigate} />
        )}
      </section>
    </main>
  );
}
