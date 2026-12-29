import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  __setSupabaseClientForTests,
  completeBotVerification,
  getBotVerifySession,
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

test('regular verify page: consent screen restored, no auto-agree path', () => {
  const page = readFileSync(new URL('../src/pages/VerifyPage.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /TEMP \(testing only\): auto-agree/);
  assert.match(page, /beginFinish/);
  assert.match(page, /link\?\.request_email/);
  // The only finish('agreed'...) call is the Agree button itself.
  const agreedCalls = page.match(/finish\('agreed'/g) || [];
  assert.equal(agreedCalls.length, 1);
  assert.match(page, /btn-agree[^>]*onClick=\{\(\) => finish\('agreed', pendingCompletion\)\}/);
});

test('bot verify page: fixed consent text, Disagree stores nothing', () => {
  const page = readFileSync(new URL('../src/pages/BotVerifyPage.jsx', import.meta.url), 'utf8');
  assert.match(page, /stored\s+only as a one-way hash/);
  assert.match(page, /nothing will be stored/);
  assert.match(page, /consent: 'agreed'/);
  assert.doesNotMatch(page, /completeBotVerification\(\{[^}]*consent: 'declined'/);
});
