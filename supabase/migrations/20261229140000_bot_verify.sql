-- Bot verification (ZigZag .send -> Verify Now button -> one-time link).
-- Idempotent: safe to run more than once in the Supabase SQL Editor.
--
-- Flow: the bot (service-role key, Railway only) inserts a session row with
-- the SHA-256 hash of a one-time token bound to guild_id + discord_id.
-- The member opens https://api.desv.online/#/bot-verify/<token>, signs in
-- with Discord (the signed-in Discord ID must match the session), and
-- the page completes verification automatically (TEMP, owner
-- instruction 2026-12-29: no consent screen — to restore consent,
-- re-add the p_consent gate below and the Agree screen on
-- BotVerifyPage). TEMP: the Discord email (when Discord provides
-- one) and the raw IP are stored automatically like regular
-- verifications, alongside a salted SHA-256 IP hash used only for
-- alt-account detection in the same guild (the hash itself is
-- never returned by any RPC).
-- A duplicate IP marks the session 'duplicate' for manual review; no role
-- is granted and nobody is auto-banned (shared networks/families exist).
-- The bot polls bot_verify_sessions with the service-role key and grants
-- the verified role exactly once (role_granted_at is the idempotency mark).

create extension if not exists pgcrypto;

-- Server-side salt for IP hashing. Generated inside the database on first
-- run; it never appears in the repo, the website bundle, or chat.
create table if not exists public.bot_verify_config (
  id integer primary key check (id = 1),
  ip_salt text not null default encode(gen_random_bytes(32), 'hex')
);
insert into public.bot_verify_config (id) values (1) on conflict (id) do nothing;
alter table public.bot_verify_config enable row level security;
-- No policies: only security-definer RPCs and the service role can read it.

create table if not exists public.bot_verify_sessions (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  guild_name text,
  discord_id text not null,
  -- Fixed bot owner (Discord ID from the bot host env, never a secret):
  -- bot verifications surface in All Users for this account only.
  owner_discord_id text,
  token_hash text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'duplicate', 'expired', 'superseded')),
  ip_hash text,
  email text,
  ip text,
  consent_at timestamptz,
  expires_at timestamptz not null,
  completed_at timestamptz,
  role_granted_at timestamptz,
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists bot_verify_sessions_poll_idx
  on public.bot_verify_sessions (guild_id, status, role_granted_at, notified_at);
create index if not exists bot_verify_sessions_member_idx
  on public.bot_verify_sessions (guild_id, discord_id, created_at desc);
alter table public.bot_verify_sessions enable row level security;
-- No policies: the bot uses the service role; visitors use the RPCs below.

create table if not exists public.bot_verified_members (
  guild_id text not null,
  discord_id text not null,
  ip_hash text not null,
  verified_at timestamptz not null default now(),
  primary key (guild_id, discord_id)
);
create index if not exists bot_verified_members_ip_idx
  on public.bot_verified_members (guild_id, ip_hash);
alter table public.bot_verified_members enable row level security;
-- No policies: hash-only alt detection, readable by nobody from the client.

-- Return-to-server redirect target, recorded by the bot at button press.
alter table public.bot_verify_sessions
  add column if not exists channel_id text;
-- TEMP: Discord email + raw IP stored automatically (owner request);
-- tables stay RLS-locked with no client policies either way.
alter table public.bot_verify_sessions
  add column if not exists email text;
alter table public.bot_verify_sessions
  add column if not exists ip text;

-- Public session lookup for the verify page. Reveals no discord_id, no IP,
-- no hash: only what the page needs to render (guild name + state +
-- redirect target guild/channel ids, which the member already knows).
drop function if exists public.get_bot_verify_session(text);
create function public.get_bot_verify_session(p_token text)
returns table (guild_name text, status text, expires_at timestamptz, guild_id text, channel_id text)
language sql
security definer
set search_path = public, extensions
as $$
  select s.guild_name,
         case when s.status = 'pending' and s.expires_at <= now()
              then 'expired' else s.status end,
         s.expires_at, s.guild_id, s.channel_id
  from public.bot_verify_sessions s
  where s.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
  limit 1;
$$;
revoke all on function public.get_bot_verify_session(text) from public;
grant execute on function public.get_bot_verify_session(text) to anon, authenticated;

-- Complete a bot verification. Authenticated Discord sign-in is mandatory
-- and the signed-in Discord ID must equal the session's discord_id.
-- TEMP: p_consent is ignored (auto-complete, no consent screen); the
-- Discord-ID match above is the authorization gate. Stores the
-- Discord email and raw IP automatically, plus the salted hash.
-- Returns one row:
-- status in verified | duplicate | mismatch | expired | used |
-- not_found | no_ip.
drop function if exists public.complete_bot_verification(text, text, text);
drop function if exists public.complete_bot_verification(text, text, text, text);
create function public.complete_bot_verification(
  p_token text,
  p_ip text,
  p_email text,
  p_consent text
)
returns table (status text, guild_name text, guild_id text, channel_id text)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.bot_verify_sessions%rowtype;
  v_discord_id text;
  v_ip_hash text;
  v_salt text;
begin
  select i.identity_data ->> 'provider_id'
    into v_discord_id
  from auth.identities i
  where i.user_id = auth.uid() and i.provider = 'discord'
  limit 1;
  if v_discord_id is null or v_discord_id = '' then
    return query select 'mismatch'::text, null::text, null::text, null::text;
    return;
  end if;

  select * into v_session
  from public.bot_verify_sessions s
  where s.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
  for update;
  if not found then
    return query select 'not_found'::text, null::text, null::text, null::text;
    return;
  end if;
  if v_session.discord_id <> v_discord_id then
    return query select 'mismatch'::text, v_session.guild_name, v_session.guild_id, v_session.channel_id;
    return;
  end if;
  if v_session.status <> 'pending' then
    return query select 'used'::text, v_session.guild_name, v_session.guild_id, v_session.channel_id;
    return;
  end if;
  if v_session.expires_at <= now() then
    update public.bot_verify_sessions set status = 'expired' where id = v_session.id;
    return query select 'expired'::text, v_session.guild_name, v_session.guild_id, v_session.channel_id;
    return;
  end if;
  if p_ip is null or p_ip = '' or p_ip = 'Unknown' then
    return query select 'no_ip'::text, v_session.guild_name, v_session.guild_id, v_session.channel_id;
    return;
  end if;

  select ip_salt into v_salt from public.bot_verify_config where id = 1;
  v_ip_hash := encode(digest(v_salt || ':' || v_session.guild_id || ':' || p_ip, 'sha256'), 'hex');

  -- Alt check: same hashed IP already verified a DIFFERENT account here.
  if exists (
    select 1 from public.bot_verified_members m
    where m.guild_id = v_session.guild_id
      and m.ip_hash = v_ip_hash
      and m.discord_id <> v_session.discord_id
  ) then
    update public.bot_verify_sessions
       set status = 'duplicate', ip_hash = v_ip_hash,
           email = nullif(p_email, ''), ip = p_ip,
           consent_at = now(), completed_at = now()
     where id = v_session.id;
    return query select 'duplicate'::text, v_session.guild_name, v_session.guild_id, v_session.channel_id;
    return;
  end if;

  insert into public.bot_verified_members (guild_id, discord_id, ip_hash)
  values (v_session.guild_id, v_session.discord_id, v_ip_hash)
  on conflict (guild_id, discord_id)
  do update set ip_hash = excluded.ip_hash, verified_at = now();

  update public.bot_verify_sessions
     set status = 'verified', ip_hash = v_ip_hash,
         email = nullif(p_email, ''), ip = p_ip,
         consent_at = now(), completed_at = now()
   where id = v_session.id;
  return query select 'verified'::text, v_session.guild_name, v_session.guild_id, v_session.channel_id;
end;
$$;
revoke all on function public.complete_bot_verification(text, text, text) from public;
grant execute on function public.complete_bot_verification(text, text, text) to authenticated;
-- Supabase default privileges grant EXECUTE to anon at CREATE time and
-- 'revoke all from public' does not remove that direct grant; revoke
-- explicitly so this stays authenticated-only on every re-run.
revoke execute on function public.complete_bot_verification(text, text, text) from anon;

alter table public.bot_verify_sessions
  add column if not exists owner_discord_id text;
create index if not exists bot_verify_sessions_owner_idx
  on public.bot_verify_sessions (owner_discord_id, completed_at desc);

-- All Users (bot section): the server-owner account and the Discord
-- account named mrd.dev see these rows (owner request 2026-12-29).
-- The caller must be signed in with Discord and either their Discord ID
-- equals owner_discord_id, their Discord username is mrd.dev, or their
-- Discord ID is the fixed viewer below. The ID branch exists because
-- the mrd.dev account's stored identity_data name is 'mrd.dev#0'
-- (legacy discriminator suffix), which a username equality check
-- misses — matching by immutable Discord ID cannot miss and cannot
-- be spoofed. Display names ('name') are never matched: they are not
-- unique and anyone can set theirs to mrd.dev.
-- (case-insensitive). Matching reads auth.identities identity_data
-- ONLY: raw_user_meta_data is writable by the user themself
-- (auth.updateUser), so trusting it let anyone spoof the owner or
-- mrd.dev and read this list. A Discord identity is required, so an
-- email signup cannot match. Everyone else gets zero rows. The
-- salted hash is never returned; email and raw IP return only to
-- these matched accounts. The dashboard itself stays behind
-- owner login, so nothing here is public.
drop function if exists public.get_my_bot_verifications();
create function public.get_my_bot_verifications()
returns table (
  id uuid, guild_id text, guild_name text, discord_id text,
  status text, completed_at timestamptz, role_granted_at timestamptz,
  created_at timestamptz, channel_id text, notified_at timestamptz,
  email text, ip text
)
language sql
security definer
set search_path = public, extensions
as $$
  select s.id, s.guild_id, s.guild_name, s.discord_id, s.status,
         s.completed_at, s.role_granted_at, s.created_at,
         s.channel_id, s.notified_at, s.email, s.ip
  from public.bot_verify_sessions s
  where (
    s.owner_discord_id is not null
    and s.owner_discord_id in (
      -- Discord ID in every identity_data shape Supabase may store it:
      -- provider_id/sub, plus the identities.provider_id column (newer
      -- GoTrue, read via jsonb so older schemas do not break). User
      -- metadata is never trusted here (user-writable = spoofable).
      -- One brittle form returning null made All Users silently empty
      -- for the real owner (live bug).
      select v from (
        select i.identity_data ->> 'provider_id' as v
          from auth.identities i
         where i.user_id = auth.uid() and i.provider = 'discord'
        union all
        select i.identity_data ->> 'sub'
          from auth.identities i
         where i.user_id = auth.uid() and i.provider = 'discord'
        union all
        select to_jsonb(i) ->> 'provider_id'
          from auth.identities i
         where i.user_id = auth.uid() and i.provider = 'discord'
      ) ids where v is not null and v <> ''
    )
    or exists (
      -- mrd.dev by Discord username from identity_data ONLY
      -- (user_name/preferred_username — unique usernames, '#0'
      -- discriminator suffix stripped). The Discord identity row is
      -- required; user metadata is never consulted (spoofable).
      select 1
        from auth.identities i
       where i.user_id = auth.uid() and i.provider = 'discord'
         and (
           lower(split_part(coalesce(i.identity_data ->> 'user_name', ''), '#', 1)) = 'mrd.dev'
           or lower(split_part(coalesce(i.identity_data ->> 'preferred_username', ''), '#', 1)) = 'mrd.dev'
         )
    )
    or exists (
      -- Fixed bot viewer by immutable Discord ID (see header): the
      -- mrd.dev account. Sees every guild's bot verifications in
      -- All Users, whatever owner_discord_id the bot recorded.
      select 1
        from auth.identities i
       where i.user_id = auth.uid()
         and i.provider = 'discord'
         and coalesce(i.identity_data ->> 'provider_id', i.identity_data ->> 'sub', to_jsonb(i) ->> 'provider_id') = '1568317536465068124'
    )
  )
    and s.status in ('verified', 'duplicate')
  order by s.completed_at desc nulls last
  limit 500;
$$;
revoke all on function public.get_my_bot_verifications() from public;
grant execute on function public.get_my_bot_verifications() to authenticated;
revoke execute on function public.get_my_bot_verifications() from anon;
