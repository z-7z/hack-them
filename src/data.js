// Verify data layer.
//
// Everything is stored in Supabase (verify_links / verify_users) behind
// Row Level Security, with visitors validated server-side by the
// submit_verification RPC (see supabase/migrations/). Login is mandatory
// for Dashboard / Create Link / All Users. A production build without
// VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY throws a configuration error
// instead of silently falling back to per-browser localStorage; the
// localStorage path exists only for local development and node tests
// (tests/data.test.mjs). Errors are never swallowed: list functions throw
// with the real Supabase message so the UI can show it.
//
// Record shapes kept compatible with the previous localStorage MVP:
//   verify_links: id, server_name, token, request_email, expires_at,
//                 max_uses, uses, disabled, created_at, style (jsonb,
//                 Custom Link Site Style — see src/link-style.js)
//   verify_users: id, link_token, server_name, name, discord_id, email,
//                 email_shared, consent, ip, verified_at (+ email_hash)
//
// `email` is only stored when the visitor agreed to share it
// (email_shared = true, consent = 'agreed'). A one-way SHA-256
// `email_hash` of the lowercased email is always kept so the same email
// cannot verify twice on one link even after a "Disagree".

import {
  supabase,
  isSupabaseConfigured,
  isLocalFallbackAllowed,
  SUPABASE_CONFIG_ERROR,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
} from './supabase.js';
import { normalizeStyle, validateStyle } from './link-style.js';
import {
  betaSubscription,
  canUseCustomStyle,
  isDefaultStyle,
  isMissingSubscriptionError,
  isSiteAdminUser,
  resolvePlan,
} from './subscription.js';

// Test hooks (tests/data.test.mjs): inject a mock client and/or force
// production mode to cover the no-config and error-propagation paths.
let clientOverride = null;
let forceProduction = false;
export function __setSupabaseClientForTests(client) { clientOverride = client; }
export function __setForceProductionForTests(value) { forceProduction = Boolean(value); }

const db = () => clientOverride || supabase;
const useSupabase = () => Boolean(db());
const localFallbackAllowed = () => isLocalFallbackAllowed && !forceProduction;

/** Pure mode resolution, covered by tests. */
export function resolveStorageMode({ configured, isProd }) {
  if (configured) return 'supabase';
  return isProd ? 'config-error' : 'local';
}

export function storageMode() {
  return resolveStorageMode({
    configured: useSupabase(),
    isProd: forceProduction || !isLocalFallbackAllowed,
  });
}

/** Throw a clear configuration error instead of faking a working site. */
function assertUsable() {
  if (!useSupabase() && !localFallbackAllowed()) {
    throw new Error(SUPABASE_CONFIG_ERROR);
  }
}

export { isSupabaseConfigured };

/* --------------------------- local fallback --------------------------- */

const LINKS_KEY = 'verify_links_v1';
const USERS_KEY = 'verify_users_v1';
const BOT_KEY = 'verify_my_bot_v1';

const memoryStore = new Map();

function storage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* localStorage unavailable (private mode / node tests) */
  }
  return {
    getItem: (k) => (memoryStore.has(k) ? memoryStore.get(k) : null),
    setItem: (k, v) => memoryStore.set(k, String(v)),
    removeItem: (k) => memoryStore.delete(k),
  };
}

function readLocal(key) {
  try {
    const raw = storage().getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocal(key, rows) {
  storage().setItem(key, JSON.stringify(rows));
}

export async function resetAll() {
  // With Supabase connected there is no safe "reset" — never wipe owner data.
  if (useSupabase()) return;
  assertUsable();
  storage().removeItem(LINKS_KEY);
  storage().removeItem(USERS_KEY);
  storage().removeItem(BOT_KEY);
}

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function randomToken(length = 24) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

/**
 * SHA-256 hex of the lowercased email — duplicate detection only.
 * (The database RPC computes the same hash server-side for Supabase rows;
 * this export serves the local fallback.)
 */
export async function emailHash(email) {
  const s = String(email || '').trim().toLowerCase();
  if (!s) return '';
  try {
    const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(buffer)]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    // Fallback for non-secure contexts: FNV-1a (duplicate detection only).
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < s.length; i++) {
      h1 = Math.imul(h1 ^ s.charCodeAt(i), 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ s.charCodeAt(s.length - 1 - i), 0x811c9dc5) >>> 0;
    }
    return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
  }
}

/* ------------------------------- auth ------------------------------- */

async function currentOwnerId() {
  if (!useSupabase()) return null;
  const { data, error } = await db().auth.getSession();
  if (error) throw error;
  return data?.session?.user?.id || null;
}

/** Current signed-in user (owner or visitor), or null. Throws on auth errors. */
export async function getCurrentSessionUser() {
  if (!useSupabase()) return null;
  const { data, error } = await db().auth.getSession();
  if (error) throw error;
  return data?.session?.user || null;
}

async function requireOwnerId() {
  const ownerId = await currentOwnerId();
  if (!ownerId) {
    throw new Error('You must sign in to use Verify. Please sign in and try again.');
  }
  return ownerId;
}

export function subscribeOwnerAuth(callback) {
  if (!useSupabase()) {
    callback(null);
    return () => {};
  }
  let mounted = true;
  db().auth
    .getSession()
    .then(({ data }) => {
      if (mounted) callback(data.session?.user || null);
    })
    .catch((error) => {
      if (mounted) callback(null, error);
    });
  const { data: listener } = db().auth.onAuthStateChange((_event, session) => {
    callback(session?.user || null);
  });
  return () => {
    mounted = false;
    listener.subscription.unsubscribe();
  };
}

export async function signInOwnerEmail(email, password) {
  assertUsable();
  if (!useSupabase()) throw new Error(SUPABASE_CONFIG_ERROR);
  return db().auth.signInWithPassword({ email, password });
}

export async function signUpOwnerEmail(email, password, emailRedirectTo) {
  assertUsable();
  if (!useSupabase()) throw new Error(SUPABASE_CONFIG_ERROR);
  return db().auth.signUp({
    email,
    password,
    options: { emailRedirectTo },
  });
}

export async function signInWithDiscord(redirectTo) {
  assertUsable();
  if (!useSupabase()) throw new Error(SUPABASE_CONFIG_ERROR);
  return db().auth.signInWithOAuth({
    provider: 'discord',
    options: { redirectTo },
  });
}

export async function signOutOwner() {
  if (useSupabase()) {
    const { error } = await db().auth.signOut();
    if (error) throw error;
  }
}

/** Sign out a visitor Discord session so it never becomes the owner session. */
export const signOutVisitorSession = signOutOwner;

/**
 * If the current session came from Discord OAuth, return the visitor's
 * Discord identity (id, username, avatar, email); otherwise null.
 */
export async function captureDiscordIdentity() {
  if (!useSupabase()) return null;
  const { data, error } = await db().auth.getSession();
  if (error) throw error;
  const user = data?.session?.user;
  if (!user) return null;
  const discordIdentity = (user.identities || []).find((i) => i.provider === 'discord');
  if (!discordIdentity) return null;
  const meta = user.user_metadata || {};
  const identityData = discordIdentity.identity_data || {};
  const discordId = String(
    identityData.provider_id || meta.provider_id || meta.sub || '',
  ).trim();
  if (!discordId) return null;
  return {
    discord_id: discordId,
    name:
      meta.user_name ||
      meta.preferred_username ||
      meta.full_name ||
      meta.name ||
      identityData.user_name ||
      '',
    email: meta.email || identityData.email || '',
    avatar_url: meta.avatar_url || meta.picture || identityData.avatar_url || '',
  };
}

/* ------------------------------ mapping ------------------------------ */

function mapLinkRow(row) {
  if (!row) return null;
  return {
    ...row,
    // DB stores NULL for unlimited; the UI/MVP convention is 0 = unlimited.
    max_uses: row.max_uses ?? 0,
    uses: row.uses ?? 0,
    disabled: Boolean(row.disabled),
    request_email: Boolean(row.request_email),
    has_custom_auth: Boolean(row.has_custom_auth),
    custom_app_id: row.custom_app_id || null,
    style: normalizeStyle(row.style),
  };
}

function mapUserRow(row) {
  if (!row) return null;
  const linked = row.verify_links || {};
  return {
    id: row.id,
    link_id: row.link_id || null,
    owner_id: row.owner_id || null,
    link_token: linked.token || row.link_token || null,
    server_name: linked.server_name || row.server_name || '',
    name: row.name,
    discord_id: row.discord_id || null,
    email: row.email || null,
    email_shared: Boolean(row.email_shared),
    consent:
      row.consent ||
      (row.consent_at ? (row.email_shared ? 'agreed' : 'declined') : 'not_requested'),
    consent_at: row.consent_at || null,
    ip: row.ip || 'Unknown',
    email_hash: row.email_hash || null,
    verified_at: row.verified_at,
  };
}

function withDuplicateIp(users) {
  const ipOwners = new Map();
  for (const u of users) {
    if (!u.ip || u.ip === 'Unknown') continue;
    if (!ipOwners.has(u.ip)) ipOwners.set(u.ip, new Set());
    ipOwners.get(u.ip).add(u.email_hash || u.discord_id || u.id);
  }
  return users.map((u) => ({
    ...u,
    duplicate_ip: Boolean(u.ip && u.ip !== 'Unknown' && ipOwners.get(u.ip)?.size > 1),
  }));
}

const STATUS_ERRORS = {
  not_found: 'This verification link does not exist.',
  disabled: 'This verification link has been disabled by the server owner.',
  expired: 'This verification link has expired.',
  exhausted: 'This verification link has reached its maximum number of uses.',
};

function codeForRpcMessage(message) {
  const m = String(message || '').toLowerCase();
  if (m.includes('already verified')) return 'duplicate';
  if (m.includes('does not exist')) return 'not_found';
  if (m.includes('disabled')) return 'disabled';
  if (m.includes('expired')) return 'expired';
  if (m.includes('maximum number of uses')) return 'exhausted';
  if (m.includes('valid email')) return 'invalid';
  if (m.includes('enter your name')) return 'invalid';
  return 'error';
}

/* ---------------------------- subscription ---------------------------- */

/**
 * Current owner's plan. Site admins are always Premium. Beta safety:
 * if the subscription table/RPC is not applied in production yet, fail
 * OPEN as Premium beta so nobody is locked out of Custom Link Style
 * before Arena AI applies the migration; any other error is surfaced.
 * Local fallback (dev/tests) is Premium beta too.
 */
export async function getSubscription() {
  assertUsable();
  if (!useSupabase()) return betaSubscription();
  const user = await getCurrentSessionUser();
  if (!user) {
    throw new Error('You must sign in to use Verify. Please sign in and try again.');
  }
  if (isSiteAdminUser(user)) return resolvePlan({ user });
  const { data, error } = await db().rpc('get_my_subscription');
  if (error) {
    if (isMissingSubscriptionError(error)) return betaSubscription();
    throw error;
  }
  return resolvePlan({ subscription: data, user });
}

const PREMIUM_STYLE_ERROR =
  'Custom Link Style is a Premium feature. Open Subscription to activate Premium, or create the link with the default style.';

/** Gate: non-default style requires Premium (admins/beta included). */
async function assertStyleAllowed(style) {
  if (isDefaultStyle(style)) return;
  const subscription = await getSubscription();
  if (!canUseCustomStyle(subscription)) throw new Error(PREMIUM_STYLE_ERROR);
}

/* ------------------------------- Links ------------------------------- */

// If the production database has not had the style migration applied yet,
// say so plainly (Arena AI applies Supabase changes) instead of silently
// dropping the owner's custom style or falling back to localStorage.
export function styleStorageError(error) {
  const message = String(error?.message || error || '');
  const missingColumn =
    /style/i.test(message) &&
    /(column|schema cache|PGRST204|does not exist)/i.test(message);
  if (!missingColumn) return message;
  return (
    'Custom Link Style storage is not ready in the database yet. ' +
    'Arena AI must apply supabase/migrations/20261227222633_verify.sql ' +
    '(adds verify_links.style) in Supabase, then try again. ' +
    `Database said: ${message}`
  );
}


export async function listLinks() {
  assertUsable();
  if (useSupabase()) {
    const ownerId = await requireOwnerId();
    const { data, error } = await db()
      .from('verify_links')
      .select('*')
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(mapLinkRow);
  }
  return readLocal(LINKS_KEY).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function createLink({ server_name, expires_in_hours = 168, max_uses = 0, request_email = true, style = undefined }) {
  try { assertUsable(); } catch (e) { return { ok: false, error: e.message }; }
  const name = String(server_name || '').trim();
  if (!name) return { ok: false, error: 'Server name is required.' };
  const checkedStyle = validateStyle(style);
  if (!checkedStyle.ok) return { ok: false, error: checkedStyle.errors.join(' ') };
  const hours = Number(expires_in_hours);
  const maxUses = Math.max(0, Number(max_uses) || 0); // 0 = unlimited
  const expiresAt = hours !== 0 ? new Date(Date.now() + hours * 3600_000).toISOString() : null;

  if (useSupabase()) {
    let ownerId;
    try {
      ownerId = await requireOwnerId();
      await assertStyleAllowed(checkedStyle.style);
    } catch (e) { return { ok: false, error: e.message }; }
    const { data, error } = await db()
      .from('verify_links')
      .insert({
        owner_id: ownerId,
        server_name: name,
        token: randomToken(),
        request_email: Boolean(request_email),
        expires_at: expiresAt,
        max_uses: maxUses > 0 ? maxUses : null,
        // Default style is stored as {} so the database trigger can
        // tell Free links apart from Premium custom styles.
        style: isDefaultStyle(checkedStyle.style) ? {} : checkedStyle.style,
      })
      .select()
      .single();
    if (error) return { ok: false, error: styleStorageError(error) };
    return { ok: true, link: mapLinkRow(data) };
  }

  const link = {
    id: uid(),
    server_name: name,
    token: randomToken(),
    request_email: Boolean(request_email),
    expires_at: expiresAt,
    max_uses: maxUses,
    uses: 0,
    disabled: false,
    style: checkedStyle.style,
    created_at: new Date().toISOString(),
  };
  const links = readLocal(LINKS_KEY);
  links.push(link);
  writeLocal(LINKS_KEY, links);
  return { ok: true, link };
}

export async function getLinkByToken(token) {
  assertUsable();
  if (useSupabase()) {
    const { data, error } = await db().rpc('get_verify_link', { p_token: token });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return null;
    return mapLinkRow(row);
  }
  return readLocal(LINKS_KEY).find((l) => l.token === token) || null;
}

export async function setLinkDisabled(id, disabled) {
  assertUsable();
  if (useSupabase()) {
    await requireOwnerId();
    const { data, error } = await db()
      .from('verify_links')
      .update({ disabled: Boolean(disabled) })
      .eq('id', id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Link not found, or it does not belong to your account.');
    return mapLinkRow(data);
  }
  const links = readLocal(LINKS_KEY).map((l) =>
    l.id === id ? { ...l, disabled: Boolean(disabled) } : l,
  );
  writeLocal(LINKS_KEY, links);
  return links.find((l) => l.id === id) || null;
}

/** Save a link's Custom Link Site Style (owner-scoped, RLS-enforced). */
export async function updateLinkStyle(id, style) {
  assertUsable();
  const checkedStyle = validateStyle(style);
  if (!checkedStyle.ok) throw new Error(checkedStyle.errors.join(' '));
  if (useSupabase()) {
    const ownerId = await requireOwnerId();
    await assertStyleAllowed(checkedStyle.style);
    const { data, error } = await db()
      .from('verify_links')
      .update({ style: isDefaultStyle(checkedStyle.style) ? {} : checkedStyle.style })
      .eq('id', id)
      .eq('owner_id', ownerId)
      .select()
      .maybeSingle();
    if (error) throw new Error(styleStorageError(error));
    if (!data) throw new Error('Link not found, or it does not belong to your account.');
    return mapLinkRow(data);
  }
  const links = readLocal(LINKS_KEY).map((l) =>
    l.id === id ? { ...l, style: checkedStyle.style } : l,
  );
  writeLocal(LINKS_KEY, links);
  const updated = links.find((l) => l.id === id) || null;
  if (!updated) throw new Error('Link not found.');
  return mapLinkRow(updated);
}

export async function deleteLink(id) {
  assertUsable();
  if (useSupabase()) {
    await requireOwnerId();
    const { error } = await db().from('verify_links').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  writeLocal(LINKS_KEY, readLocal(LINKS_KEY).filter((l) => l.id !== id));
}

export function linkStatus(link, now = Date.now()) {
  if (!link) return 'not_found';
  if (link.disabled) return 'disabled';
  if (link.expires_at && new Date(link.expires_at).getTime() <= now) return 'expired';
  if (link.max_uses > 0 && link.uses >= link.max_uses) return 'exhausted';
  return 'active';
}

/* ------------------------------- Users ------------------------------- */

export async function listUsers() {
  assertUsable();
  if (useSupabase()) {
    const ownerId = await requireOwnerId();
    const { data, error } = await db()
      .from('verify_users')
      .select('*, verify_links(server_name, token)')
      .eq('owner_id', ownerId)
      .order('verified_at', { ascending: false });
    if (error) throw error;
    return withDuplicateIp((data || []).map(mapUserRow));
  }
  const users = readLocal(USERS_KEY).sort((a, b) =>
    b.verified_at.localeCompare(a.verified_at),
  );
  return withDuplicateIp(users);
}

/**
 * Register a verification through a link.
 * consent: 'agreed' | 'declined' | 'not_requested'
 * The email is stored only when consent === 'agreed'; its SHA-256 hash is
 * always stored so duplicates are blocked on both paths.
 */
export async function registerVerification({ token, name, email, discord_id = null, ip = 'Unknown', consent = 'not_requested' }) {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();

  try { assertUsable(); } catch (e) { return { ok: false, code: 'config', error: e.message }; }
  if (useSupabase()) {
    // Friendly pre-checks (the RPC re-validates atomically and locks the row).
    let link;
    try {
      link = await getLinkByToken(token);
    } catch (e) {
      return { ok: false, code: 'error', error: e?.message || 'Could not load this verification link.' };
    }
    const status = linkStatus(link);
    if (status !== 'active') {
      return { ok: false, code: status, error: STATUS_ERRORS[status] };
    }
    if (!cleanName) return { ok: false, code: 'invalid', error: 'Please enter your name.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, code: 'invalid', error: 'Please enter a valid email address.' };
    }
    const { data, error } = await db().rpc('submit_verification', {
      p_token: token,
      p_name: cleanName,
      p_discord_id: discord_id || null,
      p_email: cleanEmail,
      p_consent: consent,
      p_ip: ip || 'Unknown',
    });
    if (error) {
      return { ok: false, code: codeForRpcMessage(error.message), error: error.message };
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return { ok: false, code: 'error', error: 'Verification failed. Please try again.' };
    }
    const user = mapUserRow({
      ...row,
      verify_links: { token: link.token, server_name: link.server_name },
    });
    return { ok: true, user, link: { ...link, uses: (link.uses || 0) + 1 } };
  }

  // Local fallback (no Supabase env configured) — original MVP behavior.
  const link = readLocal(LINKS_KEY).find((l) => l.token === token) || null;
  const status = linkStatus(link);
  if (status === 'not_found') return { ok: false, code: 'not_found', error: STATUS_ERRORS.not_found };
  if (status === 'disabled') return { ok: false, code: 'disabled', error: STATUS_ERRORS.disabled };
  if (status === 'expired') return { ok: false, code: 'expired', error: STATUS_ERRORS.expired };
  if (status === 'exhausted') return { ok: false, code: 'exhausted', error: STATUS_ERRORS.exhausted };

  if (!cleanName) return { ok: false, code: 'invalid', error: 'Please enter your name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, code: 'invalid', error: 'Please enter a valid email address.' };
  }

  const users = readLocal(USERS_KEY);
  const hash = await emailHash(cleanEmail);
  const duplicate = users.some(
    (u) =>
      u.link_token === token &&
      (u.email_hash === hash || (discord_id && u.discord_id && u.discord_id === discord_id)),
  );
  if (duplicate) {
    return { ok: false, code: 'duplicate', error: 'You have already verified with this link.' };
  }

  const agreed = consent === 'agreed';
  const user = {
    id: uid(),
    link_token: token,
    server_name: link.server_name,
    name: cleanName,
    discord_id: discord_id || null,
    email: agreed ? cleanEmail : null,
    email_shared: agreed,
    consent,
    ip: ip || 'Unknown',
    email_hash: hash,
    verified_at: new Date().toISOString(),
  };
  users.push(user);
  writeLocal(USERS_KEY, users);

  const links = readLocal(LINKS_KEY).map((l) =>
    l.id === link.id ? { ...l, uses: l.uses + 1 } : l,
  );
  writeLocal(LINKS_KEY, links);

  return { ok: true, user, link: { ...link, uses: link.uses + 1 } };
}

export async function stats() {
  const links = await listLinks();
  const users = await listUsers();
  return {
    total_links: links.length,
    active_links: links.filter((l) => linkStatus(l) === 'active').length,
    total_users: users.length,
    shared_emails: users.filter((u) => u.email_shared).length,
    recent_users: users.slice(0, 8),
  };
}

/* ------------------------- Custom Auth (owner bot) ------------------------- */
//
// Each owner can register their OWN Discord application (Application ID
// + OAuth Secret). Visitors of that owner's links then verify through
// the owner's app via the "Run Your Auth" button: Discord redirects to
// the discord-exchange edge function, which exchanges the code with the
// owner's secret server-side (the secret never reaches the browser) and
// stores a one-time code the verify page claims exactly once. Premium
// only (enforced by RLS + assertBotAllowed; admins always allowed).

const PREMIUM_BOT_ERROR =
  'Custom Auth is a Premium feature. Open Subscription to activate Premium.';

export const DISCORD_EXCHANGE_REDIRECT_URI = SUPABASE_URL
  ? `${SUPABASE_URL}/functions/v1/discord-exchange`
  : '';

export function buildCustomAuthUrl({ token, applicationId, origin, test = false, ownerId = null }) {
  const payload = { t: token, o: origin };
  if (test) { payload.test = true; payload.owner = ownerId; }
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  const state = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const params = new URLSearchParams({
    client_id: String(applicationId || ''),
    redirect_uri: DISCORD_EXCHANGE_REDIRECT_URI,
    response_type: 'code',
    scope: 'identify email',
    state,
  });
  return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
}

async function assertBotAllowed() {
  const subscription = await getSubscription();
  if (!subscription?.isPremium) throw new Error(PREMIUM_BOT_ERROR);
}

function botPublicShape(row) {
  if (!row) return { configured: false, application_id: '', has_bot_token: false, updated_at: null };
  return {
    configured: true,
    application_id: row.application_id || '',
    has_bot_token: Boolean(row.bot_token),
    updated_at: row.updated_at || null,
  };
}

export async function getMyBot() {
  assertUsable();
  if (!useSupabase()) return botPublicShape(readLocal(BOT_KEY)[0]);
  const user = await getCurrentSessionUser();
  if (!user) throw new Error('You must sign in to use Verify. Please sign in and try again.');
  const { data, error } = await db()
    .from('owner_bots')
    .select('application_id, bot_token, updated_at')
    .eq('owner_id', user.id)
    .maybeSingle();
  if (error) throw error;
  return botPublicShape(data);
}

export async function saveMyBot({ application_id, client_secret, bot_token }) {
  assertUsable();
  const appId = String(application_id || '').trim();
  if (!/^\d{17,20}$/.test(appId)) {
    throw new Error('Application ID must be the numeric ID from your Discord application (17-20 digits).');
  }
  await assertBotAllowed();
  const cleanSecret = String(client_secret || '').trim();
  const cleanToken = String(bot_token || '').trim();

  if (!useSupabase()) {
    const prev = readLocal(BOT_KEY)[0] || {};
    if (!cleanSecret && !prev.client_secret) throw new Error('OAuth Secret is required.');
    const row = {
      application_id: appId,
      client_secret: cleanSecret || prev.client_secret,
      bot_token: cleanToken || prev.bot_token || null,
      updated_at: new Date().toISOString(),
    };
    writeLocal(BOT_KEY, [row]);
    return botPublicShape(row);
  }

  const user = await getCurrentSessionUser();
  if (!user) throw new Error('You must sign in to use Verify. Please sign in and try again.');
  let secret = cleanSecret;
  let token = cleanToken || null;
  if (!secret || !token) {
    // Keep previously saved credentials when the fields are left blank.
    const { data: existing } = await db()
      .from('owner_bots')
      .select('client_secret, bot_token')
      .eq('owner_id', user.id)
      .maybeSingle();
    if (!secret) secret = existing?.client_secret || '';
    if (!token) token = existing?.bot_token || null;
  }
  if (!secret) throw new Error('OAuth Secret is required.');
  const { data, error } = await db()
    .from('owner_bots')
    .upsert(
      { owner_id: user.id, application_id: appId, client_secret: secret, bot_token: token, updated_at: new Date().toISOString() },
      { onConflict: 'owner_id' },
    )
    .select('application_id, bot_token, updated_at')
    .single();
  if (error) {
    if (error.code === '42501' || /row-level security/i.test(error.message || '')) {
      throw new Error(PREMIUM_BOT_ERROR);
    }
    throw error;
  }
  return botPublicShape(data);
}

export async function deleteMyBot() {
  assertUsable();
  if (!useSupabase()) {
    writeLocal(BOT_KEY, []);
    return;
  }
  const user = await getCurrentSessionUser();
  if (!user) throw new Error('You must sign in to use Verify. Please sign in and try again.');
  const { error } = await db().from('owner_bots').delete().eq('owner_id', user.id);
  if (error) throw error;
}

/** Claim a one-time Custom Auth code from the discord-exchange edge function. */
export async function claimCustomDiscord(code) {
  if (!useSupabase() || !SUPABASE_URL) return null;
  const res = await fetch(`${SUPABASE_URL}/functions/v1/discord-exchange`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(SUPABASE_ANON_KEY ? { apikey: SUPABASE_ANON_KEY } : {}),
    },
    body: JSON.stringify({ action: 'claim', code }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || 'Discord login failed. Please try again.');
  return data;
}

/**
 * Record that this browser opened a verification link (entry IP for
 * the owner's Link visits list). Best-effort and de-duped per token
 * per session; the edge middleware also records server-side on
 * /verify/<token> hits, and the RPC upserts by (link, ip).
 */
export async function recordLinkVisit(token) {
  if (!useSupabase() || !token) return;
  try {
    if (sessionStorage.getItem('verify_visit_recorded') === token) return;
    sessionStorage.setItem('verify_visit_recorded', token);
    const ip = await fetchPublicIp();
    await db().rpc('record_link_visit', { p_token: token, p_ip: ip });
  } catch { /* visits are best-effort; entry capture must never block the page */ }
}

/** Owner-scoped link-entry visits (IP, first/last seen) for All Users. */
export async function getMyLinkVisits() {
  assertUsable();
  if (!useSupabase()) return [];
  const { data, error } = await db().rpc('get_my_link_visits');
  if (error) {
    if (/does not exist|schema cache/i.test(error.message || '')) {
      throw new Error('Link visits are not available yet: the database migration has not been applied in Supabase.');
    }
    throw error;
  }
  return Array.isArray(data) ? data : [];
}

/* --------------------------------- IP --------------------------------- */

export async function fetchPublicIp(timeoutMs = 4000) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch('https://api.ipify.org?format=json', { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return 'Unknown';
    const data = await res.json();
    return data && data.ip ? String(data.ip) : 'Unknown';
  } catch {
    return 'Unknown';
  }
}

/* ------------------------- Bot verification ------------------------- */
// ZigZag bot flow: .send posts a Verify Now button; pressing it creates a
// one-time session (bot side, service role) and DMs/ephemerally replies a
// https://api.desv.online/#/bot-verify/<token> link bound to that member.
// The page requires Discord sign-in matching the session's Discord ID and
// a fixed Agree screen before complete_bot_verification stores a salted
// IP hash (never the raw IP, never the email) for alt detection.

export async function getBotVerifySession(token) {
  assertUsable();
  if (!useSupabase()) throw new Error(SUPABASE_CONFIG_ERROR);
  const { data, error } = await db().rpc('get_bot_verify_session', { p_token: token });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row || null;
}

export async function completeBotVerification({ token, ip, email, consent }) {
  assertUsable();
  if (!useSupabase()) throw new Error(SUPABASE_CONFIG_ERROR);
  if (consent !== 'agreed') return { status: 'no_consent', guild_name: null };
  const { data, error } = await db().rpc('complete_bot_verification', {
    p_token: token,
    p_ip: ip || 'Unknown',
    p_email: email || null,
    p_consent: consent,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row || { status: 'error', guild_name: null };
}

/**
 * Bot verifications for All Users. Server-side, rows return only when the
 * signed-in Discord ID equals the server owner stored on the session,
 * or the signed-in Discord username is mrd.dev; any other account gets
 * an empty list; a missing migration throws so the page can say so instead of showing a silent empty section. The
 * dashboard route itself is login-gated, so this is never public data.
 */
export async function listMyBotVerifications() {
  assertUsable();
  if (!useSupabase()) return [];
  const { data, error } = await db().rpc('get_my_bot_verifications');
  if (error) {
    if (/does not exist|schema cache/i.test(error.message || '')) {
      throw new Error('Bot verifications are not available yet: the bot-verify database migration has not been applied in Supabase.');
    }
    throw error;
  }
  return Array.isArray(data) ? data : [];
}
