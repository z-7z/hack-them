# Verify

Verification links for Discord servers. **Dashboard**, **Create Link**,
**All Users**, **Subscription**, and the public verify page opened from
a created link.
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
- The owner creates a link for a server (expiry, max uses, and
  "Request email access" — **on by default**, the owner can turn it off
  per link). Links are stored in Supabase — never in the browser.
- A visitor opens `#/verify/<token>` and registers with name + email, or
  with **Continue with Discord** (captures Discord ID, username, avatar,
  email). A visitor Discord session is signed out automatically after a
  successful verification, so it can never replace the owner's session.
  If a session already exists in that browser, the page warns instead of
  silently replacing it.
- Consent is never removed and email is never auto-shared: if the link
  requests email access (the default), the visitor must press **Agree**
  or **Disagree** on the fixed consent screen before anything is stored:
  *"The owner of server "…" wants access to your email address. Your email
  and IP address will be visible to the server owner for verification and
  anti-abuse purposes."* — **Agree** stores the email + IP and shows them
  in All Users; **Disagree** completes verification without storing the
  email (shown as "Not shared"). A SHA-256 `email_hash` is always kept so
  the same email/Discord ID cannot verify twice on one link.
- Duplicate IPs are flagged in All Users; expired, disabled, or exhausted
  links show a clear error. Every storage/auth error is shown in the UI
  with the real message — nothing fails silently into an empty list.
- **Custom Link Site Style** (public beta): each link has its own
  verify-page style, edited in Create Link or later via **Customize**
  on Dashboard / Create Link, with live preview — presets
  (Default/Dark/Light), accent/background/card/text colors (validated
  hex), logo + background image URLs (https only), custom title,
  description, button text, and custom HTML/CSS (max 20 KB). The
  **main registration card** is designed with validated editor fields:
  card opacity, border color/width, corner radius, shadow strength,
  glass backdrop blur; Discord / verify / Agree / Disagree button
  colors, radius (40px = pill), height, border width, font size/weight,
  full or auto width; textbox background/text/border/radius/height/
  border width/font/placeholder/focus colors. Empty colors follow the
  theme, so older styles render unchanged. The custom HTML is a
  **full-page design layer**: it fills the whole viewport (edge to
  edge, like a landing page) inside a sandboxed iframe (`sandbox=""`,
  no scripts, pointer-events disabled) with a strict CSP, layered
  behind the main card and a **fixed visitor warning bar at the
  bottom** ("Only continue if you trust this server. Never enter your
  details on a verification link from an unknown server."), so custom
  code cannot hide, overlay, replace, or click-capture them. The editor explains this split ("What you
  can customize" vs "Fixed by Verify"), labels each part in the live
  preview (which mirrors the full-page layout), and offers an
  **Insert starter template** button: a commented, sectioned
  full-page template (header/logo, big title, description, custom
  content, main-card section documenting the card/button/textbox
  fields, footer) with `{{server_name}}`, `{{title}}`,
  `{{description}}`, `{{card_bg}}`, and `{{accent}}` placeholders,
  replaced with HTML-escaped values
  when the layer renders. Inserting never deletes existing code — the
  template is appended below it. An AI agent that scans custom code is planned; until
  then the sandbox is the boundary. Style is stored as
  `verify_links.style` (jsonb); if that column is missing in
  production, saving shows a clear error instead of silently dropping
  the style.
- Every signed-in owner gets a **Download Users** button on All Users.
  It downloads `Users.zip` with one `<name>.json` file per user who
  registered through that owner's links (email included only when the
  visitor agreed to share it). Site admins — `hash.lua`, `mrd.dev`,
  `uyk2` — are the people responsible for the site and are listed in
  the footer; they do not gate the button.

## Subscription plans

- **Free ($0/month)** — create verification links with the default style,
  Discord/email visitor sign-in, Request email access consent,
  All Users, and **Download Users** (never gated).
- **Premium ($3/month)** — everything in Free, plus **Custom Link Style** for
  your own links: full-page custom HTML/CSS, main card / button /
  textbox design, logo, background image, and presets, with priority
  support from the site admins.
- There is **no payment flow yet**. Premium ($3/month) is activated
  manually: contact site admins to activate Premium
  (`hash.lua` · `mrd.dev` · `uyk2`) and share the email/Discord
  username you sign in with. Users cannot upgrade themselves —
  `verify_subscriptions` is read-only for clients (no insert/update
  policy). Site admins are always Premium.
- **Beta safety:** until Arena AI applies the subscription migration
  in production, everyone is **Premium beta** (fail-open only when the
  table/RPC is missing) so nobody is locked out of customization
  early. Once the migration is applied, Free owners see a locked
  style preview with an upgrade prompt, default-style links keep
  working, and a database trigger rejects non-default styles from
  non-Premium owners. Expired Premium resolves back to Free.
- The dashboard **Subscription** page (`#/subscription`) shows the
  current plan, expiry, feature comparison, and activation steps;
  the landing page has a **Pricing** section with the same plans.

### Grant Premium manually (admins / Arena AI, SQL Editor)

By account email, for 30 days:

```sql
insert into public.verify_subscriptions (user_id, plan, status, expires_at)
select id, 'premium', 'active', now() + interval '30 days'
from auth.users
where lower(email) = lower('customer@example.com')
on conflict (user_id) do update
  set plan = 'premium', status = 'active',
      expires_at = excluded.expires_at, updated_at = now();
```

By user UUID, no expiry:

```sql
insert into public.verify_subscriptions (user_id, plan, status, expires_at)
values ('<user-uuid>', 'premium', 'active', null)
on conflict (user_id) do update
  set plan = 'premium', status = 'active',
      expires_at = null, updated_at = now();
```

Revoke / downgrade to Free:

```sql
update public.verify_subscriptions
set plan = 'free', status = 'cancelled', updated_at = now()
where user_id = (select id from auth.users where lower(email) = lower('customer@example.com'));
```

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
- `verify_links.style` jsonb column for Custom Link Site Style
- `verify_subscriptions` table (Free/Premium, owner-read-only RLS, no
  client self-upgrade), `get_my_subscription()` RPC (expired Premium
  resolves to Free), and a trigger rejecting non-default link styles
  from non-Premium owners (site admins exempt)
- `get_verify_link(p_token)` — public link lookup for the verify page
  (returns `style` too; the migration drops/recreates the function
  because its return type changed)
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

### Arena AI: apply the style migration + redirect (owner instruction)

Supabase changes are applied by Arena AI, not Muse. Give Arena AI
exactly this prompt:

```text
In my Supabase project used by the Verify website (zeox.xyz /
api.desv.online), do exactly these two things and change nothing else:

1. Run the full contents of supabase/migrations/20261227222633_verify.sql
   from the z-7z/Website repo (main branch) in the SQL Editor. It is
   idempotent. It must add the verify_links.style jsonb column,
   recreate get_verify_link(p_token) so it also returns style, and add
   the verify_subscriptions table + get_my_subscription() RPC + the
   Premium style trigger. Confirm back: the style column exists,
   get_verify_link returns it, verify_subscriptions exists, and
   get_my_subscription() returns plan/status/expires_at.
   NOTE: once this runs, Custom Link Style becomes Premium-only
   (Premium beta ends). Grant Premium first to anyone who should keep
   customizing, using the grant SQL in README "Grant Premium manually".

2. Authentication -> URL Configuration -> Redirect URLs: add
   https://api.desv.online/** and keep https://zeox.xyz/**.
   Do not change the Site URL unless it is empty.
   Confirm back the full redirect URL list.
```

Until step 1 is applied, creating/saving a link style in production
shows: "Custom Link Style storage is not ready in the database yet.
Arena AI must apply supabase/migrations/20261227222633_verify.sql …"
Nothing is silently dropped and there is no localStorage fallback in
production.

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

## Code structure

- `src/App.jsx` — router/composition only (hash routing + auth gate).
- `src/pages/` — Landing, Login, Dashboard, CreateLink, AllUsers,
  Subscription, VerifyPage.
- `src/components/` — Shell (sidebar/mobile nav + plan badge),
  StyleEditor (custom style editor + preview + warning), PlanCards
  (Free/Premium cards + comparison), ui (shared small pieces/helpers).
- `src/subscription.js` — plan features/comparison, admin Premium,
  expiry resolution, beta fail-open error detection.
- `src/data.js` — storage/auth data layer (Supabase + local fallback).
- `src/link-style.js` — style validation, presets, starter template,
  sandboxed full-page layer builder. `src/config.js`, `src/zip.js`,
  `src/users-export.js`, `src/routing.js`, `src/auth-callback.js`,
  `src/session-keys.js`, `src/admins.js`, `src/supabase.js` — focused helpers.

## Run locally

```bash
npm install
npm run dev     # localStorage fallback if no Supabase env is set
npm test        # data-layer, style, consent, export, subscription tests (50)
npm run build   # production build into dist/
```

Routing is hash-based (`#/dashboard`, `#/create`, `#/users`, `#/subscription`,
`#/verify/<token>`) so verification links work on static hosting without
server rewrites. `vercel.json` and `public/_redirects` SPA fallbacks are
included.

## Owner test checklist

1. Open the site in a private window → owner login is required.
2. Sign in, create a link ("Request email access" is on by default;
   customize its style in the same form, or later via Customize).
3. Open the link in a second browser/private window, register, press
   **Agree**.
4. Back in the owner session, **All Users** shows the user with email + IP.
5. Repeat with **Disagree** (different email) → email shows "Not shared".
6. Open **Subscription**: current plan badge, Free vs Premium
   comparison, and activation steps show. On Free, Create Link shows
   the locked Custom Link Style preview and default-style links still
   create; on Premium, the style editor unlocks.

## Custom Auth (owner Discord bot, Premium)

Premium owners can verify visitors through **their own** Discord application
instead of the shared Verify Discord login.

1. Go to **Custom Auth** in the sidebar and paste your Discord application's
   **Application ID** and **OAuth Secret** (optional Bot Token), then save.
2. In the Discord Developer Portal → your application → **OAuth2 → Redirects**,
   add the Redirect URI shown on the Custom Auth page:
   `https://pazecqomkwyhtlsexlkr.supabase.co/functions/v1/discord-exchange`
3. Visitors on your links then see a **Run Your Auth** button: they sign in with
   your application (handled server-side by the `discord-exchange` edge
   function — your secret never reaches the browser), pass the smart captcha
   (adaptive math/sequence challenge, then a visual grid), and land on the
   verified page. No Verify account is needed for visitors; the captcha gate
   also applies to the shared-Discord and email-form paths.

The OAuth Secret is stored in `public.owner_bots` behind owner-only RLS with
Premium-only writes. Cloudflare Turnstile can be layered in later.
