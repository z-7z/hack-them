// Verify data layer.
//
// MVP storage is localStorage. Every record uses Supabase-ready field names so
// the database can be swapped in later without UI changes:
//
//   verify_links: id, server_name, token, request_email, expires_at,
//                 max_uses, uses, disabled, created_at
//   verify_users: id, link_token, server_name, name, discord_id, email,
//                 email_shared, consent, ip, verified_at
//
// `email` is only stored when the visitor agreed to share it
// (email_shared = true). A one-way `email_hash` is kept internally so the
// same email cannot verify twice on one link even after a "Disagree".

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

function read(key) {
  try {
    const raw = storage().getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(key, rows) {
  storage().setItem(key, JSON.stringify(rows));
}

export function resetAll() {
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

// FNV-1a hash — duplicate detection only, never shown in the UI.
export function emailHash(email) {
  const s = String(email || '').trim().toLowerCase();
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    h1 = Math.imul(h1 ^ s.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ s.charCodeAt(s.length - 1 - i), 0x811c9dc5) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

/* ------------------------------- Links ------------------------------- */

export function listLinks() {
  return read(LINKS_KEY).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function createLink({ server_name, expires_in_hours = 168, max_uses = 0, request_email = true }) {
  const name = String(server_name || '').trim();
  if (!name) return { ok: false, error: 'Server name is required.' };
  const hours = Number(expires_in_hours);
  const link = {
    id: uid(),
    server_name: name,
    token: randomToken(),
    request_email: Boolean(request_email),
    expires_at: hours !== 0 ? new Date(Date.now() + hours * 3600_000).toISOString() : null,
    max_uses: Math.max(0, Number(max_uses) || 0), // 0 = unlimited
    uses: 0,
    disabled: false,
    created_at: new Date().toISOString(),
  };
  const links = read(LINKS_KEY);
  links.push(link);
  write(LINKS_KEY, links);
  return { ok: true, link };
}

export function getLinkByToken(token) {
  return read(LINKS_KEY).find((l) => l.token === token) || null;
}

export function setLinkDisabled(id, disabled) {
  const links = read(LINKS_KEY).map((l) => (l.id === id ? { ...l, disabled: Boolean(disabled) } : l));
  write(LINKS_KEY, links);
  return links.find((l) => l.id === id) || null;
}

export function deleteLink(id) {
  write(LINKS_KEY, read(LINKS_KEY).filter((l) => l.id !== id));
}

export function linkStatus(link, now = Date.now()) {
  if (!link) return 'not_found';
  if (link.disabled) return 'disabled';
  if (link.expires_at && new Date(link.expires_at).getTime() <= now) return 'expired';
  if (link.max_uses > 0 && link.uses >= link.max_uses) return 'exhausted';
  return 'active';
}

/* ------------------------------- Users ------------------------------- */

export function listUsers() {
  const users = read(USERS_KEY).sort((a, b) => b.verified_at.localeCompare(a.verified_at));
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

/**
 * Register a verification through a link.
 * consent: 'agreed' | 'declined' | 'not_requested'
 * The email is stored only when consent === 'agreed'.
 */
export function registerVerification({ token, name, email, discord_id = null, ip = 'Unknown', consent = 'not_requested' }) {
  const link = getLinkByToken(token);
  const status = linkStatus(link);
  if (status === 'not_found') return { ok: false, code: 'not_found', error: 'This verification link does not exist.' };
  if (status === 'disabled') return { ok: false, code: 'disabled', error: 'This verification link has been disabled by the server owner.' };
  if (status === 'expired') return { ok: false, code: 'expired', error: 'This verification link has expired.' };
  if (status === 'exhausted') return { ok: false, code: 'exhausted', error: 'This verification link has reached its maximum number of uses.' };

  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanName) return { ok: false, code: 'invalid', error: 'Please enter your name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, code: 'invalid', error: 'Please enter a valid email address.' };
  }

  const users = read(USERS_KEY);
  const hash = emailHash(cleanEmail);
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
  write(USERS_KEY, users);

  const links = read(LINKS_KEY).map((l) => (l.id === link.id ? { ...l, uses: l.uses + 1 } : l));
  write(LINKS_KEY, links);

  return { ok: true, user, link: { ...link, uses: link.uses + 1 } };
}

export function stats() {
  const links = listLinks();
  const users = listUsers();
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
