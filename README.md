# Fake Verification Links For Steal Informations

A security-awareness simulator for Discord communities. Server owners
can create realistic-looking **fully verification pages** to teach
members how fake verification flows work and help them recognize
suspicious links.

This project is for authorized, transparent security training. It must
not collect real passwords, Discord session tokens, authentication
codes, or private information. Visitors are clearly told when they are
participating in a simulation.

## Features

-   **Simulation links** --- create unique links with expiration dates
    and maximum-use limits. Disable or delete links at any time.
-   **Demo visitor flow** --- visitors can enter a display name and an
    optional training-only email alias. The page clearly identifies the
    exercise as a simulation before submission.
-   **Discord sign-in (optional)** --- use legitimate Discord OAuth only
    when needed for an explicitly disclosed training exercise. Request
    the minimum scopes, never ask for passwords or verification codes,
    and explain what profile fields will be shared.
-   **Owner dashboard** --- view only the links and simulation results
    belonging to the signed-in owner.
-   **Duplicate detection** --- flag repeated demo submissions for
    review. Do not use IP addresses as covert identity trackers.
-   **Abuse prevention** --- expiry, usage limits, rate limits, and the
    ability to disable links immediately.
-   **Custom page style (Premium)** --- configure colors, logo,
    background, title, description, button text, card design, and
    textbox design. Custom HTML/CSS is sanitized and sandboxed; scripts
    are not allowed.
-   **Plans** --- Free and Premium tiers. Premium can be enabled
    manually by a site administrator until a payment provider is
    integrated.
-   **Export results** --- download simulation results as JSON files in
    a ZIP archive.

## Privacy and safety requirements

-   Never imitate Discord in a way that claims the page is an official
    Discord page.
-   Display a clear training/simulation notice before collecting any
    information.
-   Never collect Discord passwords, session tokens, MFA codes, recovery
    codes, or browser cookies.
-   Do not perform covert IP, VPN, proxy, or Tor identification. If
    basic abuse prevention requires network metadata, minimize it,
    document it, restrict access, and apply a short retention period.
-   Collect only fields needed for the exercise and provide a clear
    privacy notice.
-   Provide a way to delete test submissions.
-   Use Discord OAuth only through the official authorization flow and
    only with informed consent.
-   Do not share or sell visitor data.

## Tech stack

-   React 18 + Vite
-   Supabase (Postgres, Auth, Edge Functions) via
    `@supabase/supabase-js`
-   Static deployment on Vercel
-   Hash-based routing

## Quick start

Prerequisites: Node.js 18+ and a Supabase project.

``` bash
npm install
cp .env.example .env
npm run dev
```

Fill in the Supabase values in `.env` before running the app.

Without Supabase environment values, the development server may use a
local-only mock data adapter for interface testing. Production builds
must fail safely when required configuration is missing.

## Environment variables

  ---------------------------------------------------------------------------
  Variable                    Required                Description
  --------------------------- ----------------------- -----------------------
  `VITE_SUPABASE_URL`         Yes                     Supabase project URL

  `VITE_SUPABASE_ANON_KEY`    Yes                     Public anon/publishable
                                                      key, protected by RLS

  `VITE_VERIFY_LINK_ORIGIN`   No                      Public origin used for
                                                      generated simulation
                                                      links
  ---------------------------------------------------------------------------

Never put the Supabase `service_role` key in frontend code, browser
storage, client-side environment variables, or committed files. Keep
privileged secrets inside server-side Edge Functions.

## Database setup

Apply the SQL migration in `supabase/migrations/` using the Supabase SQL
Editor or Supabase CLI.

The schema should provide:

-   `simulation_links` --- owner-created training links, expiration,
    usage limits, enabled state, and safe display configuration.
-   `simulation_submissions` --- minimum necessary training results,
    linked to a simulation link.
-   `verify_subscriptions` --- owner plan and expiry information.
-   Row Level Security --- owners can manage only their own links and
    view only their own results.
-   Public submission RPC --- validates a link, checks expiry and usage
    limits atomically, and accepts only permitted demo fields.
-   Server-side validation --- rejects unexpected fields and limits
    request size and frequency.

Visitors must not be able to write directly to protected tables. Public
submission should go through a narrowly scoped server-side function or
RPC with strict validation.

## Authentication

In Supabase → Authentication:

-   Enable Email sign-in for site owners.
-   Enable Discord OAuth only if the application uses the official
    Discord authorization flow.
-   Configure exact redirect URLs for each deployed origin and local
    development.
-   Request only the OAuth scopes required by the feature.
-   Explain the requested scopes and shared profile fields before
    redirecting visitors.

## Custom page styling

Premium owners can customize each simulation page with:

-   Theme colors
-   Logo and background image
-   Page title and description
-   Button label
-   Card, button, and input appearance
-   Sanitized custom HTML/CSS behind the main content card

Custom content must not support JavaScript, external form submission,
hidden fields, credential prompts, or deceptive browser overlays. Render
it in a restricted sandbox.

## Plans

The project supports Free and Premium plans. Until billing is
implemented, a site administrator may activate Premium manually through
a controlled administrative process.

Do not expose administrative database credentials or privileged
subscription controls in the frontend.

## Deployment

Vercel configuration:

-   Build command: `npm run build`
-   Output directory: `dist`
-   Configure `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and
    optionally `VITE_VERIFY_LINK_ORIGIN`.
-   Add the deployed origins to Supabase Auth redirect URL settings.
-   Redeploy after changing environment variables.

## Suggested project structure

``` text
src/
  App.jsx
  pages/
    Landing.jsx
    Login.jsx
    Dashboard.jsx
    CreateLink.jsx
    AllUsers.jsx
    Subscription.jsx
    VerifyPage.jsx
  components/
    Shell.jsx
    StyleEditor.jsx
    PlanCards.jsx
    ui/
  data.js
  link-style.js
  subscription.js
  config.js
  admins.js
supabase/
  migrations/
  functions/
tests/

public/
vercel.json
.env.example
README.md
```

## Scripts

``` bash
npm run dev      # local development server
npm test         # test suite
npm run build    # production build
npm run preview  # preview the production build
```

## Routing

Hash-based routes:

-   `#/` --- public landing page
-   `#/login` --- owner sign-in
-   `#/dashboard` --- owner dashboard
-   `#/create` --- create a simulation link
-   `#/users` --- simulation results
-   `#/subscription` --- plan information
-   `#/verify/<token>` --- visitor-facing training simulation

## Testing

The test suite should cover:

-   Link expiration and maximum-use enforcement
-   Atomic usage counting
-   Owner isolation and Row Level Security
-   Rejection of unexpected submission fields
-   Duplicate demo-submission handling
-   Sanitization of custom page styles
-   Export correctness
-   Subscription expiry and plan restrictions
-   Missing production configuration

## Contributing

Contributions should preserve the project's privacy and security
requirements. Do not add credential collection, covert tracking,
deceptive OAuth flows, or mechanisms for accessing visitor accounts.

## License

MIT --- see `LICENSE`.

Copyright (c) 2026 PROJECT_NAME

## Bot verification (ZigZag)

The ZigZag bot can verify server members against alt accounts:

1. Staff run `.send` in the verify channel; the bot posts a fixed embed
   with a **Verify Now** button.
2. Pressing the button creates a one-time personal session (30 minutes,
   bound to that member's Discord ID + guild) and replies ephemerally with
   `https://api.desv.online/#/bot-verify/<token>`. Only the token's SHA-256
   hash is stored.
3. The page requires Discord sign-in matching the session owner, then a
   fixed consent screen. Only after **Agree** does
   `complete_bot_verification` store a salted SHA-256 hash of the IP
   (salt generated inside the database) in `bot_verified_members`.
   The raw IP and the email never reach the bot.
4. If the same hashed IP already verified a different account in that
   guild, the session is marked `duplicate` for manual review — no role,
   no auto-ban. Otherwise the bot polls `bot_verify_sessions`
   (service-role key from Railway only) and grants the verified role once.

Database: run `supabase/migrations/20261229140000_bot_verify.sql` in the
Supabase SQL Editor (idempotent, RLS locked, no client policies).
Bot host variables (Railway, values never in this repo):
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, optional
`ZIGZAG_VERIFY_ROLE_ID`, `ZIGZAG_VERIFY_CHANNEL_ID`,
`ZIGZAG_VERIFY_LOG_CHANNEL_ID`. Channel hiding is owner-triggered only:
`.verify setup` shows a dry-run first and applies only after explicit
confirmation; it never runs automatically on startup.

Owner linkage: every bot session stores `owner_discord_id` (the bot's
`BOT_OWNER_ID`, overridable with `ZIGZAG_VERIFY_OWNER_DISCORD_ID` on
Railway — an ID, not a secret). All Users shows a "Bot verifications"
section only when the signed-in Discord account matches that owner ID,
or when the signed-in Discord username is `mrd.dev`
(`get_my_bot_verifications`, authenticated only, no IP/hash/email ever
returned). The dashboard/All Users routes remain behind owner login;
removing the login UI would not make this data public, it would only
lock the owner out — keep Sign in on the landing page.
