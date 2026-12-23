-- Zeox website DB + Storage v2 (applied to Supabase project
-- pazecqomkwyhtlsexlkr as migration "website_db_storage_v2" on 2026-12-23).
-- Every table has Row Level Security with owner-only policies
-- (auth.uid() = user_id / id). Both storage buckets are PRIVATE and
-- objects live under <user_id>/<file_id>/<filename>; downloads use
-- short-lived signed URLs only. API keys store SHA-256 hashes only.

-- profiles: add updated_at
alter table public.profiles
  add column if not exists updated_at timestamptz not null default now();

-- user_settings ------------------------------------------------------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  default_language text not null default 'luau'
    check (default_language in ('luau', 'lua')),
  default_strength text not null default 'maximum'
    check (default_strength in ('maximum', 'normal', 'minimum')),
  theme text check (theme is null or theme in ('dark', 'light')),
  notifications boolean not null default true,
  confirm_delete boolean not null default true,
  auto_download boolean not null default false,
  email_reports boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

drop policy if exists user_settings_own_all on public.user_settings;
create policy user_settings_own_all on public.user_settings
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.user_settings to authenticated;

-- support_tickets ----------------------------------------------------
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  message text not null,
  status text not null default 'open'
    check (status in ('open', 'answered', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.support_tickets enable row level security;

drop policy if exists support_tickets_own_all on public.support_tickets;
create policy support_tickets_own_all on public.support_tickets
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.support_tickets to authenticated;

-- protected_files: migrate v1 shape to v2 shape ---------------------
alter table public.protected_files
  add column if not exists original_name text,
  add column if not exists output_name text,
  add column if not exists options jsonb not null default '{}'::jsonb,
  add column if not exists input_size_bytes bigint,
  add column if not exists output_size_bytes bigint,
  add column if not exists input_path text,
  add column if not exists output_path text,
  add column if not exists error_message text,
  add column if not exists completed_at timestamptz;

update public.protected_files
  set original_name = file_name
  where original_name is null and file_name is not null;

update public.protected_files
  set input_size_bytes = size_bytes
  where input_size_bytes is null and size_bytes is not null;

update public.protected_files
  set status = case status
    when 'pending' then 'queued'
    when 'success' then 'protected'
    else status
  end;

update public.protected_files set strength = lower(strength) where strength is not null;
update public.protected_files set language = lower(language) where language is not null;

alter table public.protected_files
  alter column original_name set not null,
  alter column status set default 'queued';

alter table public.protected_files
  drop column if exists file_name,
  drop column if exists size_bytes;

alter table public.protected_files
  drop constraint if exists protected_files_language_check,
  drop constraint if exists protected_files_strength_check,
  drop constraint if exists protected_files_status_check;

alter table public.protected_files
  add constraint protected_files_language_check
    check (language is null or language in ('luau', 'lua', 'luajit')),
  add constraint protected_files_strength_check
    check (strength is null or strength in ('maximum', 'normal', 'minimum')),
  add constraint protected_files_status_check
    check (status in ('queued', 'processing', 'protected', 'failed'));

alter table public.protected_files enable row level security;

drop policy if exists protected_files_own_all on public.protected_files;
create policy protected_files_own_all on public.protected_files
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- api_keys: add prefix + revocation ---------------------------------
alter table public.api_keys
  add column if not exists key_prefix text,
  add column if not exists revoked_at timestamptz;

update public.api_keys
  set key_prefix = 'zx_••••••••'
  where key_prefix is null;

alter table public.api_keys enable row level security;

drop policy if exists api_keys_own_all on public.api_keys;
create policy api_keys_own_all on public.api_keys
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- updated_at maintenance --------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_user_settings_updated_at on public.user_settings;
create trigger set_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

drop trigger if exists set_support_tickets_updated_at on public.support_tickets;
create trigger set_support_tickets_updated_at
  before update on public.support_tickets
  for each row execute function public.set_updated_at();

-- signup: auto-create profile AND settings ---------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, avatar_url, plan)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'user_name', ''),
      nullif(new.raw_user_meta_data ->> 'preferred_username', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), '')
    ),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
      nullif(new.raw_user_meta_data ->> 'picture', '')
    ),
    'free'
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- backfills for existing users ---------------------------------------
insert into public.profiles (id, username, avatar_url, plan, created_at)
select
  u.id,
  coalesce(
    nullif(u.raw_user_meta_data ->> 'user_name', ''),
    nullif(u.raw_user_meta_data ->> 'preferred_username', ''),
    nullif(u.raw_user_meta_data ->> 'full_name', ''),
    nullif(u.raw_user_meta_data ->> 'name', ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), '')
  ),
  coalesce(
    nullif(u.raw_user_meta_data ->> 'avatar_url', ''),
    nullif(u.raw_user_meta_data ->> 'picture', '')
  ),
  'free',
  coalesce(u.created_at, now())
from auth.users u
on conflict (id) do nothing;

insert into public.user_settings (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- indexes -------------------------------------------------------------
create index if not exists protected_files_user_created_idx
  on public.protected_files (user_id, created_at desc);
create index if not exists protected_files_user_status_idx
  on public.protected_files (user_id, status);
create index if not exists api_keys_user_created_idx
  on public.api_keys (user_id, created_at desc);
create index if not exists support_tickets_user_created_idx
  on public.support_tickets (user_id, created_at desc);

-- storage buckets (PRIVATE) ------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('user-uploads', 'user-uploads', false),
  ('protected-outputs', 'protected-outputs', false)
on conflict (id) do nothing;

update storage.buckets
  set public = false
  where id in ('user-uploads', 'protected-outputs');

-- storage policies: only inside your own <user_id>/ folder -----------
drop policy if exists zeox_user_uploads_own_all on storage.objects;
create policy zeox_user_uploads_own_all on storage.objects
  for all to authenticated
  using (
    bucket_id = 'user-uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'user-uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists zeox_protected_outputs_own_all on storage.objects;
create policy zeox_protected_outputs_own_all on storage.objects
  for all to authenticated
  using (
    bucket_id = 'protected-outputs'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'protected-outputs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
