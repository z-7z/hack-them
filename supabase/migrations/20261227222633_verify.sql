-- Verify MVP schema: verification links + verified users.
-- Idempotent: safe to run more than once (Supabase SQL Editor or CLI).
-- Matches exactly what src/data.js calls:
--   tables verify_links / verify_users (owner-scoped by RLS)
--   rpc get_verify_link(p_token)
--   rpc submit_verification(p_token, p_name, p_discord_id, p_email, p_consent, p_ip)
-- No bot APIs. Visitors never write tables directly; the security-definer
-- RPC validates the link and stores the row under the link owner's id.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables
create table if not exists public.verify_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  server_name text not null,
  token text not null unique,
  request_email boolean not null default true,
  expires_at timestamptz,
  max_uses integer,
  uses integer not null default 0,
  disabled boolean not null default false,
  -- Custom Link Site Style (colors, logo/background URLs, texts,
  -- sandboxed custom HTML/CSS). Validated in src/link-style.js.
  style jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.verify_users (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.verify_links (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  discord_id text,
  email text,
  email_hash text,
  email_shared boolean not null default false,
  consent text not null default 'not_requested',
  consent_at timestamptz,
  ip text,
  verified_at timestamptz not null default now()
);

-- Columns added if an earlier partial schema already exists.
alter table public.verify_links add column if not exists owner_id uuid references auth.users (id) on delete cascade;
alter table public.verify_links add column if not exists server_name text;
alter table public.verify_links add column if not exists token text;
alter table public.verify_links add column if not exists request_email boolean not null default true;
alter table public.verify_links add column if not exists expires_at timestamptz;
alter table public.verify_links add column if not exists max_uses integer;
alter table public.verify_links add column if not exists uses integer not null default 0;
alter table public.verify_links add column if not exists disabled boolean not null default false;
alter table public.verify_links add column if not exists created_at timestamptz not null default now();
alter table public.verify_links add column if not exists style jsonb not null default '{}'::jsonb;
-- Request email access defaults ON for new links (the owner can turn
-- it off per link). The email is still only stored/shared after the
-- visitor presses Agree on the consent screen (see submit_verification).
alter table public.verify_links alter column request_email set default true;

alter table public.verify_users add column if not exists link_id uuid references public.verify_links (id) on delete cascade;
alter table public.verify_users add column if not exists owner_id uuid references auth.users (id) on delete cascade;
alter table public.verify_users add column if not exists name text;
alter table public.verify_users add column if not exists discord_id text;
alter table public.verify_users add column if not exists email text;
alter table public.verify_users add column if not exists email_hash text;
alter table public.verify_users add column if not exists email_shared boolean not null default false;
alter table public.verify_users add column if not exists consent text not null default 'not_requested';
alter table public.verify_users add column if not exists consent_at timestamptz;
alter table public.verify_users add column if not exists ip text;
alter table public.verify_users add column if not exists verified_at timestamptz not null default now();

-- One verification per email / Discord account per link.
create unique index if not exists verify_links_token_key
  on public.verify_links (token);
create unique index if not exists verify_users_link_email_hash_key
  on public.verify_users (link_id, email_hash) where email_hash is not null;
create unique index if not exists verify_users_link_discord_key
  on public.verify_users (link_id, discord_id) where discord_id is not null;
create index if not exists verify_links_owner_idx
  on public.verify_links (owner_id, created_at desc);
create index if not exists verify_users_owner_idx
  on public.verify_users (owner_id, verified_at desc);

-- ------------------------------------------------------------------- RLS
alter table public.verify_links enable row level security;
alter table public.verify_users enable row level security;

-- Owners manage only their own links.
drop policy if exists verify_links_owner_select on public.verify_links;
create policy verify_links_owner_select on public.verify_links
  for select to authenticated using (owner_id = auth.uid());

drop policy if exists verify_links_owner_insert on public.verify_links;
create policy verify_links_owner_insert on public.verify_links
  for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists verify_links_owner_update on public.verify_links;
create policy verify_links_owner_update on public.verify_links
  for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists verify_links_owner_delete on public.verify_links;
create policy verify_links_owner_delete on public.verify_links
  for delete to authenticated using (owner_id = auth.uid());

-- Owners read (and may delete) only their own verified users.
-- Inserts happen exclusively through submit_verification (security definer),
-- so there is deliberately no direct insert policy for visitors.
drop policy if exists verify_users_owner_select on public.verify_users;
create policy verify_users_owner_select on public.verify_users
  for select to authenticated using (owner_id = auth.uid());

drop policy if exists verify_users_owner_delete on public.verify_users;
create policy verify_users_owner_delete on public.verify_users
  for delete to authenticated using (owner_id = auth.uid());

revoke all on public.verify_links from anon;
revoke all on public.verify_users from anon;
grant select, insert, update, delete on public.verify_links to authenticated;
grant select, delete on public.verify_users to authenticated;

-- ------------------------------------------------------------------ RPCs
-- Public link lookup for the verify page (no owner data exposed).
-- Drop first: the return type gained `style`, and create-or-replace
-- cannot change a function's return type. Idempotent.
drop function if exists public.get_verify_link(text);
create function public.get_verify_link(p_token text)
returns table (
  id uuid,
  server_name text,
  token text,
  request_email boolean,
  expires_at timestamptz,
  max_uses integer,
  uses integer,
  disabled boolean,
  style jsonb,
  created_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $$
  select l.id, l.server_name, l.token, l.request_email, l.expires_at,
         l.max_uses, l.uses, l.disabled, coalesce(l.style, '{}'::jsonb), l.created_at
  from public.verify_links l
  where l.token = p_token;
$$;

-- Visitor registration. Validates the link under a row lock, rejects
-- duplicates, stores email only on Agree, increments uses atomically.
create or replace function public.submit_verification(
  p_token text,
  p_name text,
  p_discord_id text,
  p_email text,
  p_consent text,
  p_ip text
)
returns table (
  id uuid,
  link_id uuid,
  owner_id uuid,
  name text,
  discord_id text,
  email text,
  email_hash text,
  email_shared boolean,
  consent text,
  consent_at timestamptz,
  ip text,
  verified_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.verify_links%rowtype;
  v_name text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_discord text := nullif(btrim(coalesce(p_discord_id, '')), '');
  v_consent text := coalesce(nullif(btrim(coalesce(p_consent, '')), ''), 'not_requested');
  v_agreed boolean := (v_consent = 'agreed');
  v_hash text;
  v_headers jsonb := case
    when coalesce(current_setting('request.headers', true), '') = '' then null
    else current_setting('request.headers', true)::jsonb
  end;
  -- Prefer the platform-supplied client IP from request headers over
  -- the client-sent p_ip: browser-console tampering cannot forge the
  -- stored IP when headers are present (falls back to p_ip otherwise).
  v_ip text := coalesce(
    nullif(v_headers ->> 'cf-connecting-ip', ''),
    nullif(split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1), ''),
    nullif(btrim(coalesce(p_ip, '')), ''),
    'Unknown');
begin
  select * into v_link
  from public.verify_links
  where token = p_token
  for update;

  if not found then
    raise exception 'This verification link does not exist.';
  end if;
  if v_link.disabled then
    raise exception 'This verification link has been disabled by the server owner.';
  end if;
  if v_link.expires_at is not null and v_link.expires_at <= now() then
    raise exception 'This verification link has expired.';
  end if;
  if v_link.max_uses is not null and v_link.max_uses > 0 and v_link.uses >= v_link.max_uses then
    raise exception 'This verification link has reached its maximum number of uses.';
  end if;
  if v_name = '' then
    raise exception 'Please enter your name.';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address.';
  end if;
  if v_consent not in ('agreed', 'declined', 'not_requested') then
    v_consent := 'not_requested';
    v_agreed := false;
  end if;
  -- If the link does not request email access, never store the email.
  if not v_link.request_email then
    v_consent := 'not_requested';
    v_agreed := false;
  end if;

  v_hash := encode(sha256(convert_to(v_email, 'UTF8')), 'hex');

  if exists (
    select 1 from public.verify_users u
    where u.link_id = v_link.id
      and (u.email_hash = v_hash
           or (v_discord is not null and u.discord_id = v_discord))
  ) then
    raise exception 'You have already verified with this link.';
  end if;

  begin
    insert into public.verify_users (
      link_id, owner_id, name, discord_id, email, email_hash,
      email_shared, consent, consent_at, ip
    ) values (
      v_link.id, v_link.owner_id, v_name, v_discord,
      case when v_agreed then v_email else null end,
      v_hash, v_agreed, v_consent,
      case when v_consent in ('agreed', 'declined') then now() else null end,
      v_ip
    )
    returning verify_users.id, verify_users.link_id, verify_users.owner_id,
              verify_users.name, verify_users.discord_id, verify_users.email,
              verify_users.email_hash, verify_users.email_shared,
              verify_users.consent, verify_users.consent_at, verify_users.ip,
              verify_users.verified_at
    into id, link_id, owner_id, name, discord_id, email, email_hash,
         email_shared, consent, consent_at, ip, verified_at;
  exception when unique_violation then
    raise exception 'You have already verified with this link.';
  end;

  update public.verify_links set uses = uses + 1 where verify_links.id = v_link.id;

  return next;
end;
$$;

revoke all on function public.get_verify_link(text) from public;
revoke all on function public.submit_verification(text, text, text, text, text, text) from public;
grant execute on function public.get_verify_link(text) to anon, authenticated;
grant execute on function public.submit_verification(text, text, text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------- subscriptions
-- Free vs Premium. Premium unlocks Custom Link Site Style. There is no
-- price/payment flow yet: admins activate Premium manually (grant SQL
-- examples in README). Users can only READ their own row — there is
-- deliberately no insert/update/delete policy, so nobody can upgrade
-- themselves from the client. Site admins are always Premium (checked
-- in src/subscription.js and in the style trigger below).
--
-- Beta safety: until this section is applied in production, the client
-- fails OPEN as Premium beta (missing table/RPC only). Once applied,
-- the real plan is enforced in the UI and by the trigger below.

create table if not exists public.verify_subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'premium')),
  status text not null default 'active',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.verify_subscriptions add column if not exists plan text not null default 'free';
alter table public.verify_subscriptions add column if not exists status text not null default 'active';
alter table public.verify_subscriptions add column if not exists expires_at timestamptz;
alter table public.verify_subscriptions add column if not exists created_at timestamptz not null default now();
alter table public.verify_subscriptions add column if not exists updated_at timestamptz not null default now();

alter table public.verify_subscriptions enable row level security;

drop policy if exists verify_subscriptions_owner_select on public.verify_subscriptions;
create policy verify_subscriptions_owner_select on public.verify_subscriptions
  for select to authenticated using (user_id = auth.uid());

revoke all on public.verify_subscriptions from anon;
revoke insert, update, delete on public.verify_subscriptions from authenticated;
grant select on public.verify_subscriptions to authenticated;

-- Current user's plan. Expired/inactive Premium resolves to Free here
-- too, so the client never has to trust a stale premium row.
create or replace function public.get_my_subscription()
returns table (
  plan text,
  status text,
  expires_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $$
  select
    case
      when s.plan = 'premium'
       and coalesce(s.status, 'active') = 'active'
       and (s.expires_at is null or s.expires_at > now())
      then 'premium'
      else 'free'
    end,
    case
      when s.plan = 'premium'
       and coalesce(s.status, 'active') = 'active'
       and s.expires_at is not null
       and s.expires_at <= now()
      then 'expired'
      else coalesce(s.status, 'free')
    end,
    s.expires_at
  from public.verify_subscriptions s
  where s.user_id = auth.uid();
$$;

revoke all on function public.get_my_subscription() from public;
revoke all on function public.get_my_subscription() from anon;
grant execute on function public.get_my_subscription() to authenticated;

-- Server-side Premium gate for Custom Link Style: a non-default style
-- (anything other than '{}', which is how the client stores the Free
-- default style) requires an active Premium subscription or site-admin
-- identity. Resetting a link back to the default style always works,
-- and non-style updates (disable/delete/uses) are unaffected.
create or replace function public.verify_style_requires_premium()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_admin boolean;
  v_is_premium boolean;
begin
  if new.style is null or new.style = '{}'::jsonb then
    return new;
  end if;

  select exists (
    select 1
    from public.verify_subscriptions s
    where s.user_id = new.owner_id
      and s.plan = 'premium'
      and coalesce(s.status, 'active') = 'active'
      and (s.expires_at is null or s.expires_at > now())
  ) into v_is_premium;
  if v_is_premium then
    return new;
  end if;

  select exists (
    select 1
    from auth.users u
    where u.id = new.owner_id
      and (
        lower(split_part(coalesce(u.email, ''), '@', 1))
          in ('hash.lua', 'mrd.dev', 'uyk2')
        or lower(coalesce(u.raw_user_meta_data ->> 'user_name', ''))
          in ('hash.lua', 'mrd.dev', 'uyk2')
        or lower(coalesce(u.raw_user_meta_data ->> 'preferred_username', ''))
          in ('hash.lua', 'mrd.dev', 'uyk2')
        or lower(coalesce(u.raw_user_meta_data ->> 'full_name', ''))
          in ('hash.lua', 'mrd.dev', 'uyk2')
        or lower(coalesce(u.raw_user_meta_data ->> 'name', ''))
          in ('hash.lua', 'mrd.dev', 'uyk2')
      )
  ) into v_is_admin;
  if v_is_admin then
    return new;
  end if;

  raise exception 'Custom Link Style is a Premium feature. Open Subscription to activate Premium, or use the default style.';
end;
$$;

drop trigger if exists verify_links_style_premium on public.verify_links;
create trigger verify_links_style_premium
  before insert or update of style on public.verify_links
  for each row execute function public.verify_style_requires_premium();

-- ------------------------------------------------------------- custom auth
-- Per-owner Discord bot (Application ID + OAuth Secret) for Custom Auth.
-- Premium-only writes (active Premium subscription or site-admin
-- identity, same admin list as the style trigger). Owners can always
-- read/delete their own row. Visitors never read this table directly:
-- the discord-exchange edge function (service role) uses it to exchange
-- OAuth codes server-side, then stores a one-time code in
-- discord_auth_codes for the verify page to claim exactly once.

create table if not exists public.owner_bots (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  application_id text not null,
  client_secret text not null,
  bot_token text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.owner_bots add column if not exists application_id text;
alter table public.owner_bots add column if not exists client_secret text;
alter table public.owner_bots add column if not exists bot_token text;
alter table public.owner_bots add column if not exists created_at timestamptz not null default now();
alter table public.owner_bots add column if not exists updated_at timestamptz not null default now();

-- Premium-or-admin gate used by the write policies below (answers only
-- about Premium/admin status; never returns secrets).
create or replace function public.is_premium_or_admin(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.verify_subscriptions s
    where s.user_id = p_user
      and s.plan = 'premium'
      and coalesce(s.status, 'active') = 'active'
      and (s.expires_at is null or s.expires_at > now())
  ) or exists (
    select 1
    from auth.users u
    where u.id = p_user
      and (
        lower(split_part(coalesce(u.email, ''), '@', 1))
          in ('hash.lua', 'mrd.dev', 'uyk2')
        or lower(coalesce(u.raw_user_meta_data ->> 'user_name', ''))
          in ('hash.lua', 'mrd.dev', 'uyk2')
        or lower(coalesce(u.raw_user_meta_data ->> 'preferred_username', ''))
          in ('hash.lua', 'mrd.dev', 'uyk2')
        or lower(coalesce(u.raw_user_meta_data ->> 'full_name', ''))
          in ('hash.lua', 'mrd.dev', 'uyk2')
        or lower(coalesce(u.raw_user_meta_data ->> 'name', ''))
          in ('hash.lua', 'mrd.dev', 'uyk2')
      )
  );
$$;

revoke all on function public.is_premium_or_admin(uuid) from public;
revoke all on function public.is_premium_or_admin(uuid) from anon;
grant execute on function public.is_premium_or_admin(uuid) to authenticated;

alter table public.owner_bots enable row level security;

drop policy if exists owner_bots_owner_select on public.owner_bots;
create policy owner_bots_owner_select on public.owner_bots
  for select to authenticated using (owner_id = auth.uid());

drop policy if exists owner_bots_owner_insert on public.owner_bots;
create policy owner_bots_owner_insert on public.owner_bots
  for insert to authenticated
  with check (owner_id = auth.uid() and public.is_premium_or_admin(auth.uid()));

drop policy if exists owner_bots_owner_update on public.owner_bots;
create policy owner_bots_owner_update on public.owner_bots
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and public.is_premium_or_admin(auth.uid()));

drop policy if exists owner_bots_owner_delete on public.owner_bots;
create policy owner_bots_owner_delete on public.owner_bots
  for delete to authenticated using (owner_id = auth.uid());

revoke all on public.owner_bots from anon;
grant select, insert, update, delete on public.owner_bots to authenticated;

-- One-time codes created by the discord-exchange edge function after a
-- successful Discord OAuth exchange with the owner's bot. The verify
-- page claims a code exactly once (edge function marks it used) to
-- complete registration. No client
-- policies: only the service role (edge function) can touch this table.
create table if not exists public.discord_auth_codes (
  code_hash text primary key,
  link_token text not null,
  owner_id uuid references auth.users (id) on delete cascade,
  discord_id text not null,
  username text,
  email text,
  avatar_url text,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.discord_auth_codes enable row level security;
revoke all on public.discord_auth_codes from anon;
revoke all on public.discord_auth_codes from authenticated;

-- Public link lookup now also reports whether the owner configured a
-- custom bot (and its public Application ID for the authorize URL).
drop function if exists public.get_verify_link(text);
create function public.get_verify_link(p_token text)
returns table (
  id uuid,
  server_name text,
  token text,
  request_email boolean,
  expires_at timestamptz,
  max_uses integer,
  uses integer,
  disabled boolean,
  style jsonb,
  has_custom_auth boolean,
  custom_app_id text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $$
  select l.id, l.server_name, l.token, l.request_email, l.expires_at,
         l.max_uses, l.uses, l.disabled, coalesce(l.style, '{}'::jsonb),
         (b.owner_id is not null), b.application_id, l.created_at
  from public.verify_links l
  left join public.owner_bots b on b.owner_id = l.owner_id
  where l.token = p_token;
$$;

revoke all on function public.get_verify_link(text) from public;
grant execute on function public.get_verify_link(text) to anon, authenticated;

-- ---------------------------------------------------------- link visits
-- Entry-IP capture: when a verification link is opened, the edge
-- middleware records the visitor IP server-side via
-- record_link_visit (server-to-server call with the anon key; the
-- SPA also calls it best-effort on hash-route entry). Rows are
-- owner-visible only through get_my_link_visits. Locked down like
-- the bot tables: RLS on, no client policies, deduped per
-- (link, ip) with a visit counter.

create table if not exists public.verify_link_visits (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.verify_links (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  ip text not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  visits integer not null default 1,
  unique (link_id, ip)
);
create index if not exists verify_link_visits_owner_idx
  on public.verify_link_visits (owner_id, last_seen_at desc);
alter table public.verify_link_visits enable row level security;
-- No policies on purpose: anon-calling record RPC and owner RPC only.

create or replace function public.record_link_visit(p_token text, p_ip text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.verify_links%rowtype;
  v_ip text := nullif(btrim(coalesce(p_ip, '')), '');
begin
  if v_ip is null then
    return false;
  end if;
  select * into v_link
  from public.verify_links
  where token = p_token;
  if not found or v_link.disabled
     or (v_link.expires_at is not null and v_link.expires_at <= now()) then
    return false;
  end if;
  insert into public.verify_link_visits (link_id, owner_id, ip)
  values (v_link.id, v_link.owner_id, v_ip)
  on conflict (link_id, ip) do update
    set last_seen_at = now(), visits = verify_link_visits.visits + 1;
  return true;
end;
$$;
revoke all on function public.record_link_visit(text, text) from public;
grant execute on function public.record_link_visit(text, text) to anon, authenticated;

create or replace function public.get_my_link_visits()
returns table (
  id uuid,
  link_id uuid,
  server_name text,
  ip text,
  first_seen_at timestamptz,
  last_seen_at timestamptz,
  visits integer
)
language sql
security definer
set search_path = public
stable
as $$
  select v.id, v.link_id, l.server_name, v.ip,
         v.first_seen_at, v.last_seen_at, v.visits
  from public.verify_link_visits v
  join public.verify_links l on l.id = v.link_id
  where v.owner_id = auth.uid()
  order by v.last_seen_at desc
  limit 500;
$$;
revoke all on function public.get_my_link_visits() from public;
grant execute on function public.get_my_link_visits() to authenticated;
revoke execute on function public.get_my_link_visits() from anon;
