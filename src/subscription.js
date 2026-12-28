// Verify subscription plans: Free vs Premium.
//
// Premium unlocks Custom Link Site Style (full-page HTML/CSS, main
// card / button / textbox design, logo/background, presets). Everything
// else — creating links with the default style, Discord/email sign-in,
// Request email access consent, All Users, and Download Users — stays
// free for every signed-in owner (Download Users is never gated).
//
// Premium is $3/month, activated manually by the site admins (no
// payment flow yet; see README grant SQL). Users cannot
// upgrade themselves — verify_subscriptions has no client write policy.
//
// Beta safety: until Arena AI applies the subscription migration in
// production, getSubscription() fails OPEN as Premium beta (see
// src/data.js) so nobody is locked out of customization early. Once
// the table/RPC exist, the real plan is enforced. Site admins are
// always Premium.

import { SITE_ADMINS } from './admins.js';
import { DEFAULT_STYLE, normalizeStyle } from './link-style.js';

export const FREE_FEATURES = [
  'Create verification links (default style)',
  'Discord and email sign-in for visitors',
  'Request email access consent (Agree / Disagree)',
  'All Users with IP and duplicate-IP flag',
  'Download Users (Users.zip)',
];

export const PREMIUM_FEATURES = [
  'Everything in Free',
  'Custom Link Style for your own links',
  'Full-page custom HTML/CSS design',
  'Main card, button, and textbox design',
  'Logo, background image, and style presets',
  'Priority support from the site admins',
];

/** Feature comparison rows: [label, free, premium] (true/false/text). */
export const PLAN_COMPARISON = [
  ['Verification links', true, true],
  ['Default link style', true, true],
  ['Discord / email visitor sign-in', true, true],
  ['Request email access consent', true, true],
  ['All Users + duplicate-IP flag', true, true],
  ['Download Users (Users.zip)', true, true],
  ['Custom Link Style', false, true],
  ['Full-page custom HTML/CSS', false, true],
  ['Card / button / textbox design', false, true],
  ['Logo, background, presets', false, true],
  ['Support', 'Standard', 'Priority'],
];

export const FREE_PRICE_LABEL = '$0';
export const PREMIUM_PRICE_LABEL = '$3/month';

export const PREMIUM_ACTIVATION_TEXT =
  'Contact site admins to activate Premium: ' + SITE_ADMINS.join(' · ') + '.';

/** Lowercased identity candidates for a Supabase auth user. */
export function userIdentityNames(user) {
  if (!user) return [];
  const names = [];
  const push = (value) => {
    const v = String(value || '').trim().toLowerCase();
    if (v) names.push(v);
  };
  const pushEmailLocal = (value) => {
    const v = String(value || '').trim().toLowerCase();
    if (v.includes('@')) push(v.split('@')[0]);
  };
  const meta = user.user_metadata || {};
  for (const key of ['user_name', 'preferred_username', 'full_name', 'name']) {
    push(meta[key]);
  }
  pushEmailLocal(user.email);
  pushEmailLocal(meta.email);
  for (const identity of user.identities || []) {
    const data = identity.identity_data || {};
    for (const key of ['user_name', 'preferred_username', 'full_name', 'name']) {
      push(data[key]);
    }
    pushEmailLocal(data.email);
  }
  return names;
}

/** Site admins (hash.lua, mrd.dev, uyk2) are always Premium. */
export function isSiteAdminUser(user) {
  const admins = SITE_ADMINS.map((a) => a.toLowerCase());
  return userIdentityNames(user).some((name) => admins.includes(name));
}

function planResult(plan, source, extra = {}) {
  return {
    plan,
    isPremium: plan === 'premium',
    status: extra.status || (plan === 'premium' ? 'active' : 'free'),
    expiresAt: extra.expiresAt || null,
    source, // 'admin' | 'subscription' | 'expired' | 'free' | 'beta'
    beta: source === 'beta',
  };
}

/** Premium beta fail-open, used only before the migration is applied. */
export function betaSubscription() {
  return planResult('premium', 'beta', { status: 'beta' });
}

/**
 * Resolve the effective plan from a verify_subscriptions row (or the
 * get_my_subscription RPC row). Expired or inactive Premium => Free.
 */
export function resolvePlan({ subscription = null, user = null, now = Date.now() } = {}) {
  if (isSiteAdminUser(user)) return planResult('premium', 'admin');
  const row = Array.isArray(subscription) ? subscription[0] : subscription;
  if (!row || String(row.plan || '').toLowerCase() !== 'premium') {
    return planResult('free', 'free', {
      status: row?.status || 'free',
      expiresAt: row?.expires_at || null,
    });
  }
  const expiresAt = row.expires_at || null;
  const status = String(row.status || 'active').toLowerCase();
  if (status !== 'active') {
    return planResult('free', 'expired', { status, expiresAt });
  }
  if (expiresAt && new Date(expiresAt).getTime() <= now) {
    return planResult('free', 'expired', { status: 'expired', expiresAt });
  }
  return planResult('premium', 'subscription', { status, expiresAt });
}

/** Custom Link Style is the Premium gate. */
export function canUseCustomStyle(planInfo) {
  return Boolean(planInfo?.isPremium);
}

/** True when a style is exactly the default (Free) style. */
export function isDefaultStyle(style) {
  const normalized = normalizeStyle(style || {});
  return Object.keys(DEFAULT_STYLE).every(
    (key) => normalized[key] === DEFAULT_STYLE[key],
  );
}

/**
 * True only for "subscription table/RPC not applied yet" errors, so the
 * beta fail-open never masks a real database/auth failure.
 */
export function isMissingSubscriptionError(error) {
  const message = String(error?.message || error || '');
  const code = String(error?.code || '');
  if (code === 'PGRST202' || code === '42P01' || code === '42883') return true;
  return (
    /get_my_subscription|verify_subscriptions/i.test(message) &&
    /(does not exist|not found|schema cache|could not find)/i.test(message)
  );
}
