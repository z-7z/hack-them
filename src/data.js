// Verify data layer.
//
// When VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are set on the host,
// everything is stored in Supabase (verify_links / verify_users) behind
// Row Level Security, with visitors validated server-side by the
// submit_verification RPC. When they are absent, a localStorage fallback
// keeps the same exported signatures working for local development and
// node tests (tests/data.test.mjs).
//
// Record shapes kept compatible with the previous localStorage MVP:
//   verify_links: id, server_name, token, request_email, expires_at,
//                 max_uses, uses, disabled, created_at
//   verify_users: id, link_token, server_name, name, discord_id, email,
//                 email_shared, consent, ip, verified_at (+ email_hash)
//
// `email` is only stored when the visitor agreed to share it
// (email_shared = true, consent = 'agreed'). A one-way SHA-256
// `email_hash` of the lowercased email is always kept so the same email
// cannot verify twice on one link even after a "Disagree".

import { supabase, isSupabaseConfigured } from './supabase.js';

const useSupabase = () => isSupabaseConfigured && Boolean(supabase);

/* --------------------------- local fallback --------------------------- */

const LINKS_KEY = 'verify_links_v1';
const USERS_KEY = 'verify_users_v1';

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
  storage().removeItem(LINKS_KEY);
  storage().removeItem(USERS_KEY);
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
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user?.id || null;
}

export function subscribeOwnerAuth(callback) {
  if (!useSupabase()) {
    callback(null);
    return () => {};
  }
  let mounted = true;
  supabase.auth
    .getSession()
    .then(({ data }) => {
      if (mounted) callback(data.session?.user || null);
    })
    .catch(() => {
      if (mounted) callback(null);
    });
  const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user || null);
  });
  return () => {
    mounted = false;
    listener.subscription.unsubscribe();
  };
}

export async function signInOwnerEmail(email, password) {
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signUpOwnerEmail(email, password, emailRedirectTo) {
  return supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo },
  });
}

export async function signInWithDiscord(redirectTo) {
  if (!useSupabase()) throw new Error('Discord login is not configured yet.');
  return supabase.auth.signInWithOAuth({
    provider: 'discord',
    options: { redirectTo },
  });
}

export async function signOutOwner() {
  if (useSupabase()) await supabase.auth.signOut();
}

/**
 * If the current session came from Discord OAuth, return the visitor's
 * Discord identity (id, username, avatar, email); otherwise null.
 */
export async function captureDiscordIdentity() {
  if (!useSupabase()) return null;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;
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

/* ------------------------------- Links ------------------------------- */

export async function listLinks() {
  if (useSupabase()) {
    const ownerId = await currentOwnerId();
    if (!ownerId) return [];
    const { data, error } = await supabase
      .from('verify_links')
      .select('*')
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(mapLinkRow);
  }
  return readLocal(LINKS_KEY).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function createLink({ server_name, expires_in_hours = 168, max_uses = 0, request_email = true }) {
  const name = String(server_name || '').trim();
  if (!name) return { ok: false, error: 'Server name is required.' };
  const hours = Number(expires_in_hours);
  const maxUses = Math.max(0, Number(max_uses) || 0); // 0 = unlimited
  const expiresAt = hours !== 0 ? new Date(Date.now() + hours * 3600_000).toISOString() : null;

  if (useSupabase()) {
    const ownerId = await currentOwnerId();
    if (!ownerId) return { ok: false, error: 'Please sign in as the owner to create a link.' };
    const { data, error } = await supabase
      .from('verify_links')
      .insert({
        owner_id: ownerId,
        server_name: name,
        token: randomToken(),
        request_email: Boolean(request_email),
        expires_at: expiresAt,
        max_uses: maxUses > 0 ? maxUses : null,
      })
      .select()
      .single();
    if (error) return { ok: false, error: error.message };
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
    created_at: new Date().toISOString(),
  };
  const links = readLocal(LINKS_KEY);
  links.push(link);
  writeLocal(LINKS_KEY, links);
  return { ok: true, link };
}

export async function getLinkByToken(token) {
  if (useSupabase()) {
    const { data, error } = await supabase.rpc('get_verify_link', { p_token: token });
    if (error || !data || data.length === 0) return null;
    return mapLinkRow(data[0]);
  }
  return readLocal(LINKS_KEY).find((l) => l.token === token) || null;
}

export async function setLinkDisabled(id, disabled) {
  if (useSupabase()) {
    const { data, error } = await supabase
      .from('verify_links')
      .update({ disabled: Boolean(disabled) })
      .eq('id', id)
      .select()
      .maybeSingle();
    if (error) return null;
    return mapLinkRow(data);
  }
  const links = readLocal(LINKS_KEY).map((l) =>
    l.id === id ? { ...l, disabled: Boolean(disabled) } : l,
  );
  writeLocal(LINKS_KEY, links);
  return links.find((l) => l.id === id) || null;
}

export async function deleteLink(id) {
  if (useSupabase()) {
    await supabase.from('verify_links').delete().eq('id', id);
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
  if (useSupabase()) {
    const ownerId = await currentOwnerId();
    if (!ownerId) return [];
    const { data, error } = await supabase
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

  if (useSupabase()) {
    // Friendly pre-checks (the RPC re-validates atomically and locks the row).
    const link = await getLinkByToken(token);
    const status = linkStatus(link);
    if (status !== 'active') {
      return { ok: false, code: status, error: STATUS_ERRORS[status] };
    }
    if (!cleanName) return { ok: false, code: 'invalid', error: 'Please enter your name.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, code: 'invalid', error: 'Please enter a valid email address.' };
    }
    const { data, error } = await supabase.rpc('submit_verification', {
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
    const row = data && data[0];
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
