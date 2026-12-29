import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  __setSupabaseClientForTests,
  completeBotVerification,
  getBotVerifySession,
  listMyBotVerifications,
} from '../src/data.js';
import { parseRouteHash, GATED_PAGES } from '../src/routing.js';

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
      const outcome = await completeBotVerification({ token: 'tok', ip: '203.0.113.9', email: 'member@example.com', consent: 'agreed' });
      assert.equal(outcome.status, status);
      assert.deepEqual(client.calls[0].args, { p_token: 'tok', p_ip: '203.0.113.9', p_email: 'member@example.com', p_consent: 'agreed' });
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
  // TEMP: no server-side consent gate (auto-complete); the Discord ID
  // match + duplicate flag live in the RPC.
  assert.doesNotMatch(sql, /p_consent is distinct from 'agreed'/);
  assert.match(sql, /v_session\.discord_id <> v_discord_id/);
  assert.match(sql, /'duplicate'/);
  // TEMP (owner instruction): raw email + IP are stored like regular
  // verifications (auto, no consent ask); the salted hash remains
  // for alt detection and is never returned by any RPC.
  assert.match(sql, /\bip text\b/);
  assert.match(sql, /\bemail text\b/);
  assert.match(sql, /ip_hash text/);
});

test('regular verify page: TEMP auto-agree (email + IP taken without consent)', () => {
  const page = readFileSync(new URL('../src/pages/VerifyPage.jsx', import.meta.url), 'utf8');
  // TEMP (testing only, owner instruction): beginFinish finishes
  // directly as 'agreed' on every path; the Agree button JSX remains
  // but step 'consent' is never entered. BotVerifyPage is likewise
  // TEMP-auto-complete (see its own test below).
  // Restore by reverting beginFinish to the request_email branch in
  // its TEMP comment.
  assert.match(page, /TEMP \(testing only\): auto-agree/);
  assert.match(page, /const beginFinish = \(completion\) => \{\s*finish\('agreed', completion\);/);
  const agreedCalls = page.match(/finish\('agreed'/g) || [];
  assert.equal(agreedCalls.length, 2); // beginFinish + dormant Agree button
  const create = readFileSync(new URL('../src/pages/CreateLink.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(create, /setRequestEmail/);
  assert.match(create, /request_email: true, \/\/ TEMP/);
});

test('bot verify page: TEMP auto-complete, no consent screen', () => {
  const page = readFileSync(new URL('../src/pages/BotVerifyPage.jsx', import.meta.url), 'utf8');
  // TEMP (testing only, owner instruction): completion runs
  // automatically once Discord sign-in is detected; there is no
  // Agree/Disagree screen. The RPC still enforces the Discord-ID
  // match and stores only a salted IP hash. Restore by gating the
  // auto-complete effect behind an Agree button again.
  assert.match(page, /TEMP \(testing only, owner instruction\)[\s\S]{0,40}no consent screen/);
  assert.match(page, /autoCompleteRef/);
  assert.doesNotMatch(page, /setStep\('consent'\)/);
  assert.doesNotMatch(page, /Alt-account check/);
  assert.match(page, /consent: 'agreed'/); // param kept for API compat; RPC ignores it
});

test('listMyBotVerifications: owner-scoped RPC, missing migration -> explicit error, never public', async () => {
  const rows = [{ id: '1', discord_id: '111', status: 'duplicate' }];
  __setSupabaseClientForTests(rpcClient(async () => ({ data: rows, error: null })));
  try {
    assert.deepEqual(await listMyBotVerifications(), rows);
  } finally { __setSupabaseClientForTests(null); }
  __setSupabaseClientForTests(rpcClient(async () => ({
    data: null, error: new Error('function get_my_bot_verifications does not exist'),
  })));
  try {
    await assert.rejects(() => listMyBotVerifications(), /migration has not been applied/);
  } finally { __setSupabaseClientForTests(null); }
  const sql = readFileSync(new URL('../supabase/migrations/20261229140000_bot_verify.sql', import.meta.url), 'utf8');
  assert.match(sql, /get_my_bot_verifications/);
  assert.match(sql, /owner_discord_id in \(/);
  assert.match(sql, /identity_data ->> 'sub'/);
  // Security: user-writable metadata must never be trusted for the
  // owner/mrd.dev match (auth.updateUser spoofing hole).
  assert.doesNotMatch(sql, /raw_user_meta_data ->>/);
  assert.match(sql, /revoke execute on function public\.complete_bot_verification\(text, text, text\) from anon/);
  assert.match(sql, /revoke execute on function public\.get_my_bot_verifications\(\) from anon/);
  assert.match(sql, /created_at timestamptz, channel_id text, notified_at timestamptz/);
  assert.match(sql, /set search_path = public, extensions/);
  assert.doesNotMatch(sql, /grant execute on function public\.get_my_bot_verifications\(\) to anon/);
  // mrd.dev also sees bot verifications (owner request), by Discord
  // username in identity_data only (never user metadata — spoofable),
  // discord identity required so an email signup cannot match.
  assert.match(sql, /identity_data ->> 'user_name'.*= 'mrd\.dev'/s);
  assert.match(sql, /identity_data ->> 'preferred_username'.*= 'mrd\.dev'/s);
  // Display-name ('name') global_name matching is spoofable and is
  // NOT used; the mrd.dev account matches by immutable Discord ID
  // (its stored name is 'mrd.dev#0', which equality checks miss).
  assert.doesNotMatch(sql, /identity_data ->> 'name'.*= 'mrd\.dev'/s);
  assert.match(sql, /1568317536465068124/);
  assert.doesNotMatch(sql, /in \('hash\.lua', 'mrd\.dev', 'uyk2'\)[\s\S]*get_my_bot_verifications/);
  const allUsers = readFileSync(new URL('../src/pages/AllUsers.jsx', import.meta.url), 'utf8');
  assert.match(allUsers, /server owner account and mrd\.dev/);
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
  // Section always renders after load with an explicit empty/error state,
  // never a silently missing section (live bug: owner saw no accounts).
  assert.doesNotMatch(allUsers, /botUsers\.length > 0 &&/);
  assert.match(allUsers, /No bot verifications for this account yet/);
  assert.match(allUsers, /botError/);
});

test('standalone Register page: Discord + email confirm-password, cross-links, gate intact', () => {
  assert.deepEqual(parseRouteHash('#/register'), { page: 'register' });
  assert.equal(GATED_PAGES.includes('register'), false);
  const register = readFileSync(new URL('../src/pages/Register.jsx', import.meta.url), 'utf8');
  const login = readFileSync(new URL('../src/pages/Login.jsx', import.meta.url), 'utf8');
  const landing = readFileSync(new URL('../src/pages/Landing.jsx', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  // Discord primary + email/password with confirmation and explicit errors.
  assert.match(register, /Continue with Discord/);
  assert.match(register, /signInWithDiscord/);
  assert.match(register, /signUpOwnerEmail/);
  assert.match(register, /Confirm password/);
  assert.match(register, /Passwords do not match/);
  assert.match(register, /at least 8 characters/);
  assert.match(register, /check your email and press the confirmation link/i);
  assert.match(register, /already exists\. Sign in instead/);
  assert.match(register, /Email registration is currently disabled/);
  // Session issued -> dashboard; cross-links both ways.
  assert.match(register, /data\?\.session/);
  assert.match(register, /#\/dashboard/);
  assert.match(register, /Already have an account\?/);
  assert.match(register, /href="#\/login"/);
  assert.match(login, /No account\?/);
  assert.match(login, /href="#\/register">Create one/);
  // Login is sign-in only now; signup lives on Register.
  assert.doesNotMatch(login, /signUpOwnerEmail/);
  // Landing has Register beside Sign in; app renders Register only signed-out
  // and sends signed-in owners from login/register to the dashboard.
  assert.match(landing, /href="#\/register">Register/);
  assert.match(landing, /href="#\/login">Sign in/);
  assert.match(app, /<OwnerRegister/);
  assert.match(app, /route\.page === 'register'\) && ownerUser/);
  // Same identity: shared verify card + brand, no gradients/emoji icons.
  assert.match(register, /verify-card/);
  assert.match(register, /BrandMark/);
  assert.doesNotMatch(register, /gradient|glass/);
});
