import { useEffect, useState } from 'react';
import { getSubscription, signOutOwner, subscribeOwnerAuth } from './data.js';
import {
  isSupabaseConfigured,
  needsSupabaseConfig,
  SUPABASE_CONFIG_ERROR,
} from './supabase.js';
import { consumeAuthCallbackError } from './auth-callback.js';
import { parseRouteHash, GATED_PAGES } from './routing.js';
import { PENDING_BOT_TOKEN_KEY, PENDING_TOKEN_KEY, VISITOR_TOKEN_KEY } from './session-keys.js';
import { Shell } from './components/Shell.jsx';
import { Landing } from './pages/Landing.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { CreateLink } from './pages/CreateLink.jsx';
import { AllUsers } from './pages/AllUsers.jsx';
import { VerifyPage } from './pages/VerifyPage.jsx';
import { BotVerifyPage } from './pages/BotVerifyPage.jsx';
import { OwnerLogin } from './pages/Login.jsx';
import { OwnerRegister } from './pages/Register.jsx';
import { Subscription } from './pages/Subscription.jsx';
import { CustomAuth } from './pages/CustomAuth.jsx';

/* App composition only: hash routing + auth gate + page selection.
   Pages live in src/pages/, shared pieces in src/components/. */

// Path-form verify links (/verify/<token>, used for Discord embeds):
// on hosts without the edge middleware, bounce into the hash route.
if (typeof window !== 'undefined' && !window.location.hash) {
  const pathMatch = /^\/verify\/([^/]+)\/?$/.exec(window.location.pathname || '');
  if (pathMatch) {
    window.history.replaceState(null, '', `/#/verify/${pathMatch[1]}`);
  }
}

function parseRoute() {
  return parseRouteHash(window.location.hash);
}

function useRoute() {
  const [route, setRoute] = useState(parseRoute);
  useEffect(() => {
    const onChange = () => setRoute(parseRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

function ConfigErrorScreen() {
  return (
    <div className="verify-wrap">
      <div className="verify-card">
        <div className="verify-body center">
          <h1>Verify is not configured</h1>
          <p className="alert alert-error">{SUPABASE_CONFIG_ERROR}</p>
          <p className="muted">
            Links and users are stored in Supabase. Without this configuration
            the site cannot store anything, so it will not pretend to work.
          </p>
        </div>
      </div>
      <p className="verify-foot muted">Protected by Verify</p>
    </div>
  );
}

export default function App() {
  const route = useRoute();
  const [ownerUser, setOwnerUser] = useState(undefined);
  const [authError, setAuthError] = useState('');
  const [subscription, setSubscription] = useState(null);
  // Read (and strip) any Supabase/Discord callback error from the URL
  // once, so a failed Discord login shows its real reason.
  const [callbackError] = useState(() => consumeAuthCallbackError());

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    return subscribeOwnerAuth((user, error) => {
      if (error) setAuthError(error.message || 'Could not check your session.');
      setOwnerUser(user || null);
      if (user) {
        // Visitor returning from Discord OAuth: restore the pending verify link.
        const pendingBot = sessionStorage.getItem(PENDING_BOT_TOKEN_KEY);
        if (pendingBot && !window.location.hash.startsWith('#/bot-verify/')) {
          window.location.hash = `#/bot-verify/${pendingBot}`;
        } else {
          const pending = sessionStorage.getItem(PENDING_TOKEN_KEY);
          if (pending && !window.location.hash.startsWith('#/verify/')) {
            window.location.hash = `#/verify/${pending}`;
          }
        }
      }
    });
  }, []);

  // Signed-in owners who open login/register go straight to the dashboard.
  useEffect(() => {
    if ((route.page === 'login' || route.page === 'register') && ownerUser) {
      window.location.hash = '#/dashboard';
    }
  }, [route.page, ownerUser]);

  // Current plan for the sidebar badge + Custom Link Style gating.
  // Beta fail-open lives in getSubscription; real errors surface there
  // and on the Subscription page, not as a silent Free downgrade here.
  useEffect(() => {
    if (isSupabaseConfigured && !ownerUser) { setSubscription(null); return undefined; }
    let mounted = true;
    getSubscription()
      .then((value) => { if (mounted) setSubscription(value); })
      .catch(() => { if (mounted) setSubscription(null); });
    return () => { mounted = false; };
  }, [ownerUser]);

  // Production without Supabase env: clear error, never a fake local site.
  if (needsSupabaseConfig) return <ConfigErrorScreen />;

  if (route.page === 'verify') return <VerifyPage token={route.token} authError={callbackError} />;
  if (route.page === 'bot-verify') return <BotVerifyPage token={route.token} authError={callbackError} />;

  // Public landing page at the root; no login required to view it.
  if (route.page === 'landing') {
    return (
      <Landing
        signedIn={Boolean(ownerUser) || !isSupabaseConfigured}
        authError={callbackError}
      />
    );
  }

  // Login is mandatory for Dashboard / Create Link / All Users whenever
  // Supabase is configured (always, in production).
  if (isSupabaseConfigured && ownerUser === undefined) {
    return (
      <div className="verify-wrap">
        <div className="verify-card">
          <div className="verify-body center">
            <p className="muted">Loading…</p>
          </div>
        </div>
      </div>
    );
  }

  if (isSupabaseConfigured && !ownerUser) {
    return (
      <>
        {authError && (
          <div className="verify-wrap" style={{ paddingBottom: 0 }}>
            <p className="alert alert-error">{authError}</p>
          </div>
        )}
        {route.page === 'register'
          ? <OwnerRegister authError={callbackError} />
          : <OwnerLogin authError={callbackError} />}
      </>
    );
  }

  // Login route with a session (or local dev fallback): dashboard.
  const page = GATED_PAGES.includes(route.page) ? route.page : 'dashboard';

  return (
    <Shell
      page={page}
      subscription={subscription}
      onSignOut={isSupabaseConfigured ? async () => {
        sessionStorage.removeItem(VISITOR_TOKEN_KEY);
        sessionStorage.removeItem(PENDING_TOKEN_KEY);
        sessionStorage.removeItem(PENDING_BOT_TOKEN_KEY);
        try {
          await signOutOwner();
          window.location.hash = '#/';
        } catch (e) { window.alert(e?.message || 'Sign out failed.'); }
      } : undefined}
    >
      {page === 'dashboard' && <Dashboard subscription={subscription} />}
      {page === 'create' && <CreateLink subscription={subscription} />}
      {page === 'custom-auth' && <CustomAuth subscription={subscription} />}
      {page === 'users' && <AllUsers />}
      {page === 'subscription' && <Subscription subscription={subscription} />}
    </Shell>
  );
}
