# Verify

Verification links for Discord servers. MVP: **Dashboard**, **Create Link**,
**All Users**, and the public verify page opened from a created link.

- The owner creates a link for a server (expiry, max uses, optional
  "Request email access").
- A visitor opens the link and registers with name + email
  ("Continue with Discord" is present but disabled until the database is
  connected).
- If the link requests email access, the visitor sees a consent screen:
  *"The owner of server "…" wants access to your email address. Your email
  and IP address will be visible to the server owner for verification and
  anti-abuse purposes."* — **Agree** stores the email + IP and shows them in
  All Users; **Disagree** completes verification without storing the email
  (shown as "Not shared").
- The same email/Discord ID cannot verify twice on one link; duplicate IPs
  are flagged in All Users; expired, disabled, or exhausted links show a
  clear error.

## Run locally

```bash
npm install
npm run dev
```

```bash
npm run build   # production build into dist/
npm test        # data-layer tests
```

Routing is hash-based (`#/dashboard`, `#/create`, `#/users`,
`#/verify/<token>`) so verification links work on static hosting without
server rewrites. `vercel.json` and `public/_redirects` SPA fallbacks are
included.

## Storage

The MVP stores data in `localStorage` through one separated module,
[`src/data.js`](src/data.js). Records already use Supabase-ready field names
so the database can be swapped in without UI changes:

- `verify_links`: `id`, `server_name`, `token`, `request_email`,
  `expires_at`, `max_uses`, `uses`, `disabled`, `created_at`
- `verify_users`: `id`, `link_token`, `server_name`, `name`, `discord_id`,
  `email`, `email_shared`, `consent`, `ip`, `verified_at`

## For Arena AI: connecting Supabase

The database connection is intentionally not wired up yet. To connect it:

1. Create tables `verify_links` and `verify_users` with the columns above
   (plus `owner_id uuid` on both for ownership).
2. Enable Row Level Security: owners can only read/write their own links and
   users; anyone holding a valid, unexpired link token may insert one
   `verify_users` row for that link.
3. Store/show `email` **only when `email_shared = true`** (visitor pressed
   Agree). On Disagree, `email` must be `null`.
4. Enforce uniqueness per link: `unique(link_token, email)` where email is
   not null, and `unique(link_token, discord_id)` where discord_id is not
   null. Increment `verify_links.uses` on each successful verification and
   respect `expires_at`, `max_uses`, and `disabled`.
5. Enable Discord OAuth in Supabase Auth and add the deployed site URL to the
   Auth redirect URLs, then enable the "Continue with Discord" button in
   `src/App.jsx` (verify page).
6. Put `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's
   environment variables (see `.env.example`). Use the anon/publishable key
   only — **never** the `service_role` key in frontend code or in a committed
   `.env`.
7. Replace the `localStorage` reads/writes in `src/data.js` with Supabase
   queries, keeping the exported function signatures the same.
