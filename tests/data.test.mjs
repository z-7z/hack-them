import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  createLink,
  getLinkByToken,
  linkStatus,
  listUsers,
  registerVerification,
  resetAll,
  setLinkDisabled,
  stats,
} from '../src/data.js';
import { API_ORIGIN, VERIFY_LINK_ORIGIN, verifyLinkUrl } from '../src/config.js';

beforeEach(async () => { await resetAll(); });

test('create link -> Agree registration stores email + IP and appears in All Users', async () => {
  const { ok, link } = await createLink({ server_name: 'Astral', expires_in_hours: 24, max_uses: 0, request_email: true });
  assert.equal(ok, true);
  assert.ok(link.token.length >= 20);

  const res = await registerVerification({
    token: link.token, name: 'Gimie', email: 'Owner@Example.com', ip: '203.0.113.7', consent: 'agreed',
  });
  assert.equal(res.ok, true);
  assert.equal(res.user.email, 'owner@example.com');
  assert.equal(res.user.email_shared, true);
  assert.equal(res.user.ip, '203.0.113.7');

  const users = await listUsers();
  assert.equal(users.length, 1);
  assert.equal(users[0].email, 'owner@example.com');
  assert.equal((await getLinkByToken(link.token)).uses, 1);
  assert.equal((await stats()).total_users, 1);
});

test('Disagree completes verification without storing the email', async () => {
  const { link } = await createLink({ server_name: 'Astral', request_email: true });
  const res = await registerVerification({
    token: link.token, name: 'Guest', email: 'guest@example.com', ip: '203.0.113.8', consent: 'declined',
  });
  assert.equal(res.ok, true);
  assert.equal(res.user.email, null);
  assert.equal(res.user.email_shared, false);
  assert.equal((await await listUsers())[0].email, null);
});

test('same email cannot verify twice on one link (Agree or Disagree)', async () => {
  const { link } = await createLink({ server_name: 'Astral', request_email: true });
  await registerVerification({ token: link.token, name: 'A', email: 'a@example.com', ip: '1.1.1.1', consent: 'declined' });
  const again = await registerVerification({ token: link.token, name: 'A', email: 'A@example.com', ip: '2.2.2.2', consent: 'agreed' });
  assert.equal(again.ok, false);
  assert.equal(again.code, 'duplicate');
  assert.equal((await listUsers()).length, 1);
});

test('duplicate IP across accounts is flagged, not blocked', async () => {
  const { link } = await createLink({ server_name: 'Astral', request_email: true });
  await registerVerification({ token: link.token, name: 'A', email: 'a@example.com', ip: '9.9.9.9', consent: 'agreed' });
  await registerVerification({ token: link.token, name: 'B', email: 'b@example.com', ip: '9.9.9.9', consent: 'agreed' });
  const users = await listUsers();
  assert.equal(users.length, 2);
  assert.ok(users.every((u) => u.duplicate_ip));
});

test('expired, disabled, exhausted and unknown links are rejected', async () => {
  const expired = (await createLink({ server_name: 'Old', expires_in_hours: -1 })).link;
  assert.equal(linkStatus(expired), 'expired');
  assert.equal(
    (await registerVerification({ token: expired.token, name: 'A', email: 'a@example.com', consent: 'agreed' })).code,
    'expired',
  );

  const disabled = (await createLink({ server_name: 'Off' })).link;
  await setLinkDisabled(disabled.id, true);
  assert.equal(
    (await registerVerification({ token: disabled.token, name: 'A', email: 'a@example.com', consent: 'agreed' })).code,
    'disabled',
  );

  const capped = (await createLink({ server_name: 'Cap', max_uses: 1 })).link;
  assert.equal((await registerVerification({ token: capped.token, name: 'A', email: 'a@example.com', consent: 'agreed' })).ok, true);
  assert.equal(
    (await registerVerification({ token: capped.token, name: 'B', email: 'b@example.com', consent: 'agreed' })).code,
    'exhausted',
  );

  assert.equal(
    (await registerVerification({ token: 'doesnotexist', name: 'A', email: 'a@example.com', consent: 'agreed' })).code,
    'not_found',
  );
});

/* ---- production-mode behavior: no silent fallback, errors propagate ---- */
import {
  listLinks,
  resolveStorageMode,
  storageMode,
  __setSupabaseClientForTests,
  __setForceProductionForTests,
} from '../src/data.js';

test('storage mode: production without Supabase config is a config error, never local', () => {
  assert.equal(resolveStorageMode({ configured: true, isProd: true }), 'supabase');
  assert.equal(resolveStorageMode({ configured: true, isProd: false }), 'supabase');
  assert.equal(resolveStorageMode({ configured: false, isProd: true }), 'config-error');
  assert.equal(resolveStorageMode({ configured: false, isProd: false }), 'local');
});

test('production build without env: list functions throw instead of returning []', async () => {
  __setSupabaseClientForTests(null);
  __setForceProductionForTests(true);
  try {
    assert.equal(storageMode(), 'config-error');
    await assert.rejects(() => listLinks(), /not configured/);
    await assert.rejects(() => listUsers(), /not configured/);
    await assert.rejects(() => getLinkByToken('abc'), /not configured/);
    const created = await createLink({ server_name: 'X' });
    assert.equal(created.ok, false);
    assert.match(created.error, /not configured/);
  } finally {
    __setForceProductionForTests(false);
  }
});

function mockClient({ session = null, queryResult = { data: [], error: null }, rpcResult = { data: null, error: null } } = {}) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    order: () => Promise.resolve(queryResult),
  };
  return {
    auth: { getSession: async () => ({ data: { session }, error: null }) },
    from: () => chain,
    rpc: async () => rpcResult,
  };
}

test('Supabase mode without a session: list functions throw (login is mandatory)', async () => {
  __setSupabaseClientForTests(mockClient({ session: null }));
  try {
    assert.equal(storageMode(), 'supabase');
    await assert.rejects(() => listLinks(), /sign in/);
    await assert.rejects(() => listUsers(), /sign in/);
  } finally {
    __setSupabaseClientForTests(null);
  }
});

test('Supabase query errors propagate with the real message', async () => {
  const session = { user: { id: 'owner-1' } };
  __setSupabaseClientForTests(mockClient({
    session,
    queryResult: { data: null, error: new Error('relation "verify_links" does not exist') },
  }));
  try {
    await assert.rejects(() => listLinks(), /verify_links/);
    await assert.rejects(() => listUsers(), /verify_links/);
  } finally {
    __setSupabaseClientForTests(null);
  }
});

test('getLinkByToken accepts RPC object or array shape and throws on RPC error', async () => {
  const row = {
    id: 'l1', server_name: 'Astral', token: 'tok', request_email: true,
    expires_at: null, max_uses: null, uses: 2, disabled: false,
    created_at: new Date().toISOString(),
  };
  __setSupabaseClientForTests(mockClient({ rpcResult: { data: row, error: null } }));
  try {
    const link = await getLinkByToken('tok');
    assert.equal(link.server_name, 'Astral');
    assert.equal(link.max_uses, 0); // NULL in DB = unlimited in UI
  } finally {
    __setSupabaseClientForTests(null);
  }
  __setSupabaseClientForTests(mockClient({
    rpcResult: { data: null, error: new Error('function get_verify_link does not exist') },
  }));
  try {
    await assert.rejects(() => getLinkByToken('tok'), /get_verify_link/);
  } finally {
    __setSupabaseClientForTests(null);
  }
});

test('registerVerification surfaces the real RPC error message', async () => {
  const linkRow = {
    id: 'l1', server_name: 'Astral', token: 'tok', request_email: true,
    expires_at: null, max_uses: null, uses: 0, disabled: false,
    created_at: new Date().toISOString(),
  };
  const client = mockClient({});
  client.rpc = async (name) =>
    name === 'get_verify_link'
      ? { data: [linkRow], error: null }
      : { data: null, error: new Error('You have already verified with this link.') };
  __setSupabaseClientForTests(client);
  try {
    const res = await registerVerification({
      token: 'tok', name: 'A', email: 'a@example.com', ip: '1.2.3.4', consent: 'agreed',
    });
    assert.equal(res.ok, false);
    assert.equal(res.code, 'duplicate');
    assert.match(res.error, /already verified/);
  } finally {
    __setSupabaseClientForTests(null);
  }
});

/* ---- Discord OAuth callback: PKCE + hash routing ---- */
import { parseAuthCallback, cleanAuthErrorUrl } from '../src/auth-callback.js';
import { SUPABASE_AUTH_OPTIONS } from '../src/supabase.js';

test('auth client uses PKCE so OAuth returns ?code= and hash routes survive', () => {
  assert.equal(SUPABASE_AUTH_OPTIONS.flowType, 'pkce');
  assert.equal(SUPABASE_AUTH_OPTIONS.detectSessionInUrl, true);
  assert.equal(SUPABASE_AUTH_OPTIONS.persistSession, true);
});

test('PKCE callback: code in query, hash route preserved, no error', () => {
  const parsed = parseAuthCallback('https://zeox.xyz/?code=abc123#/dashboard');
  assert.equal(parsed.code, 'abc123');
  assert.equal(parsed.message, null);
  const verify = parseAuthCallback('https://zeox.xyz/?code=xyz#/verify/Token123');
  assert.equal(verify.code, 'xyz');
  assert.equal(verify.message, null);
});

test('callback error in query is surfaced with its description', () => {
  const parsed = parseAuthCallback(
    'https://zeox.xyz/?error=access_denied&error_code=oauth_error&error_description=User+cancelled+login#/dashboard',
  );
  assert.equal(parsed.error, 'access_denied');
  assert.match(parsed.message, /Discord login failed: User cancelled login/);
});

test('callback error in hash fragment is surfaced (implicit/provider errors)', () => {
  const parsed = parseAuthCallback(
    'https://zeox.xyz/#error=server_error&error_description=Unable+to+exchange+external+code',
  );
  assert.match(parsed.message, /Unable to exchange external code/);
});

test('hash routes are not mistaken for auth parameters', () => {
  for (const url of ['https://zeox.xyz/#/dashboard', 'https://zeox.xyz/#/verify/AbC123', 'https://zeox.xyz/']) {
    assert.equal(parseAuthCallback(url).message, null);
    assert.equal(parseAuthCallback(url).code, null);
  }
});

test('cleaning error params preserves hash route and PKCE code', () => {
  assert.equal(
    cleanAuthErrorUrl('https://zeox.xyz/?error=access_denied&error_description=Nope#/verify/AbC123'),
    'https://zeox.xyz/#/verify/AbC123',
  );
  assert.equal(
    cleanAuthErrorUrl('https://zeox.xyz/?code=abc123&error=x#/dashboard'),
    'https://zeox.xyz/?code=abc123#/dashboard',
  );
  assert.equal(
    cleanAuthErrorUrl('https://zeox.xyz/#error=server_error&error_description=Boom'),
    'https://zeox.xyz/#/dashboard',
  );
});

/* ---- routing: public landing, gated app, verify links ---- */
import { parseRouteHash, GATED_PAGES } from '../src/routing.js';

test('root route is the public landing page', () => {
  assert.deepEqual(parseRouteHash(''), { page: 'landing' });
  assert.deepEqual(parseRouteHash('#'), { page: 'landing' });
  assert.deepEqual(parseRouteHash('#/'), { page: 'landing' });
  assert.deepEqual(parseRouteHash('#/unknown'), { page: 'landing' });
});

test('app pages keep their routes and stay login-gated', () => {
  assert.deepEqual(parseRouteHash('#/login'), { page: 'login' });
  assert.deepEqual(parseRouteHash('#/dashboard'), { page: 'dashboard' });
  assert.deepEqual(parseRouteHash('#/create'), { page: 'create' });
  assert.deepEqual(parseRouteHash('#/users'), { page: 'users' });
  assert.deepEqual(parseRouteHash('#/subscription'), { page: 'subscription' });
  assert.deepEqual(parseRouteHash('#/custom-auth'), { page: 'custom-auth' });
  assert.deepEqual(GATED_PAGES, ['dashboard', 'create', 'users', 'subscription', 'custom-auth']);
  assert.equal(GATED_PAGES.includes('landing'), false);
  assert.equal(GATED_PAGES.includes('login'), false);
});

test('verify links still parse with their token', () => {
  assert.deepEqual(parseRouteHash('#/verify/AbC123xYz'), { page: 'verify', token: 'AbC123xYz' });
});

/* ---- site admins credit + Download Users ZIP export ---- */
import { SITE_ADMINS, SITE_ADMINS_LABEL } from '../src/admins.js';
import { crc32, createZip } from '../src/zip.js';
import {
  buildUsersZip,
  publicUserRecord,
  sanitizeFileBaseName,
  userJsonFileNames,
} from '../src/users-export.js';

test('site admins are the footer credit list, not a feature gate', () => {
  assert.deepEqual(SITE_ADMINS, ['hash.lua', 'mrd.dev', 'uyk2']);
  assert.equal(SITE_ADMINS_LABEL, 'Site admins: hash.lua \u00b7 mrd.dev \u00b7 uyk2');
});

test('listUsers stays owner-scoped for every signed-in owner', async () => {
  const eqCalls = [];
  const chain = {
    select: () => chain,
    eq: (col, val) => { eqCalls.push([col, val]); return chain; },
    order: () => Promise.resolve({ data: [], error: null }),
  };
  const clientFor = (user) => ({
    auth: { getSession: async () => ({ data: { session: { user } }, error: null }) },
    from: () => chain,
    rpc: async () => ({ data: null, error: null }),
  });
  try {
    // Even a site admin downloads only their own links' users.
    __setSupabaseClientForTests(clientFor({ id: 'admin-1', user_metadata: { user_name: 'mrd.dev' } }));
    await listUsers();
    assert.deepEqual(eqCalls, [['owner_id', 'admin-1']]);

    __setSupabaseClientForTests(clientFor({ id: 'owner-1', user_metadata: { user_name: 'someone' } }));
    await listUsers();
    assert.deepEqual(eqCalls, [['owner_id', 'admin-1'], ['owner_id', 'owner-1']]);
  } finally {
    __setSupabaseClientForTests(null);
  }
});

test('user JSON filenames are sanitized, deduped, with fallbacks', () => {
  assert.equal(sanitizeFileBaseName('a/b\\c:d*e?f"g<h>i|j'), 'a-b-c-d-e-f-g-h-i-j');
  assert.equal(sanitizeFileBaseName('  spaced   name  '), 'spaced name');
  assert.equal(sanitizeFileBaseName('...'), '');
  assert.equal(sanitizeFileBaseName('CON'), 'CON_');
  assert.deepEqual(
    userJsonFileNames([
      { name: 'Ahmed', id: '1' },
      { name: 'ahmed', id: '2' },
      { name: 'Ahmed', id: '3' },
      { name: '///', discord_id: '123456', id: '4' },
      { name: '', discord_id: null, id: 'user-uuid-5' },
      { name: null, discord_id: null, id: null },
    ]),
    ['Ahmed.json', 'ahmed-2.json', 'Ahmed-3.json', '123456.json', 'user-uuid-5.json', 'user.json'],
  );
});

function parseZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  // End of central directory is the last 22 bytes (no comment).
  const eocd = bytes.length - 22;
  assert.equal(view.getUint32(eocd, true), 0x06054b50);
  const count = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  assert.equal(centralOffset + centralSize, eocd);
  const entries = [];
  let pos = centralOffset;
  for (let i = 0; i < count; i++) {
    assert.equal(view.getUint32(pos, true), 0x02014b50);
    const method = view.getUint16(pos + 10, true);
    const crc = view.getUint32(pos + 16, true);
    const size = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    // Local header must agree and point at the stored data.
    assert.equal(view.getUint32(localOffset, true), 0x04034b50);
    assert.equal(view.getUint32(localOffset + 14, true), crc);
    const localNameLen = view.getUint16(localOffset + 26, true);
    const dataStart = localOffset + 30 + localNameLen;
    const data = bytes.subarray(dataStart, dataStart + size);
    assert.equal(crc32(data), crc);
    entries.push({ name, method, content: decoder.decode(data) });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

test('createZip produces a valid store-only archive', () => {
  const zip = createZip([
    { name: 'a.json', content: '{"a":1}\n' },
    { name: 'b.json', content: new TextEncoder().encode('hello') },
  ]);
  const entries = parseZip(zip);
  assert.deepEqual(entries.map((e) => e.name), ['a.json', 'b.json']);
  assert.equal(entries[0].method, 0);
  assert.equal(entries[0].content, '{"a":1}\n');
  assert.equal(entries[1].content, 'hello');
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('buildUsersZip: one JSON per user, email only when shared, no secrets', () => {
  const users = [
    {
      id: 'u1', name: 'Ahmed', discord_id: '111', email: 'ahmed@example.com',
      email_shared: true, consent: 'agreed', ip: '1.2.3.4', server_name: 'Astral',
      duplicate_ip: false, verified_at: '2026-12-28T00:00:00.000Z',
      email_hash: 'deadbeef', link_token: 'secret-token',
    },
    {
      id: 'u2', name: 'Ahmed', discord_id: '222', email: 'hidden@example.com',
      email_shared: false, consent: 'declined', ip: '5.6.7.8', server_name: 'Astral',
      duplicate_ip: true, verified_at: '2026-12-28T01:00:00.000Z',
      email_hash: 'cafef00d', link_token: 'secret-token',
    },
  ];
  const entries = parseZip(buildUsersZip(users));
  assert.deepEqual(entries.map((e) => e.name), ['Ahmed.json', 'Ahmed-2.json']);

  const first = JSON.parse(entries[0].content);
  assert.deepEqual(first, publicUserRecord(users[0]));
  assert.equal(first.email, 'ahmed@example.com');

  const second = JSON.parse(entries[1].content);
  assert.equal(second.email, null); // Disagree: email never exported
  assert.equal(second.email_shared, false);
  assert.equal(second.duplicate_ip, true);

  for (const entry of entries) {
    assert.equal(entry.content.includes('email_hash'), false);
    assert.equal(entry.content.includes('link_token'), false);
    assert.equal(entry.content.includes('secret-token'), false);
    assert.equal(entry.content.includes('hidden@example.com'), false);
  }
});

test('verification links use the api.desv.online origin, not the dashboard origin', () => {
  assert.equal(API_ORIGIN, 'https://api.desv.online');
  assert.equal(VERIFY_LINK_ORIGIN, 'https://api.desv.online');
  assert.equal(
    verifyLinkUrl('abc123token'),
    'https://api.desv.online/verify/abc123token',
  );
  // Trailing slash on an override origin must not double up.
  assert.equal(
    verifyLinkUrl('abc123token', 'https://api.desv.online/'),
    'https://api.desv.online/verify/abc123token',
  );
});

test('link entry capture + discord embed plumbing exists', () => {
  const middleware = readFileSync(new URL('../middleware.js', import.meta.url), 'utf8');
  assert.match(middleware, /og:title/);
  assert.match(middleware, /og:image/);
  assert.match(middleware, /record_link_visit/);
  assert.match(middleware, /embed_title/);
  const sql = readFileSync(new URL('../supabase/migrations/20261227222633_verify.sql', import.meta.url), 'utf8');
  assert.match(sql, /create table if not exists public\.verify_link_visits/);
  assert.match(sql, /function public\.record_link_visit/);
  assert.match(sql, /function public\.get_my_link_visits/);
  assert.match(sql, /revoke execute on function public\.get_my_link_visits\(\) from anon/);
  // Stored IP at submit time comes from request headers first
  // (console tampering cannot forge it), client value as fallback.
  assert.match(sql, /cf-connecting-ip/);
  const styleModule = readFileSync(new URL('../src/link-style.js', import.meta.url), 'utf8');
  assert.match(styleModule, /embed_title/);
  assert.match(styleModule, /embed_image_url/);
});

/* ---- Custom Link Site Style ---- */
import { readFileSync } from 'node:fs';
import {
  applyPreset,
  buildCustomHtmlSrcDoc,
  CUSTOM_HTML_CSP,
  CUSTOM_HTML_SANDBOX,
  CUSTOMIZABLE_PARTS,
  DEFAULT_STYLE,
  EMAIL_ACCESS_TEXT,
  EMAIL_ACCESS_TITLE,
  escapeHtml,
  fillTemplatePlaceholders,
  FIXED_PARTS,
  insertStarterTemplate,
  isValidHttpsUrl,
  MAX_CUSTOM_HTML_BYTES,
  normalizeHexColor,
  normalizeStyle,
  STARTER_TEMPLATE,
  styleCssVars,
  TEMPLATE_PLACEHOLDERS,
  validateStyle,
} from '../src/link-style.js';
import { styleStorageError, updateLinkStyle } from '../src/data.js';

test('style validation: hex colors normalized, invalid rejected with clear errors', () => {
  assert.equal(normalizeHexColor('#ABC'), '#aabbcc');
  assert.equal(normalizeHexColor('#111113'), '#111113');
  assert.equal(normalizeHexColor('red'), null);
  assert.equal(normalizeHexColor('#12345'), null);

  const good = validateStyle({ preset: 'dark', accent: '#FFF', title: '  Hi  ' });
  assert.equal(good.ok, true);
  assert.equal(good.style.accent, '#ffffff');
  assert.equal(good.style.title, 'Hi');

  const bad = validateStyle({ accent: 'blue', preset: 'neon', title: 'x'.repeat(81) });
  assert.equal(bad.ok, false);
  assert.match(bad.errors.join(' '), /Accent color must be a hex color/);
  assert.match(bad.errors.join(' '), /Preset must be/);
  assert.match(bad.errors.join(' '), /Custom title must be 80/);
});

test('style URLs are https-only: javascript:/http:/data: rejected', () => {
  assert.equal(isValidHttpsUrl('https://example.com/logo.png'), true);
  assert.equal(isValidHttpsUrl('http://example.com/logo.png'), false);
  assert.equal(isValidHttpsUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpsUrl('data:image/png;base64,AAAA'), false);
  assert.equal(isValidHttpsUrl('//example.com/logo.png'), false);
  assert.equal(isValidHttpsUrl('https://user:pass@example.com/logo.png'), false);

  const bad = validateStyle({ logo_url: 'javascript:alert(1)', background_image_url: 'http://x.test/a.jpg' });
  assert.equal(bad.ok, false);
  assert.match(bad.errors.join(' '), /Logo URL must be an https:\/\/ URL/);
  assert.match(bad.errors.join(' '), /Background image URL must be an https:\/\/ URL/);
  // Rendering a stored bad style drops the URLs instead of using them.
  const rendered = normalizeStyle({ logo_url: 'javascript:alert(1)' });
  assert.equal(rendered.logo_url, '');
});

test('custom HTML size cap is 20 KB with a clear error', () => {
  const atCap = validateStyle({ custom_html: 'a'.repeat(MAX_CUSTOM_HTML_BYTES) });
  assert.equal(atCap.ok, true);
  const over = validateStyle({ custom_html: 'a'.repeat(MAX_CUSTOM_HTML_BYTES + 1) });
  assert.equal(over.ok, false);
  assert.match(over.errors.join(' '), /too large.*limit is 20 KB/);
  assert.equal(normalizeStyle({ custom_html: 'a'.repeat(MAX_CUSTOM_HTML_BYTES + 1) }).custom_html, '');
});

test('custom HTML renders only in a scriptless sandboxed frame with strict CSP', () => {
  assert.equal(CUSTOM_HTML_SANDBOX, ''); // no allow-scripts / allow-same-origin
  const doc = buildCustomHtmlSrcDoc('<div>hi</div><script>alert(1)</script>');
  assert.match(doc, /Content-Security-Policy/);
  assert.ok(doc.includes(CUSTOM_HTML_CSP));
  assert.match(CUSTOM_HTML_CSP, /default-src 'none'/);
  assert.match(CUSTOM_HTML_CSP, /img-src https: data:/);
  assert.match(CUSTOM_HTML_CSP, /style-src 'unsafe-inline'/);
  assert.equal(/script-src/.test(CUSTOM_HTML_CSP), false);
});

test('email-access consent constants', () => {
  assert.equal(EMAIL_ACCESS_TITLE, 'Request email access');
  assert.equal(
    EMAIL_ACCESS_TEXT,
    'Visitors are asked for permission before their email is shared with you.',
  );
});

test('starter template: sectioned, commented, placeholders, no scripts, within cap', () => {
  for (const section of ['FULL-PAGE design', 'HEADER / LOGO AREA', 'BIG TITLE', 'DESCRIPTION', 'YOUR CUSTOM CONTENT', 'FOOTER', 'NOT YOURS TO EDIT']) {
    assert.ok(STARTER_TEMPLATE.includes(section), `template missing section ${section}`);
  }
  for (const placeholder of TEMPLATE_PLACEHOLDERS) {
    assert.ok(STARTER_TEMPLATE.includes(placeholder), `template missing ${placeholder}`);
  }
  // Full-page layout: fills the viewport like a landing page.
  for (const marker of ['min-height: 100vh', 'width: 100vw', 'class="page"', 'class="hero"', 'class="footer"']) {
    assert.ok(STARTER_TEMPLATE.includes(marker), `template missing full-page marker ${marker}`);
  }
  assert.equal(/<script/i.test(STARTER_TEMPLATE), false);
  assert.equal(validateStyle({ custom_html: STARTER_TEMPLATE }).ok, true);
  // Insert is non-destructive: existing code is kept above the template.
  assert.equal(insertStarterTemplate(''), STARTER_TEMPLATE);
  assert.equal(insertStarterTemplate('   '), STARTER_TEMPLATE);
  const merged = insertStarterTemplate('<div>mine</div>');
  assert.ok(merged.startsWith('<div>mine</div>'));
  assert.ok(merged.includes('your code above is untouched'));
  assert.ok(merged.includes(STARTER_TEMPLATE));
});

test('placeholders are replaced with HTML-escaped values only', () => {
  const filled = fillTemplatePlaceholders(
    '<h1>{{title}}</h1><p>{{server_name}} — {{description}} {{unknown}}</p>',
    { server_name: '<script>alert(1)</script>', title: 'A & "B"', description: "it's <b>here</b>" },
  );
  assert.ok(filled.includes('<h1>A &amp; &quot;B&quot;</h1>'));
  assert.ok(filled.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(filled.includes('it&#39;s &lt;b&gt;here&lt;/b&gt;'));
  assert.ok(filled.includes('{{unknown}}')); // unknown placeholders left as written
  assert.equal(escapeHtml('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;');
  // The srcDoc builder fills placeholders and keeps sandbox/CSP intact.
  const doc = buildCustomHtmlSrcDoc(STARTER_TEMPLATE, {
    server_name: 'Astral <b>', title: 'Verify now', description: 'Join us',
  });
  assert.ok(doc.includes('Astral &lt;b&gt;'));
  assert.ok(doc.includes('Verify now'));
  assert.equal(doc.includes('{{server_name}}'), false);
  assert.ok(doc.includes(CUSTOM_HTML_CSP));
  assert.equal(CUSTOM_HTML_SANDBOX, '');
});

test('guide lists customizable vs fixed parts; editor shows guide, template button, preview labels', () => {
  assert.ok(CUSTOMIZABLE_PARTS.some((p) => /Logo/.test(p)));
  assert.ok(CUSTOMIZABLE_PARTS.some((p) => /Custom HTML\/CSS full-page design layer/.test(p)));
  assert.ok(FIXED_PARTS.some((p) => /Request email access/.test(p)));
  assert.ok(FIXED_PARTS.some((p) => /sign-in/.test(p)));
  const editor = readFileSync(new URL('../src/components/StyleEditor.jsx', import.meta.url), 'utf8');
  for (const text of [
    'What you can customize',
    'Fixed by Verify',
    'Insert starter template',
    'Your full-page design',
    'Fixed: sign-in & consent',
    'preview-frame-full',
  ]) {
    assert.ok(editor.includes(text), `StyleEditor.jsx missing "${text}"`);
  }
  // Preview labels are editor-only: the visitor page renders the
  // frame directly, without PreviewPart.
  const visitor = readFileSync(new URL('../src/pages/VerifyPage.jsx', import.meta.url), 'utf8');
  assert.equal(visitor.includes('PreviewPart'), false);
  assert.ok(visitor.includes('has-custom-html'));
  assert.ok(visitor.includes('CustomHtmlFrame'));
});

test('custom layer fills the viewport behind the card; code is split into files', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const full = css.slice(css.indexOf('.custom-html-fullpage'));
  assert.match(full, /position: fixed/);
  assert.match(full, /inset: 0/);
  assert.match(full, /width: 100%/);
  assert.match(full, /height: 100%/);
  assert.match(full, /z-index: 0/);
  assert.match(css, /\.custom-html-frame \{[^}]*pointer-events: none/);
  assert.match(css, /\.has-custom-html \.verify-card \{[^}]*z-index: 2/);
  assert.match(css, /\.preview-frame-full \{[^}]*position: absolute;[^}]*inset: 0/);
  // App.jsx is router/composition only; pages/components are separate.
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  assert.ok(app.split('\n').length < 200, 'App.jsx should stay composition-only');
  for (const file of [
    '../src/pages/Landing.jsx', '../src/pages/Login.jsx', '../src/pages/Dashboard.jsx',
    '../src/pages/CreateLink.jsx', '../src/pages/AllUsers.jsx', '../src/pages/VerifyPage.jsx',
    '../src/components/Shell.jsx', '../src/components/StyleEditor.jsx', '../src/components/ui.jsx',
  ]) {
    assert.ok(readFileSync(new URL(file, import.meta.url), 'utf8').length > 200, `${file} missing/small`);
  }
});

test('presets apply colors and keep texts/custom HTML; CSS vars follow style', () => {
  const styled = applyPreset(
    { ...DEFAULT_STYLE, title: 'Welcome', custom_html: '<b>x</b>' },
    'dark',
  );
  assert.equal(styled.preset, 'dark');
  assert.equal(styled.background, '#101012');
  assert.equal(styled.title, 'Welcome');
  assert.equal(styled.custom_html, '<b>x</b>');
  const vars = styleCssVars(styled);
  assert.equal(vars['--link-background'], '#101012');
  assert.equal(vars['--link-accent-text'], '#111113'); // white accent -> dark text
});

test('create + update style round-trip in local fallback', async () => {
  const style = { ...DEFAULT_STYLE, preset: 'dark', accent: '#abcdef', title: 'Astral verify' };
  const { ok, link } = await createLink({ server_name: 'Astral', style });
  assert.equal(ok, true);
  assert.equal(link.style.accent, '#abcdef');
  assert.equal((await getLinkByToken(link.token)).style.title, 'Astral verify');

  const updated = await updateLinkStyle(link.id, { ...style, preset: 'light', button_text: 'Verify me' });
  assert.equal(updated.style.preset, 'light');
  assert.equal(updated.style.button_text, 'Verify me');
  assert.equal((await getLinkByToken(link.token)).style.button_text, 'Verify me');

  await assert.rejects(() => updateLinkStyle(link.id, { accent: 'nope' }), /hex color/);
  const badCreate = await createLink({ server_name: 'X', style: { logo_url: 'javascript:alert(1)' } });
  assert.equal(badCreate.ok, false);
  assert.match(badCreate.error, /https/);
});

test('Supabase create/update payloads include style, owner-scoped', async () => {
  const calls = [];
  const row = {
    id: 'l1', server_name: 'Astral', token: 'tok', request_email: true,
    expires_at: null, max_uses: null, uses: 0, disabled: false,
    style: { preset: 'dark' }, created_at: new Date().toISOString(),
  };
  const chain = {
    insert: (payload) => { calls.push(['insert', payload]); return chain; },
    update: (payload) => { calls.push(['update', payload]); return chain; },
    eq: (col, val) => { calls.push(['eq', col, val]); return chain; },
    select: () => chain,
    single: async () => ({ data: row, error: null }),
    maybeSingle: async () => ({ data: row, error: null }),
  };
  __setSupabaseClientForTests({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'owner-1' } } }, error: null }) },
    from: () => chain,
    rpc: async (name) => (name === 'get_my_subscription'
      ? { data: [{ plan: 'premium', status: 'active', expires_at: null }], error: null }
      : { data: [row], error: null }),
  });
  try {
    const created = await createLink({
      server_name: 'Astral',
      style: { ...DEFAULT_STYLE, preset: 'dark', title: 'Hi' },
    });
    assert.equal(created.ok, true);
    const insert = calls.find(([kind]) => kind === 'insert')[1];
    assert.equal(insert.style.preset, 'dark');
    assert.equal(insert.style.title, 'Hi');
    assert.equal(insert.request_email, true); // defaults ON

    await updateLinkStyle('l1', { ...DEFAULT_STYLE, preset: 'light' });
    const update = calls.find(([kind]) => kind === 'update')[1];
    assert.equal(update.style.preset, 'light');
    assert.deepEqual(
      calls.filter(([kind]) => kind === 'eq'),
      [['eq', 'id', 'l1'], ['eq', 'owner_id', 'owner-1']],
    );
  } finally {
    __setSupabaseClientForTests(null);
  }
});

test('missing style column surfaces an Arena AI migration error, never silent', async () => {
  const message = styleStorageError(
    new Error("Could not find the 'style' column of 'verify_links' in the schema cache"),
  );
  assert.match(message, /Arena AI must apply/);
  assert.match(message, /verify_links\.style/);
  assert.equal(styleStorageError(new Error('permission denied')), 'permission denied');

  const chain = {
    insert: () => chain,
    select: () => chain,
    single: async () => ({
      data: null,
      error: new Error("Could not find the 'style' column of 'verify_links' in the schema cache"),
    }),
  };
  __setSupabaseClientForTests({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'owner-1' } } }, error: null }) },
    from: () => chain,
    rpc: async () => ({ data: null, error: null }),
  });
  try {
    const created = await createLink({ server_name: 'Astral', style: DEFAULT_STYLE });
    assert.equal(created.ok, false);
    assert.match(created.error, /Arena AI must apply/);
  } finally {
    __setSupabaseClientForTests(null);
  }
});

test('migration adds style jsonb and get_verify_link returns it', () => {
  const sql = readFileSync(
    new URL('../supabase/migrations/20261227222633_verify.sql', import.meta.url),
    'utf8',
  );
  assert.match(sql, /add column if not exists style jsonb not null default '\{\}'::jsonb/);
  assert.match(sql, /drop function if exists public\.get_verify_link\(text\)/);
  assert.match(sql, /style jsonb,/);
  assert.match(sql, /coalesce\(l\.style, '\{\}'::jsonb\)/);
  // Request email access defaults ON; email stored only on Agree.
  assert.match(sql, /alter column request_email set default true/);
  assert.match(sql, /case when v_agreed then v_email else null end/);
});

test('email access defaults ON, but no sharing without Agree', async () => {
  const { link } = await createLink({ server_name: 'Astral' });
  assert.equal(link.request_email, true);
  const declined = await registerVerification({
    token: link.token, name: 'Guest', email: 'guest@example.com', ip: '203.0.113.9', consent: 'declined',
  });
  assert.equal(declined.ok, true);
  assert.equal(declined.user.email, null);
  assert.equal(declined.user.email_shared, false);

  const off = (await createLink({ server_name: 'Quiet', request_email: false })).link;
  assert.equal(off.request_email, false);
  const straight = await registerVerification({
    token: off.token, name: 'Guest', email: 'guest2@example.com', ip: '203.0.113.10', consent: 'not_requested',
  });
  assert.equal(straight.ok, true);
  assert.equal(straight.user.email, null);
});

test('main card design: defaults are backward compatible, values clamped/validated', () => {
  // Old stored style without card fields renders with safe defaults.
  const old = normalizeStyle({ preset: 'dark', accent: '#ffffff', card: '#1b1b1f' });
  assert.equal(old.card_opacity, 100);
  assert.equal(old.card_radius, 16);
  assert.equal(old.card_border_color, ''); // follows theme
  assert.equal(old.button_color, '');
  assert.equal(old.button_width, 'full');
  assert.equal(old.input_radius, 8);

  const clamped = validateStyle({
    card_opacity: 250, card_radius: -5, card_blur: 99, card_shadow: 40,
    button_radius: 40, button_padding_y: 99, button_font_weight: 650,
    input_padding_y: 1, input_font_size: 30, button_width: 'AUTO',
    card_border_color: '#ABC', discord_button_color: '#5865f2',
    agree_button_color: '#22aa55', input_placeholder_color: '#999999',
  });
  assert.equal(clamped.ok, true);
  assert.equal(clamped.style.card_opacity, 100);
  assert.equal(clamped.style.card_radius, 0);
  assert.equal(clamped.style.card_blur, 30);
  assert.equal(clamped.style.button_radius, 40); // pill
  assert.equal(clamped.style.button_padding_y, 20);
  assert.equal(clamped.style.button_font_weight, 700); // rounded to 100s
  assert.equal(clamped.style.input_padding_y, 6);
  assert.equal(clamped.style.input_font_size, 20);
  assert.equal(clamped.style.button_width, 'auto');
  assert.equal(clamped.style.card_border_color, '#aabbcc');
  assert.equal(clamped.style.discord_button_color, '#5865f2');

  const bad = validateStyle({ button_color: 'red', card_opacity: 'lots', button_width: 'wide' });
  assert.equal(bad.ok, false);
  assert.match(bad.errors.join(' '), /Verify button color must be a hex color/);
  assert.match(bad.errors.join(' '), /Card opacity must be a number/);
  assert.match(bad.errors.join(' '), /Button width must be Full width or Auto width/);
  // Rendering a bad stored style falls back instead of breaking the page.
  const rendered = normalizeStyle({ button_color: 'red', card_opacity: 'lots', button_width: 'wide' });
  assert.equal(rendered.button_color, '');
  assert.equal(rendered.card_opacity, 100);
  assert.equal(rendered.button_width, 'full');
});

test('card/button/textbox CSS vars follow the design fields', () => {
  const vars = styleCssVars({
    card: '#112233', card_opacity: 50, card_radius: 24, card_blur: 12,
    card_border_color: '#ff0000', card_border_width: 2, card_shadow: 0,
    button_color: '#00aa00', button_radius: 40, discord_button_color: '#5865f2',
    agree_button_color: '#22aa55', disagree_button_color: '#aa2222',
    input_background: '#000000', input_radius: 20, input_focus_color: '#0000ff',
    button_padding_y: 14, input_font_size: 17,
  });
  assert.equal(vars['--link-card-bg'], 'rgba(17, 34, 51, 0.5)');
  assert.equal(vars['--link-card-radius'], '24px');
  assert.equal(vars['--link-card-blur'], '12px');
  assert.equal(vars['--link-card-border-color'], '#ff0000');
  assert.equal(vars['--link-card-shadow'], 'none');
  assert.equal(vars['--link-button-bg'], '#00aa00');
  assert.equal(vars['--link-button-radius'], '40px');
  assert.equal(vars['--link-discord-bg'], '#5865f2');
  assert.equal(vars['--link-agree-bg'], '#22aa55');
  assert.equal(vars['--link-disagree-bg'], '#aa2222');
  assert.equal(vars['--link-input-bg'], '#000000');
  assert.equal(vars['--link-input-radius'], '20px');
  assert.equal(vars['--link-input-focus'], '#0000ff');
  assert.equal(vars['--link-button-padding-y'], '14px');
  assert.equal(vars['--link-input-font-size'], '17px');
  // Empty optional colors follow the theme accent/card.
  const themed = styleCssVars({ accent: '#123456', card: '#abcdef' });
  assert.equal(themed['--link-button-bg'], '#123456');
  assert.equal(themed['--link-input-bg'], '#abcdef');
});

test('template documents the main card', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /backdrop-filter: blur\(var\(--link-card-blur\)\)/);
  assert.match(css, /\.buttons-auto \.verify-card \.btn-block/);
  assert.match(css, /\.verify-themed \.verify-card \.input::placeholder/);
  const visitor = readFileSync(new URL('../src/pages/VerifyPage.jsx', import.meta.url), 'utf8');
  for (const cls of ['btn-discord', 'btn-verify', 'btn-agree', 'btn-disagree', 'buttons-${pageStyle.button_width}']) {
    assert.ok(visitor.includes(cls), `VerifyPage.jsx missing ${cls}`);
  }
  // Template: main-card section, card placeholders.
  for (const marker of ['MAIN CARD', '{{card_bg}}', '{{accent}}', 'glass backdrop blur', 'Textboxes:']) {
    assert.ok(STARTER_TEMPLATE.includes(marker), `template missing ${marker}`);
  }
  assert.ok(CUSTOMIZABLE_PARTS.some((p) => /Main card design/.test(p)));
  assert.ok(CUSTOMIZABLE_PARTS.some((p) => /Buttons: Discord/.test(p)));
  assert.ok(CUSTOMIZABLE_PARTS.some((p) => /Textboxes:/.test(p)));
  const editor = readFileSync(new URL('../src/components/StyleEditor.jsx', import.meta.url), 'utf8');
  for (const text of [
    'Main card design', 'Card opacity', 'Card glass blur', 'Discord button color',
    'Agree button radius', 'Disagree button color', 'Button height (padding)',
    'Button width', 'Auto width', 'Textboxes', 'Placeholder color',
    'Focus border color', 'Textbox height (padding)', 'Your main card design',
  ]) {
    assert.ok(editor.includes(text), `StyleEditor.jsx missing "${text}"`);
  }
});

/* ---- subscription plans: Free vs Premium ---- */
import {
  canUseCustomStyle,
  FREE_FEATURES,
  FREE_PRICE_LABEL,
  isDefaultStyle,
  isMissingSubscriptionError,
  isSiteAdminUser,
  PLAN_COMPARISON,
  PREMIUM_ACTIVATION_TEXT,
  PREMIUM_FEATURES,
  PREMIUM_PRICE_LABEL,
  resolvePlan,
} from '../src/subscription.js';
import { getSubscription } from '../src/data.js';

test('plan features: Download Users free, Custom Link Style premium $3/month', () => {
  assert.ok(FREE_FEATURES.some((f) => /Download Users/.test(f)));
  assert.ok(FREE_FEATURES.some((f) => /default style/.test(f)));
  assert.ok(PREMIUM_FEATURES.some((f) => /Custom Link Style/.test(f)));
  assert.ok(PREMIUM_FEATURES.some((f) => /Full-page custom HTML/.test(f)));
  const download = PLAN_COMPARISON.find(([label]) => /Download Users/.test(label));
  assert.deepEqual(download.slice(1), [true, true]); // never gated
  const custom = PLAN_COMPARISON.find(([label]) => label === 'Custom Link Style');
  assert.deepEqual(custom.slice(1), [false, true]);
  assert.match(PREMIUM_ACTIVATION_TEXT, /Contact site admins to activate Premium/);
  assert.match(PREMIUM_ACTIVATION_TEXT, /hash\.lua/);
  assert.equal(FREE_PRICE_LABEL, '$0');
  assert.equal(PREMIUM_PRICE_LABEL, '$3/month');
});

test('resolvePlan: free, premium, expired, inactive, admin always premium', () => {
  const now = Date.parse('2026-12-28T00:00:00Z');
  assert.equal(resolvePlan({ now }).plan, 'free');
  assert.equal(resolvePlan({ subscription: [{ plan: 'free', status: 'active' }], now }).isPremium, false);
  const active = resolvePlan({
    subscription: [{ plan: 'premium', status: 'active', expires_at: '2027-01-28T00:00:00Z' }],
    now,
  });
  assert.equal(active.plan, 'premium');
  assert.equal(active.expiresAt, '2027-01-28T00:00:00Z');
  assert.equal(canUseCustomStyle(active), true);
  const expired = resolvePlan({
    subscription: [{ plan: 'premium', status: 'active', expires_at: '2026-12-01T00:00:00Z' }],
    now,
  });
  assert.equal(expired.plan, 'free');
  assert.equal(expired.source, 'expired');
  assert.equal(canUseCustomStyle(expired), false);
  assert.equal(
    resolvePlan({ subscription: [{ plan: 'premium', status: 'cancelled', expires_at: null }], now }).plan,
    'free',
  );
  // Site admins by username, email local part, and Discord identity.
  assert.equal(isSiteAdminUser({ user_metadata: { user_name: 'mrd.dev' } }), true);
  assert.equal(isSiteAdminUser({ email: 'hash.lua@example.com' }), true);
  assert.equal(isSiteAdminUser({
    identities: [{ provider: 'discord', identity_data: { user_name: 'uyk2' } }],
  }), true);
  assert.equal(isSiteAdminUser({ email: 'someone@example.com', user_metadata: { user_name: 'x' } }), false);
  assert.equal(resolvePlan({ user: { user_metadata: { user_name: 'uyk2' } }, now }).source, 'admin');
});

test('isDefaultStyle separates Free default from Premium custom style', () => {
  assert.equal(isDefaultStyle(DEFAULT_STYLE), true);
  assert.equal(isDefaultStyle({}), true);
  assert.equal(isDefaultStyle({ preset: 'dark' }), false);
  assert.equal(isDefaultStyle({ title: 'Hi' }), false);
  assert.equal(isDefaultStyle({ custom_html: '<b>x</b>' }), false);
});

function subscriptionClient({ user = { id: 'owner-1', email: 'owner@example.com' }, rpcResult }) {
  return {
    auth: { getSession: async () => ({ data: { session: { user } }, error: null }) },
    from: () => { throw new Error('from() should not be called'); },
    rpc: async (name) => {
      assert.equal(name, 'get_my_subscription');
      return rpcResult;
    },
  };
}

test('getSubscription: beta fail-open only when table/RPC missing', async () => {
  try {
    __setSupabaseClientForTests(subscriptionClient({
      rpcResult: { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.get_my_subscription in the schema cache' } },
    }));
    const beta = await getSubscription();
    assert.equal(beta.plan, 'premium');
    assert.equal(beta.beta, true);
    assert.equal(beta.source, 'beta');

    __setSupabaseClientForTests(subscriptionClient({
      rpcResult: { data: null, error: new Error('relation "public.verify_subscriptions" does not exist') },
    }));
    assert.equal((await getSubscription()).beta, true);

    // Real errors surface instead of silently downgrading/upgrading.
    __setSupabaseClientForTests(subscriptionClient({
      rpcResult: { data: null, error: new Error('permission denied for function get_my_subscription') },
    }));
    await assert.rejects(() => getSubscription(), /permission denied/);
    assert.equal(isMissingSubscriptionError(new Error('permission denied')), false);

    // Table applied, no row => Free. Premium row => Premium.
    __setSupabaseClientForTests(subscriptionClient({ rpcResult: { data: [], error: null } }));
    assert.equal((await getSubscription()).plan, 'free');
    __setSupabaseClientForTests(subscriptionClient({
      rpcResult: { data: [{ plan: 'premium', status: 'active', expires_at: null }], error: null },
    }));
    assert.equal((await getSubscription()).isPremium, true);

    // Admin never needs the RPC.
    __setSupabaseClientForTests({
      auth: { getSession: async () => ({ data: { session: { user: { id: 'a', user_metadata: { user_name: 'hash.lua' } } } }, error: null }) },
      rpc: async () => { throw new Error('rpc should not be called for admins'); },
    });
    assert.equal((await getSubscription()).source, 'admin');
  } finally {
    __setSupabaseClientForTests(null);
  }
  // Local fallback is Premium beta.
  assert.equal((await getSubscription()).beta, true);
});

test('free owner: default-style link works, custom style blocked in data layer', async () => {
  const calls = [];
  const row = {
    id: 'l1', server_name: 'Astral', token: 'tok', request_email: true,
    expires_at: null, max_uses: null, uses: 0, disabled: false,
    style: {}, created_at: new Date().toISOString(),
  };
  const chain = {
    insert: (payload) => { calls.push(['insert', payload]); return chain; },
    update: (payload) => { calls.push(['update', payload]); return chain; },
    eq: () => chain,
    select: () => chain,
    single: async () => ({ data: row, error: null }),
    maybeSingle: async () => ({ data: row, error: null }),
  };
  __setSupabaseClientForTests({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'owner-1', email: 'o@example.com' } } }, error: null }) },
    from: () => chain,
    rpc: async (name) => (name === 'get_my_subscription'
      ? { data: [], error: null } // applied table, no subscription => Free
      : { data: [row], error: null }),
  });
  try {
    const free = await createLink({ server_name: 'Astral', style: DEFAULT_STYLE });
    assert.equal(free.ok, true);
    assert.deepEqual(calls.find(([k]) => k === 'insert')[1].style, {});

    const blocked = await createLink({
      server_name: 'Astral',
      style: { ...DEFAULT_STYLE, preset: 'dark' },
    });
    assert.equal(blocked.ok, false);
    assert.match(blocked.error, /Custom Link Style is a Premium feature/);
    await assert.rejects(
      () => updateLinkStyle('l1', { ...DEFAULT_STYLE, custom_html: '<b>x</b>' }),
      /Premium feature/,
    );
    // Resetting to default always works.
    await updateLinkStyle('l1', DEFAULT_STYLE);
    assert.deepEqual(calls.filter(([k]) => k === 'update').at(-1)[1].style, {});
  } finally {
    __setSupabaseClientForTests(null);
  }
});

test('subscription UI + migration: page, sidebar badge, pricing, no self-upgrade', () => {
  const shell = readFileSync(new URL('../src/components/Shell.jsx', import.meta.url), 'utf8');
  assert.ok(shell.includes("label: 'Subscription'"));
  assert.ok(shell.includes('PlanBadge'));
  const landing = readFileSync(new URL('../src/pages/Landing.jsx', import.meta.url), 'utf8');
  assert.ok(landing.includes('id="pricing"'));
  assert.ok(landing.includes('PlanCards'));
  const page = readFileSync(new URL('../src/pages/Subscription.jsx', import.meta.url), 'utf8');
  for (const text of ['Your plan', 'Activate Premium', 'Contact a site admin', 'Share your account email']) {
    assert.ok(page.includes(text), `Subscription.jsx missing "${text}"`);
  }
  const create = readFileSync(new URL('../src/pages/CreateLink.jsx', import.meta.url), 'utf8');
  assert.ok(create.includes('Custom Link Style is Premium'));
  assert.ok(create.includes('locked-style'));
  assert.ok(create.includes('Customize (Premium)'));

  const sql = readFileSync(
    new URL('../supabase/migrations/20261227222633_verify.sql', import.meta.url),
    'utf8',
  );
  assert.match(sql, /create table if not exists public\.verify_subscriptions/);
  assert.match(sql, /check \(plan in \('free', 'premium'\)\)/);
  assert.match(sql, /verify_subscriptions_owner_select/);
  assert.match(sql, /revoke insert, update, delete on public\.verify_subscriptions from authenticated/);
  assert.equal(/create policy verify_subscriptions_owner_(insert|update|delete)/.test(sql), false);
  assert.match(sql, /create or replace function public\.get_my_subscription\(\)/);
  assert.match(sql, /grant execute on function public\.get_my_subscription\(\) to authenticated/);
  assert.match(sql, /verify_links_style_premium/);
  assert.match(sql, /Custom Link Style is a Premium feature/);
});

/* ---- Custom Auth: owner bot + invisible captcha ---- */
import {
  buildCustomAuthUrl,
  DISCORD_EXCHANGE_REDIRECT_URI,
  getMyBot,
  saveMyBot,
  deleteMyBot,
} from '../src/data.js';
import {
  evaluateInvisibleCaptcha,
  parseIpIntel,
  scoreBehavior,
} from '../src/captcha.js';

test('invisible captcha: human typing/movement passes', () => {
  const moves = [];
  let t = 1000;
  const path = [[0, 0], [12, 30], [40, 25], [70, 60], [55, 95], [90, 120], [140, 110], [180, 150], [160, 190], [210, 210]];
  for (const [x, y] of path) { t += 90 + ((moves.length * 37) % 80); moves.push({ x, y, t }); }
  const keys = [
    { down: 100, up: 190 }, { down: 300, up: 430 }, { down: 520, up: 610 },
    { down: 800, up: 980 }, { down: 1150, up: 1240 }, { down: 1500, up: 1700 },
  ];
  const r = scoreBehavior({ moves, touches: [], keys, scrolls: 2, clicks: 3, dwellMs: 6000 });
  assert.equal(r.botLike, false);
  assert.ok(r.score >= 0.5, `human score ${r.score}`);
});

test('invisible captcha: touch user passes', () => {
  const r = scoreBehavior({
    moves: [],
    touches: [{ t: 100 }, { t: 900 }, { t: 2400 }, { t: 2600 }],
    keys: [{ down: 0, up: 120 }, { down: 400, up: 560 }, { down: 900, up: 1000 }],
    scrolls: 3, clicks: 4, dwellMs: 4500,
  });
  assert.equal(r.botLike, false);
});

test('invisible captcha: no interaction at all is a bot', () => {
  const r = scoreBehavior({ moves: [], touches: [], keys: [], scrolls: 0, clicks: 0, dwellMs: 8000 });
  assert.equal(r.botLike, true);
  assert.ok(r.reasons.includes('no-interaction'));
});

test('invisible captcha: scripted straight periodic movement is a bot', () => {
  const moves = Array.from({ length: 12 }, (_, i) => ({ x: i * 10, y: i * 10, t: 1000 + i * 100 }));
  const r = scoreBehavior({ moves, touches: [], keys: [], scrolls: 0, clicks: 1, dwellMs: 3000 });
  assert.equal(r.botLike, true);
  assert.ok(r.reasons.includes('scripted-movement'));
});

test('invisible captcha: instant submit is a bot, quick OAuth return is not', () => {
  const instant = scoreBehavior({ moves: [], touches: [], keys: [], scrolls: 0, clicks: 1, dwellMs: 300 });
  assert.equal(instant.botLike, true);
  const oauthReturn = scoreBehavior({ moves: [{ x: 5, y: 5, t: 100 }], touches: [], keys: [], scrolls: 0, clicks: 2, dwellMs: 4000 });
  assert.equal(oauthReturn.botLike, false);
});

test('invisible captcha: ip-intel parsing (ipwho + ipapi shapes)', () => {
  const vpn = parseIpIntel({ ip: '1.2.3.4', country: 'NL', security: { vpn: true, proxy: false, tor: false, hosting: true, anonymous: true } });
  assert.equal(vpn.blocked, true);
  assert.equal(vpn.vpn, true);
  const clean = parseIpIntel({ ip: '5.6.7.8', country: 'US', proxy: false, hosting: false });
  assert.equal(clean.blocked, false);
  const proxied = parseIpIntel({ ip: '9.9.9.9', proxy: true, hosting: false });
  assert.equal(proxied.blocked, true);
  assert.equal(proxied.proxy, true);
  assert.equal(parseIpIntel(null).blocked, false);
  assert.equal(parseIpIntel('garbage').blocked, false);
});

test('invisible captcha: verdict combines vpn + behavior', () => {
  const human = { moves: [{ x: 0, y: 0, t: 0 }, { x: 30, y: 40, t: 200 }, { x: 25, y: 90, t: 450 }], touches: [], keys: [{ down: 0, up: 100 }, { down: 300, up: 470 }], scrolls: 1, clicks: 2, dwellMs: 5000 };
  assert.equal(evaluateInvisibleCaptcha({ samples: human, vpn: { blocked: false } }).ok, true);
  assert.equal(evaluateInvisibleCaptcha({ samples: human, vpn: { blocked: true } }).reason, 'vpn');
  assert.equal(evaluateInvisibleCaptcha({ samples: { moves: [], touches: [], keys: [], scrolls: 0, clicks: 0, dwellMs: 100 }, vpn: null }).reason, 'bot');
  // VPN check unknown/failed must never block by itself (fail-open).
  assert.equal(evaluateInvisibleCaptcha({ samples: human, vpn: { blocked: false, unknown: true } }).ok, true);
});

test('custom auth bot: save/get/delete roundtrip (local fallback)', async () => {
  assert.equal((await getMyBot()).configured, false);
  const saved = await saveMyBot({ application_id: '123456789012345678', client_secret: 'test-secret', bot_token: '' });
  assert.equal(saved.configured, true);
  assert.equal(saved.application_id, '123456789012345678');
  assert.equal(saved.has_bot_token, false);
  assert.equal('client_secret' in saved, false);
  const again = await saveMyBot({ application_id: '123456789012345678', client_secret: '', bot_token: 'tok123' });
  assert.equal(again.has_bot_token, true);
  assert.equal((await getMyBot()).configured, true);
  await deleteMyBot();
  assert.equal((await getMyBot()).configured, false);
  await assert.rejects(
    () => saveMyBot({ application_id: 'not-numeric', client_secret: 'x', bot_token: '' }),
    /Application ID/,
  );
});

test('buildCustomAuthUrl: discord authorize with state carrying token+origin', () => {
  const url = new URL(buildCustomAuthUrl({
    token: 'abc123token',
    applicationId: '123456789012345678',
    origin: 'https://api.desv.online',
  }));
  assert.equal(url.origin + url.pathname, 'https://discord.com/api/oauth2/authorize');
  assert.equal(url.searchParams.get('client_id'), '123456789012345678');
  assert.equal(url.searchParams.get('redirect_uri'), DISCORD_EXCHANGE_REDIRECT_URI);
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.match(url.searchParams.get('scope'), /identify/);
  const state = JSON.parse(Buffer.from(url.searchParams.get('state'), 'base64url').toString('utf8'));
  assert.deepEqual(state, { t: 'abc123token', o: 'https://api.desv.online' });
});
