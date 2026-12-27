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
