-- Protection now runs the Zeox-Api engine for all four languages.
-- The v2 language check omitted 'fivem', so a FiveM protection row
-- could never be inserted. Allow it (statuses unchanged:
-- queued is momentary, then processing -> protected | failed).
alter table public.protected_files
  drop constraint if exists protected_files_language_check;

alter table public.protected_files
  add constraint protected_files_language_check
    check (language is null or language in ('luau', 'lua', 'luajit', 'fivem'));
