// "Download Users" export: Users.zip with one <name>.json file per
// registered user. Each JSON is the same public record shown in the
// All Users details view, minus the link token (never exported) and
// never the email_hash. Email is included only when the visitor agreed
// to share it (email_shared), otherwise null.

import { createZip } from './zip.js';

/** Public record for one verified user, as exported in Users.zip. */
export function publicUserRecord(u) {
  return {
    id: u.id,
    name: u.name,
    discord_id: u.discord_id || null,
    email: u.email_shared ? u.email : null,
    email_shared: Boolean(u.email_shared),
    consent: u.consent,
    ip: u.ip,
    server_name: u.server_name,
    duplicate_ip: Boolean(u.duplicate_ip),
    verified_at: u.verified_at,
  };
}

const RESERVED_NAMES = new Set([
  'con', 'prn', 'aux', 'nul',
  'com1', 'com2', 'com3', 'com4', 'com5', 'com6', 'com7', 'com8', 'com9',
  'lpt1', 'lpt2', 'lpt3', 'lpt4', 'lpt5', 'lpt6', 'lpt7', 'lpt8', 'lpt9',
]);

/** Filesystem-safe base name (no extension) for a user's JSON file. */
export function sanitizeFileBaseName(value) {
  const cleaned = String(value || '')
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/-+/g, '-')
    .trim()
    .replace(/^[.\s-]+|[.\s-]+$/g, '')
    .slice(0, 80)
    .trim()
    .replace(/^[.\s-]+|[.\s-]+$/g, '');
  if (!cleaned) return '';
  return RESERVED_NAMES.has(cleaned.toLowerCase()) ? `${cleaned}_` : cleaned;
}

/**
 * One unique <name>.json filename per user, in order. Duplicates get
 * -2, -3, ... suffixes; empty/unsafe names fall back to discord_id,
 * then the user id, then "user".
 */
export function userJsonFileNames(users) {
  const used = new Set();
  return users.map((u) => {
    const base =
      sanitizeFileBaseName(u.name) ||
      sanitizeFileBaseName(u.discord_id) ||
      sanitizeFileBaseName(u.id) ||
      'user';
    let candidate = `${base}.json`;
    for (let n = 2; used.has(candidate.toLowerCase()); n++) {
      candidate = `${base}-${n}.json`;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

/** Build Users.zip (Uint8Array): one JSON file per registered user. */
export function buildUsersZip(users) {
  const names = userJsonFileNames(users);
  return createZip(
    users.map((u, i) => ({
      name: names[i],
      content: `${JSON.stringify(publicUserRecord(u), null, 2)}\n`,
    })),
  );
}
