-- Content Engine Phase 6F: content_entries and content_field_values tables.
--
-- The initial CMS migration (20260521181553) created an old CPT-style
-- content_entries and content_entry_terms tables.  The Phase 3 migration
-- (20260525120000) ran `DROP TABLE content_types CASCADE` which dropped
-- FK constraints from those old tables but NOT the tables themselves —
-- because CASCADE drops dependents (FK constraints, views), not referencing
-- tables.  Those old tables therefore still exist in the local DB with the
-- wrong schema.
--
-- This migration explicitly drops the old tables first, then creates the
-- Phase 6F schema that matches ContentEntry / ContentFieldValue in types.ts.
--
-- Local-only migration. Do not run against remote without explicit approval.
-- Never run `supabase db push` for this migration.

-- ---------------------------------------------------------------------------
-- 0. Remove old CPT-style tables that survive from the initial migration.
--    The cascade on content_entry_terms (which referenced content_entries)
--    is handled automatically by DROP TABLE content_entries CASCADE.
-- ---------------------------------------------------------------------------

drop table if exists public.content_entry_terms cascade;
drop table if exists public.content_entries cascade;

-- ---------------------------------------------------------------------------
-- 1. content_entries
--
--    One concrete record of a content type.
--    Example: a "project" entry for "Solar Lab 2026".
--
--    slug — URL-friendly identifier. Unique per (site_id, content_type_id) when
--            set, allowing entries to be addressed by type+slug in preview URLs.
-- ---------------------------------------------------------------------------

create table public.content_entries (
  id               uuid        primary key default gen_random_uuid(),

  site_id          uuid        not null references public.sites(id) on delete cascade,
  content_type_id  uuid        not null references public.content_types(id) on delete cascade,

  -- Denormalised content type key for rendering without a join.
  -- Populated on insert; kept in sync with content_types.key via application layer.
  content_type_key text        not null,

  -- URL-friendly slug. Optional. When present, unique per (site_id, content_type_id).
  slug             text,

  -- Display title always required for list views.
  title            text        not null,

  -- Publication state: draft | published | archived
  status           text        not null default 'draft',

  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint content_entries_status_valid
    check (status in ('draft', 'published', 'archived')),

  constraint content_entries_title_nonempty
    check (trim(title) <> ''),

  constraint content_entries_content_type_key_nonempty
    check (trim(content_type_key) <> '')
);

-- Unique slug per (site, content_type) when present.
create unique index idx_content_entries_site_type_slug
  on public.content_entries (site_id, content_type_id, slug)
  where slug is not null;

create index idx_content_entries_site_content_type
  on public.content_entries (site_id, content_type_id);

create index idx_content_entries_site_status
  on public.content_entries (site_id, status);

create trigger trg_content_entries_updated_at
before update on public.content_entries
for each row
execute function public.set_updated_at();

-- Server-only helpers use the service role key (bypasses RLS).
-- No public policies: entries are admin/internal records.
alter table public.content_entries enable row level security;

-- ---------------------------------------------------------------------------
-- 2. content_field_values
--
--    One stored value per (entry, field) pair.
--    Value is stored as JSONB to support every ContentFieldValuePayload variant.
-- ---------------------------------------------------------------------------

create table public.content_field_values (
  id        uuid        primary key default gen_random_uuid(),

  site_id   uuid        not null references public.sites(id) on delete cascade,
  entry_id  uuid        not null references public.content_entries(id) on delete cascade,
  field_id  uuid        not null references public.content_fields(id) on delete cascade,

  -- Denormalised field key for rendering without a join.
  field_key text        not null,

  -- The actual stored value. Supports any ContentFieldValuePayload variant.
  value     jsonb       not null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint content_field_values_field_key_nonempty
    check (trim(field_key) <> '')
);

-- One value row per (entry, field).
create unique index idx_content_field_values_entry_field
  on public.content_field_values (entry_id, field_id);

create index idx_content_field_values_site_entry
  on public.content_field_values (site_id, entry_id);

create trigger trg_content_field_values_updated_at
before update on public.content_field_values
for each row
execute function public.set_updated_at();

-- Server-only helpers use the service role key (bypasses RLS).
-- No public policies.
alter table public.content_field_values enable row level security;
