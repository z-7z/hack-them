// Parsing of Supabase Auth callback URLs.
//
// The app uses hash routing (#/dashboard, #/verify/<token>), so the auth
// client is configured with flowType: 'pkce' (see src/supabase.js): OAuth
// returns ?code=... in the query string and the hash route survives.
// With the default implicit flow, tokens/errors return in the URL hash
// itself, colliding with the hash route, and the session is never
// detected — the user just lands back on the login page.
//
// Errors can still arrive in either place depending on where the flow
// failed (query string for PKCE, hash fragment for implicit/provider
// errors), so both are checked here and surfaced in the UI instead of
// being silently swallowed.

const AUTH_ERROR_PARAMS = ['error', 'error_code', 'error_description'];

function paramsFromHash(hash) {
  // Hash routes look like "#/dashboard" or "#/verify/<token>"; auth
  // fragments look like "#error=...&error_description=...". Only treat
  // the hash as parameters when it is not a route.
  const raw = (hash || '').replace(/^#/, '');
  if (!raw || raw.startsWith('/')) return new URLSearchParams();
  return new URLSearchParams(raw);
}

/**
 * Parse an auth callback URL.
 * Returns { code, error, errorCode, errorDescription, message } where
 * message is a human-readable login error, or null when there is none.
 */
export function parseAuthCallback(urlString) {
  let url;
  try {
    url = new URL(urlString);
  } catch {
    return { code: null, error: null, errorCode: null, errorDescription: null, message: null };
  }
  const query = url.searchParams;
  const fragment = paramsFromHash(url.hash);
  const pick = (name) => query.get(name) || fragment.get(name) || null;

  const code = pick('code');
  const error = pick('error');
  const errorCode = pick('error_code');
  const errorDescription = pick('error_description');

  let message = null;
  if (error || errorCode || errorDescription) {
    const detail = (errorDescription || error || errorCode || '').replace(/\+/g, ' ').trim();
    message = detail
      ? `Discord login failed: ${detail}`
      : 'Discord login failed. Please try again.';
  }
  return { code, error, errorCode, errorDescription, message };
}

/**
 * Return the URL with auth error parameters removed, preserving the
 * hash route (and any PKCE ?code=, which supabase-js consumes itself).
 * If the hash itself was an auth error fragment, fall back to the
 * dashboard route so the app still renders.
 */
export function cleanAuthErrorUrl(urlString) {
  const url = new URL(urlString);
  for (const name of AUTH_ERROR_PARAMS) url.searchParams.delete(name);
  const fragment = paramsFromHash(url.hash);
  const hashWasAuthParams = [...fragment.keys()].some((k) => AUTH_ERROR_PARAMS.includes(k));
  if (hashWasAuthParams) url.hash = '/dashboard';
  return url.toString();
}

/**
 * Browser helper: read an auth error from the current URL once, strip
 * the error parameters from the address bar, and return the message
 * (or '' when there is no error).
 */
let consumedMessage = null;

export function consumeAuthCallbackError() {
  if (typeof window === 'undefined') return '';
  if (consumedMessage !== null) return consumedMessage;
  const { message } = parseAuthCallback(window.location.href);
  consumedMessage = message || '';
  if (!message) return '';
  try {
    window.history.replaceState(null, '', cleanAuthErrorUrl(window.location.href));
  } catch {
    // Non-fatal: the error is still shown in the UI.
  }
  return message;
}
