-- Phase M7 — RBAC roles + registration policy.
-- Local-first migration. Additive + idempotent + NON-BREAKING. Do not run remote.
--
-- Adds the role tier to `profiles` (owner|admin|user, default 'user'), seeds the
-- owner account, creates a singleton `app_settings` table for the GLOBAL
-- registration policy, and backfills `sites.owner_id` to the owner. Nothing here
-- changes existing behaviour until the app code reads `role`, gates the admin
-- realm, and flips owner-gating on (later slices).

-- ------------------------------------------------------------
-- profiles.role  (owner | admin | user, default least privilege)
-- ------------------------------------------------------------

alter table public.profiles
  add column if not exists role text not null default 'user';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_role_check') then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('owner', 'admin', 'user'));
  end if;
end $$;

-- Seed the owner. Idempotent; only touches the owner email's row when present.
-- The app also treats this email as owner authoritatively (defense-in-depth).
update public.profiles set role = 'owner' where lower(email) = 'ronen@chamama.org';

-- ------------------------------------------------------------
-- app_settings — singleton key/value store for GLOBAL app config.
-- Registration policy is admin-realm config; the public client never reads it,
-- so RLS is enabled with NO authenticated/anon policies ⇒ service-role only.
-- ------------------------------------------------------------

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_app_settings_updated_at on public.app_settings;
create trigger trg_app_settings_updated_at
before update on public.app_settings
for each row
execute function public.set_updated_at();

alter table public.app_settings enable row level security;

-- Default registration policy: allowlist (nothing auto-allowed) until the owner
-- opens it up. The owner email is always allowed in code regardless of this row.
insert into public.app_settings (key, value)
values ('registration_policy', '{"mode":"allowlist","domains":[],"emails":[]}'::jsonb)
on conflict (key) do nothing;

-- ------------------------------------------------------------
-- Backfill sites.owner_id to the owner (column added in project_ownership
-- migration). So the owner keeps existing content once owner-gating turns on.
-- ------------------------------------------------------------

do $$
declare owner_uid uuid;
begin
  select id into owner_uid from public.profiles where lower(email) = 'ronen@chamama.org' limit 1;
  if owner_uid is not null then
    update public.sites set owner_id = owner_uid where owner_id is null;
  end if;
end $$;
