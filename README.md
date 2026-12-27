# Verify

Verification links for Discord servers. **Dashboard**, **Create Link**,
**All Users**, and the public verify page opened from a created link.
English-only UI, grey/black/white. There are no bot APIs yet — this is
the complete website only.

## Domains

- **Dashboard / landing:** `https://zeox.xyz`
- **Verification links and future APIs:** `https://api.desv.online`
  (owner decision: do not rely on zeox for the API). Every generated or
  copied verification link is `https://api.desv.online/#/verify/<token>`,
  no matter which origin the dashboard was opened on. The constant lives
  in `src/config.js` (`API_ORIGIN` / `VERIFY_LINK_ORIGIN`, overridable at
  build time with `VITE_VERIFY_LINK_ORIGIN`). When bot APIs are built,
  their base URL is `https://api.desv.online`.

### Make api.desv.online live (owner steps)

Until these steps are done, generated links will not open — the
zeox.xyz dashboard keeps working either way.

1. **Vercel:** open the same Vercel project that serves `zeox.xyz` →
   Settings → Domains → add `api.desv.online`.
2. **DNS:** at the `desv.online` DNS provider, add the record Vercel
   shows for the subdomain — normally a `CNAME` record, name `api`,
   value `cname.vercel-dns.com` (use exactly what Vercel displays if it
   differs). Wait for Vercel to mark the domain valid and issue the SSL
   certificate.
3. **Supabase:** Authentication → URL Configuration → Redirect URLs:
   add `https://api.desv.online/**` and keep `https://zeox.xyz/**`
   (visitor Discord login returns to whichever origin the link was
   opened on). Site URL can stay `https://zeox.xyz`.
4. **Discord:** nothing to change — the Discord app's OAuth2 redirect
   stays the Supabase callback
   (`https://<project>.supabase.co/auth/v1/callback`).
5. Test: create a link in the dashboard, copy it, open it in a private
   window — it should load the verify page on `api.desv.online`.

## How it works

- **Login is mandatory** to use the site. Dashboard, Create Link, and
  All Users require an owner account (email + password, or Discord).
  Each owner only ever sees their own links and users (Row Level Security,
  `owner_id = auth.uid()`).
- The owner creates a link for a server (expiry, max uses, optional
  "Request email access"). Links are stored in Supabase — never in the
  browser.
- A visitor opens `#/verify/<token>` and registers with name + email, or
  with **Continue with Discord** (captures Discord ID, username, avatar,
  email). A visitor Discord session is signed out automatically after a
  successful verification, so it can never replace the owner's session.
  If a session already exists in that browser, the page warns instead of
  silently replacing it.
- If the link requests email access, the visitor sees a consent screen:
  *"The owner of server "…" wants access to your email address. Your email
  and IP address will be visible to the server owner for verification and
  anti-abuse purposes."* — **Agree** stores the email + IP and shows them
  in All Users; **Disagree** completes verification without storing the
  email (shown as "Not shared"). A SHA-256 `email_hash` is always kept so
  the same email/Discord ID cannot verify twice on one link.
- Duplicate IPs are flagged in All Users; expired, disabled, or exhausted
  links show a clear error. Every storage/auth error is shown in the UI
  with the real message — nothing fails silently into an empty list.
- Every signed-in owner gets a **Download Users** button on All Users.
  It downloads `Users.zip` with one `<name>.json` file per user who
  registered through that owner's links (email included only when the
  visitor agreed to share it). Site admins — `hash.lua`, `mrd.dev`,
  `uyk2` — are the people responsible for the site and are listed in
  the footer; they do not gate the button.

## Storage: Supabase (required)

Production builds **require** Supabase. If `VITE_SUPABASE_URL` /
`VITE_SUPABASE_ANON_KEY` are missing, the deployed site shows a
configuration-error screen instead of pretending to work with per-browser
storage. (The localStorage fallback in `src/data.js` exists only for
`npm run dev` and the node tests.)

### 1. Apply the database migration

Run `supabase/migrations/20261227222633_verify.sql` in the Supabase SQL
Editor (or `supabase db push`). It is idempotent and creates:

- `verify_links` and `verify_users` tables with unique constraints
  (one verification per email hash / Discord ID per link)
- RLS policies: owners manage only their own links; owners read only
  their own users; visitors cannot write tables directly
- `get_verify_link(p_token)` — public link lookup for the verify page
- `submit_verification(p_token, p_name, p_discord_id, p_email, p_consent, p_ip)`
  — security-definer RPC that validates the link (exists / not disabled /
  not expired / under max uses) under a row lock, rejects duplicates,
  stores the email only on Agree, and increments `uses` atomically

### 2. Auth providers

In Supabase → Authentication:

- Enable **Email** sign-ups (owner accounts).
- Enable **Discord** OAuth (owner login + visitor verification) with your
  Discord application client ID/secret.
- Add redirect URLs: `https://zeox.xyz/**`,
  `https://api.desv.online/**` (verification-link origin), and
  `http://localhost:5173/**` for local development.

### 3. Environment variables

Set on the host (e.g. Vercel → Project → Settings → Environment
Variables), then redeploy:

```
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon/publishable key>
```

Host variables override everything. The committed `.env.production`
contains **only** the public project URL and the anon/publishable key —
public by design, embedded in the browser bundle anyway, and protected
by RLS — so the production build stays configured even without dashboard
env vars. **Never** put the `service_role` key in frontend code, host
frontend variables, or any committed file.

## Run locally

```bash
npm install
npm run dev     # localStorage fallback if no Supabase env is set
npm test        # data-layer + production-mode tests (11)
npm run build   # production build into dist/
```

Routing is hash-based (`#/dashboard`, `#/create`, `#/users`,
`#/verify/<token>`) so verification links work on static hosting without
server rewrites. `vercel.json` and `public/_redirects` SPA fallbacks are
included.

## Owner test checklist

1. Open the site in a private window → owner login is required.
2. Sign in, create a link with "Request email access" on.
3. Open the link in a second browser/private window, register, press
   **Agree**.
4. Back in the owner session, **All Users** shows the user with email + IP.
5. Repeat with **Disagree** (different email) → email shows "Not shared".
