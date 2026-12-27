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
  assert.deepEqual(GATED_PAGES, ['dashboard', 'create', 'users']);
  assert.equal(GATED_PAGES.includes('landing'), false);
  assert.equal(GATED_PAGES.includes('login'), false);
});

test('verify links still parse with their token', () => {
  assert.deepEqual(parseRouteHash('#/verify/AbC123xYz'), { page: 'verify', token: 'AbC123xYz' });
});
