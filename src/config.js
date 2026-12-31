// Verify domains.
//
// The dashboard/landing live on https://zeox.xyz, but verification links
// and future APIs use https://api.desv.online (owner decision 2026-12-28:
// do not rely on zeox for the API). Generated/copied verification links
// therefore always point at API_ORIGIN, no matter which origin the owner
// opened the dashboard on.
//
// Override at build time with VITE_VERIFY_LINK_ORIGIN if the link domain
// ever changes; the default below is the production value.
//
// Note: api.desv.online must be attached to the same Vercel project that
// serves zeox.xyz (plus its DNS record) or generated links will not open.
// See README "Domains" for the exact owner steps. No bot APIs exist yet;
// when they are built, their base URL is API_ORIGIN.
const env = import.meta.env ?? {};

export const API_ORIGIN = String(
  env.VITE_VERIFY_LINK_ORIGIN || 'https://api.desv.online',
).replace(/\/+$/, '');

export const VERIFY_LINK_ORIGIN = API_ORIGIN;

// Path form (/verify/<token>): on Vercel the edge middleware serves
// per-link Discord embed tags for these and redirects browsers into
// the hash-routed app. Hash-form links (#/verify/<token>) keep
// working unchanged.
export function verifyLinkUrl(token, origin = VERIFY_LINK_ORIGIN) {
  return `${String(origin).replace(/\/+$/, '')}/verify/${token}`;
}
