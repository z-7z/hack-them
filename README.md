# PROJECT_NAME

Verification links for Discord servers. Server owners create a link;
visitors register through it (name + email, or Discord sign-in) and the
owner sees every verified user in the dashboard.

The landing page is public — no account needed to visit the site.
Owner pages (Dashboard, Create Link, All Users, Subscription, Custom
Auth) require sign-in, and each owner only ever sees their own links
and users (enforced by Row Level Security).

## Features

- **Verification links** — expiry, max uses, disable anytime. Links are
  stored in Supabase, never in the browser.
- **Visitor registration** — name + email form, or Discord sign-in
  (captures Discord ID, username, avatar, and email when shared).
  Duplicate emails/Discord IDs per link are rejected, duplicate IPs
  are flagged in All Users.
- **Invisible captcha** — no puzzles or widgets. Passive behavior
  tracking (pointer movement, touches, keystroke timing, clicks,
  scroll) plus VPN/proxy/Tor detection on the visitor's IP.
- **Custom Auth (Premium)** — owners can verify visitors through their
  own Discord application instead of the shared Discord login. Secrets
  are exchanged server-side by a Supabase Edge Function; the Custom
  Auth page includes a live OAuth2 test button ("Run Your Auth").
- **Custom Link Style (Premium)** — per-link verify-page styling with
  live preview: colors, logo/background images, custom title,
  description, button text, card/button/textbox design fields, and
  sandboxed custom HTML/CSS (no scripts, behind the main card).
- **Plans** — Free and Premium (`verify_subscriptions`). There is no
  payment flow yet; Premium is activated manually by a site admin
  (SQL in the migration notes below). Site admins are configured in
  `src/admins.js`.
- **Download Users** — export every verified user as a ZIP of JSON
  files from All Users.

## Tech stack

- React 18 + Vite (hash routing, no server rewrites needed)
- Supabase (Postgres, Auth, Edge Functions) via `@supabase/supabase-js`
- Deploys as a static site (`vercel.json` + `public/_redirects` included)

## Quick start

Prerequisites: Node.js 18+ and a Supabase project.

```bash
npm install
cp .env.example .env   # then fill in your Supabase values
npm run dev
```

Without Supabase env values, `npm run dev` uses a localStorage fallback
(for local experiments and the test suite only — production builds
require Supabase and show a configuration error instead).

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `VITE_SUPABASE_URL` | Yes | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Yes | Anon/publishable key (public by design, protected by RLS) |
| `VITE_VERIFY_LINK_ORIGIN` | No | Origin used in generated verification links. Defaults to the value in `src/config.js`; set this to your own link domain. |

> **Never** put the `service_role` key in frontend code, host frontend
> variables, or any committed file. The committed `.env.production`
> contains only the public project URL and anon/publishable key for
> this deployment — replace it with your own values (or delete it and
> set host environment variables) when self-hosting.

## Database setup

Run `supabase/migrations/20261227222633_verify.sql` in the Supabase SQL
Editor (or `supabase db push`). It is idempotent and creates:

- `verify_links` / `verify_users` tables with unique constraints
  (one verification per email hash / Discord ID per link)
- Row Level Security: owners manage only their own links and read only
  their own users; visitors cannot write tables directly
- `verify_links.style` (jsonb) for Custom Link Style
- `verify_subscriptions` + `get_my_subscription()` (expired Premium
  resolves back to Free) and a trigger rejecting non-default styles
  from non-Premium owners
- `owner_bots` for Custom Auth (owner-only RLS, Premium-only writes)
- RPCs: `get_verify_link(p_token)` (public link lookup) and
  `submit_verification(...)` (validates the link under a row lock,
  rejects duplicates, enforces uses atomically)

### Auth providers

In Supabase → Authentication:

- Enable **Email** sign-ups (owner accounts).
- Enable **Discord** OAuth with your Discord application's client
  ID/secret (owner login + the shared visitor Discord login).
- Add redirect URLs for every origin you serve, e.g.
  `https://<dashboard-domain>/**`, `https://<link-domain>/**`, and
  `http://localhost:5173/**` for local development.

### Custom Auth Edge Function

The owner-bot flow needs a `discord-exchange` Supabase Edge Function
deployed on your project (it exchanges the Discord code with the
owner's secret server-side and redirects back with a one-time code).
The Redirect URI to register in your Discord app is shown on the
Custom Auth page once the function is deployed.

### Grant Premium manually (site admins, SQL Editor)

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

## Deployment

Static hosting (Vercel works out of the box):

- Build command: `npm run build` · Output: `dist`
- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (and optionally
  `VITE_VERIFY_LINK_ORIGIN`) in the host's environment variables, then
  redeploy.
- Point your dashboard domain and link domain at the deployment, and
  add both origins to Supabase Auth redirect URLs (see above).

## Project structure

```
src/
  App.jsx            router/composition (hash routing + auth gate)
  pages/             Landing, Login, Dashboard, CreateLink, AllUsers,
                     Subscription, CustomAuth, VerifyPage
  components/        Shell, StyleEditor, PlanCards, ui
  data.js            storage/auth data layer (Supabase + local fallback)
  captcha.js         invisible captcha (behavior scoring + VPN detection)
  link-style.js      style validation, presets, sandboxed layer builder
  subscription.js    plan features/comparison, expiry resolution
  config.js          link/API origin constants
  admins.js          site admin credits (replace with your own)
  ...
supabase/migrations/ database schema, RLS, RPCs
tests/               node test suite
```

## Scripts

```bash
npm run dev      # local development server
npm test         # test suite (data layer, style, captcha, export, plans)
npm run build    # production build into dist/
npm run preview  # preview the production build
```

Routing is hash-based (`#/dashboard`, `#/create`, `#/users`,
`#/subscription`, `#/custom-auth`, `#/verify/<token>`) so verification
links work on static hosting without server rewrites.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT — see [LICENSE](LICENSE).

Copyright (c) 2026 PROJECT_NAME
