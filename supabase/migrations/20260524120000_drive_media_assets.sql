-- Replace Supabase-Storage-based media_assets with a Drive-backed model.
--
-- The initial migration (20260521181553) created media_assets with a
-- Supabase Storage schema (bucket, path). The media strategy has since been
-- decided: Google Drive is the canonical store for binary media; this CMS
-- stores metadata and Drive references only.
--
-- This migration:
--   1. Drops FK columns on school_people and form_submissions that reference
--      the old media_assets table.
--   2. Drops the old media_assets table (cascades indexes, trigger, policies).
--   3. Creates a new Drive-backed media_assets table.
--   4. Re-adds FK columns on the referencing tables.
--
-- Local-only migration. Do not run against remote without explicit approval.

-- ------------------------------------------------------------
-- 1. Remove FK columns that reference the old media_assets table.
--    Re-added below after the table is recreated.
-- ------------------------------------------------------------

alter table public.school_people
  drop column if exists photo_media_id;

alter table public.form_submissions
  drop column if exists generated_pdf_media_id;

-- ------------------------------------------------------------
-- 2. Drop old Supabase-Storage-based media_assets table.
--    Cascade automatically removes:
--      - idx_media_assets_site_id
--      - idx_media_assets_mime_type
--      - trg_media_assets_updated_at
--      - any RLS policies on the table
-- ------------------------------------------------------------

drop table if exists public.media_assets;

-- ------------------------------------------------------------
-- 3. Create Drive-backed media_assets table.
-- ------------------------------------------------------------

create table public.media_assets (
  id              uuid        primary key default gen_random_uuid(),

  -- Site ownership.  The CMS is site-scoped; each site has its own
  -- canonical Drive folder and its own set of registered assets.
  site_id         uuid        not null references public.sites(id) on delete cascade,

  -- Google Drive file identifier.  Canonical; never the raw URL.
  -- Unique per site so the same Drive file cannot be registered twice
  -- for the same site.
  drive_file_id   text        not null,

  -- Display name shown in the media picker.  Defaults to the Drive
  -- file name when first registered.
  name            text        not null,

  -- IANA media type of the Drive file, lower-cased.
  mime_type       text        not null,

  -- Derived classification used for filtering in the UI.
  kind            text        not null
    check (kind in ('image', 'video', 'audio', 'document', 'other')),

  -- Resolved Drive URLs.  All are optional; may be populated later by
  -- a metadata-refresh pass or when the asset is first registered.
  thumbnail_url   text,   -- Drive thumbnail (e.g. /thumbnail?id=…&sz=w800)
  preview_url     text,   -- Larger preview image source
  embed_url       text,   -- Drive preview iframe URL (video / doc)
  download_url    text,   -- Direct download URL

  -- Image / video dimensions.  Positive when set; null when unknown.
  width           integer     check (width > 0),
  height          integer     check (height > 0),

  -- Audio / video duration in whole seconds.  Non-negative when set.
  duration_seconds integer    check (duration_seconds >= 0),

  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint media_assets_site_drive_unique unique (site_id, drive_file_id)
);

-- Index for listing all assets for a site (newest first).
create index idx_media_assets_site_id
  on public.media_assets (site_id);

-- Index for kind-filtered listing within a site.
create index idx_media_assets_site_kind
  on public.media_assets (site_id, kind);

-- Index for time-ordered listing within a site.
create index idx_media_assets_site_created
  on public.media_assets (site_id, created_at desc);

-- Reuse the shared updated_at helper from the initial migration.
create trigger trg_media_assets_updated_at
before update on public.media_assets
for each row
execute function public.set_updated_at();

-- ------------------------------------------------------------
-- 4. Row-level security.
--
-- Server-only helpers use the Supabase service role key, which bypasses
-- RLS entirely.  No public-read policy is added because media asset
-- metadata is internal admin data — the public renderer consumes resolved
-- URLs stored on widget props, not this table.
-- ------------------------------------------------------------

alter table public.media_assets enable row level security;

-- ------------------------------------------------------------
-- 5. Re-add FK columns on tables that previously referenced media_assets.
-- ------------------------------------------------------------

alter table public.school_people
  add column photo_media_id uuid
    references public.media_assets (id) on delete set null;

alter table public.form_submissions
  add column generated_pdf_media_id uuid
    references public.media_assets (id) on delete set null;
