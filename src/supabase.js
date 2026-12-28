import { createClient } from '@supabase/supabase-js';

// Supabase client for the Verify app.
// Reads ONLY the public environment variables:
//   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (anon/publishable key)
// Host environment variables take precedence; .env.production in the repo
// contains only the same public URL + anon key so the production build is
// configured even without dashboard env vars. Never put the service_role
// key in frontend code or in any committed file.
//
// Production builds REQUIRE Supabase: if the variables are missing the app
// shows a configuration-error screen instead of silently falling back to
// per-browser localStorage. The localStorage fallback exists only for
// local development (vite dev) and node tests.
const env = import.meta.env ?? {};
const url = env.VITE_SUPABASE_URL;
const anonKey = env.VITE_SUPABASE_ANON_KEY;

export const isProductionBuild = Boolean(env.PROD);

// PKCE flow is required: the app uses hash routing (#/dashboard,
// #/verify/<token>), and the default implicit flow returns OAuth tokens
// in the URL hash, colliding with the route so the session is never
// detected and Discord login silently lands back on the login page.
// With PKCE, OAuth returns ?code=... in the query string, supabase-js
// exchanges it (detectSessionInUrl) and the hash route survives.
export const SUPABASE_AUTH_OPTIONS = {
  persistSession: true,
  autoRefreshToken: true,
  detectSessionInUrl: true,
  flowType: 'pkce',
};

export const supabase =
  url && anonKey
    ? createClient(url, anonKey, { auth: SUPABASE_AUTH_OPTIONS })
    : null;
export const isSupabaseConfigured = Boolean(supabase);

// Public values for building Edge Function URLs (discord-exchange).
// The anon key is publishable by design; the service_role key is never
// exported or used in frontend code.
export const SUPABASE_URL = url || null;
export const SUPABASE_ANON_KEY = anonKey || null;

// Local fallback is allowed only outside production builds.
export const isLocalFallbackAllowed = !isProductionBuild;

// True when a production build has no Supabase configuration: the UI must
// show a configuration error rather than a fake working site.
export const needsSupabaseConfig = isProductionBuild && !isSupabaseConfigured;

export const SUPABASE_CONFIG_ERROR =
  'Verify is not configured: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY ' +
  'must be set in the host environment variables (or .env.production), ' +
  'then the site must be redeployed.';
