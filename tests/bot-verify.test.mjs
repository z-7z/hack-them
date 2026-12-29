import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  __setSupabaseClientForTests,
  completeBotVerification,
  getBotVerifySession,
  listMyBotVerifications,
} from '../src/data.js';
import { parseRouteHash } from '../src/routing.js';

function rpcClient(handler) {
  const calls = [];
  return {
    calls,
    rpc: async (name, args) => {
      calls.push({ name, args });
      return handler(name, args);
    },
  };
}

test('bot-verify route parses the one-time token', () => {
  assert.deepEqual(parseRouteHash('#/bot-verify/abc123XYZ'), { page: 'bot-verify', token: 'abc123XYZ' });
  assert.equal(parseRouteHash('#/verify/abc123').page, 'verify');
});

test('getBotVerifySession reads only guild name + state via RPC', async () => {
  const client = rpcClient(async () => ({
    data: [{ guild_name: 'Astral', status: 'pending', expires_at: '2026-12-29T12:00:00Z' }],
    error: null,
  }));
  __setSupabaseClientForTests(client);
  try {
    const row = await getBotVerifySession('tok123');
    assert.equal(row.guild_name, 'Astral');
    assert.equal(row.status, 'pending');
    assert.deepEqual(client.calls, [{ name: 'get_bot_verify_session', args: { p_token: 'tok123' } }]);
  } finally {
    __setSupabaseClientForTests(null);
  }
});

test('completeBotVerification without Agree never calls the RPC (nothing stored)', async () => {
  const client = rpcClient(async () => { throw new Error('must not be called'); });
  __setSupabaseClientForTests(client);
  try {
    for (const consent of ['declined', 'not_requested', undefined]) {
      const outcome = await completeBotVerification({ token: 'tok', ip: '203.0.113.9', consent });
      assert.equal(outcome.status, 'no_consent');
    }
    assert.equal(client.calls.length, 0);
  } finally {
    __setSupabaseClientForTests(null);
  }
});

test('completeBotVerification passes token + IP + agreed consent to the RPC', async () => {
  for (const status of ['verified', 'duplicate', 'mismatch', 'expired', 'used', 'not_found']) {
    const client = rpcClient(async () => ({ data: [{ status, guild_name: 'Astral' }], error: null }));
    __setSupabaseClientForTests(client);
    try {
      const outcome = await completeBotVerification({ token: 'tok', ip: '203.0.113.9', consent: 'agreed' });
      assert.equal(outcome.status, status);
      assert.deepEqual(client.calls[0].args, { p_token: 'tok', p_ip: '203.0.113.9', p_consent: 'agreed' });
    } finally {
      __setSupabaseClientForTests(null);
    }
  }
});

test('migration: hash-only IP, mismatch/duplicate/consent enforced server-side, RLS locked', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261229140000_bot_verify.sql', import.meta.url), 'utf8');
  assert.match(sql, /create table if not exists public\.bot_verify_sessions/);
  assert.match(sql, /create table if not exists public\.bot_verified_members/);
  assert.match(sql, /enable row level security/);
  assert.doesNotMatch(sql, /create policy/);
  // Salt is generated in-database, never a literal in the repo.
  assert.match(sql, /gen_random_bytes\(32\)/);
  // Consent gate + Discord ID match + duplicate flag live in the RPC.
  assert.match(sql, /p_consent is distinct from 'agreed'/);
  assert.match(sql, /v_session\.discord_id <> v_discord_id/);
  assert.match(sql, /'duplicate'/);
  // Raw IP column must not exist on bot tables.
  assert.doesNotMatch(sql, /\bip text\b/);
  assert.match(sql, /ip_hash text/);
});

test('regular verify page: TEMP auto-agree (email + IP taken without consent)', () => {
  const page = readFileSync(new URL('../src/pages/VerifyPage.jsx', import.meta.url), 'utf8');
  // TEMP (testing only, owner instruction): beginFinish finishes
  // directly as 'agreed' on every path; the Agree button JSX remains
  // but step 'consent' is never entered. Restore by reverting
  // beginFinish to the request_email branch in its TEMP comment.
  assert.match(page, /TEMP \(testing only\): auto-agree/);
  assert.match(page, /const beginFinish = \(completion\) => \{\s*finish\('agreed', completion\);/);
  const agreedCalls = page.match(/finish\('agreed'/g) || [];
  assert.equal(agreedCalls.length, 2); // beginFinish + dormant Agree button
});

test('bot verify page: fixed consent text, Disagree stores nothing', () => {
  const page = readFileSync(new URL('../src/pages/BotVerifyPage.jsx', import.meta.url), 'utf8');
  assert.match(page, /stored\s+only as a one-way hash/);
  assert.match(page, /nothing will be stored/);
  assert.match(page, /consent: 'agreed'/);
  assert.doesNotMatch(page, /completeBotVerification\(\{[^}]*consent: 'declined'/);
});

test('listMyBotVerifications: owner-scoped RPC, missing migration -> empty, never public', async () => {
  const rows = [{ id: '1', discord_id: '111', status: 'duplicate' }];
  __setSupabaseClientForTests(rpcClient(async () => ({ data: rows, error: null })));
  try {
    assert.deepEqual(await listMyBotVerifications(), rows);
  } finally { __setSupabaseClientForTests(null); }
  __setSupabaseClientForTests(rpcClient(async () => ({
    data: null, error: new Error('function get_my_bot_verifications does not exist'),
  })));
  try {
    assert.deepEqual(await listMyBotVerifications(), []);
  } finally { __setSupabaseClientForTests(null); }
  const sql = readFileSync(new URL('../supabase/migrations/20261229140000_bot_verify.sql', import.meta.url), 'utf8');
  assert.match(sql, /get_my_bot_verifications/);
  assert.match(sql, /owner_discord_id = \(/);
  assert.doesNotMatch(sql, /grant execute on function public\.get_my_bot_verifications\(\) to anon/);
});

test('owner login restored/kept: landing public, dashboard pages gated, Sign in present', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  const landing = readFileSync(new URL('../src/pages/Landing.jsx', import.meta.url), 'utf8');
  const routing = readFileSync(new URL('../src/routing.js', import.meta.url), 'utf8');
  // Landing is public; app pages render only after the login gate.
  assert.match(app, /route\.page === 'landing'/);
  assert.match(app, /isSupabaseConfigured && !ownerUser/);
  assert.match(app, /<OwnerLogin/);
  assert.match(routing, /GATED_PAGES = \['dashboard', 'create', 'users', 'subscription', 'custom-auth'\]/);
  // Sign in entry points exist on the landing page.
  assert.match(landing, /#\/login/);
  assert.match(landing, /Sign in/);
  // Bot data section lives inside the gated All Users page only.
  const allUsers = readFileSync(new URL('../src/pages/AllUsers.jsx', import.meta.url), 'utf8');
  assert.match(allUsers, /Bot verifications/);
  assert.match(allUsers, /listMyBotVerifications/);
});

test('bot verify success: Return to server redirect; duplicate never redirects', async () => {
  const page = readFileSync(new URL('../src/pages/BotVerifyPage.jsx', import.meta.url), 'utf8');
  assert.match(page, /Return to server/);
  assert.match(page, /https:\/\/discord\.com\/channels\/\$\{returnGuildId\}/);
  assert.match(page, /result === 'verified' && returnGuildId/, 'redirect is success-only');
  assert.match(page, /Redirecting in \{countdown\}s/);
  const sql = readFileSync(new URL('../supabase/migrations/20261229140000_bot_verify.sql', import.meta.url), 'utf8');
  assert.match(sql, /add column if not exists channel_id text/);
  assert.match(sql, /'verified'::text, v_session\.guild_name, v_session\.guild_id, v_session\.channel_id/);
  // Outcome row carries the redirect target through data.js untouched.
  __setSupabaseClientForTests(rpcClient(async () => ({
    data: [{ status: 'verified', guild_name: 'Astral', guild_id: '123', channel_id: '456' }], error: null,
  })));
  try {
    const outcome = await completeBotVerification({ token: 'tok', ip: '203.0.113.9', consent: 'agreed' });
    assert.equal(outcome.guild_id, '123');
    assert.equal(outcome.channel_id, '456');
  } finally { __setSupabaseClientForTests(null); }
});
