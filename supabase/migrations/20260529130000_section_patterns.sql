-- Content Engine Phase 6AB: section_patterns table.
--
-- Stores reusable compositions of one or more GridSection objects.
-- In MVP, patterns are inserted by copy into a page/template layout.
-- They are NOT globally linked symbols — updating a pattern does not
-- update already-inserted copies.
--
-- Design decisions (from docs/phase-6z-direction-decision.md and
-- docs/content-template-single-model-plan.md §Phase 6V):
--   - section_json is a JSONB array of GridSection objects matching the
--     GridSection type in src/lib/grid-cms/schema.ts.
--   - No public routes, no insertion UI in this phase — DB foundation only.
--   - is_archived soft-deletes patterns from the library without data loss.
--   - sort_order allows manual ordering within a category.
--   - thumbnail_media_asset_id references an existing media_assets row for
--     a visual preview thumbnail; nullable.
--
-- Local-only migration. Do not run against remote without explicit approval.
-- Never run `supabase db push` for this migration.

create table public.section_patterns (
  id                       uuid        primary key default gen_random_uuid(),

  site_id                  uuid        not null references public.sites(id) on delete cascade,

  -- Display name shown in the pattern library.
  name                     text        not null,

  -- Optional longer description of what this pattern is for.
  description              text,

  -- Logical grouping for the pattern library (e.g. 'hero', 'cta', 'general').
  category                 text        not null default 'general',

  -- Serialised array of GridSection objects.
  -- jsonb_typeof check enforces that only JSON arrays are stored.
  section_json             jsonb       not null,

  -- Optional reference to a media_assets row used as a thumbnail preview.
  -- Nullable; set null when the referenced asset is deleted.
  thumbnail_media_asset_id uuid        references public.media_assets(id) on delete set null,

  -- Soft-delete flag. Archived patterns are hidden from the library by default.
  is_archived              boolean     not null default false,

  -- Manual sort position within a category. Non-negative integer.
  sort_order               integer     not null default 0,

  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),

  -- name must not be blank after trimming.
  constraint section_patterns_name_nonempty
    check (trim(name) <> ''),

  -- category must not be blank after trimming.
  constraint section_patterns_category_nonempty
    check (trim(category) <> ''),

  -- sort_order must be a non-negative integer.
  constraint section_patterns_sort_order_nonneg
    check (sort_order >= 0),

  -- section_json must be a JSON array (not object, string, number, etc.).
  constraint section_patterns_section_json_array
    check (jsonb_typeof(section_json) = 'array')
);

-- Fast lookup by (site_id, category) — primary query pattern for the library.
create index idx_section_patterns_site_category
  on public.section_patterns (site_id, category);

-- Fast lookup by (site_id, is_archived) — used when filtering archived patterns.
create index idx_section_patterns_site_archived
  on public.section_patterns (site_id, is_archived);

-- Ordered listing by (site_id, sort_order, created_at desc).
create index idx_section_patterns_site_sort_created
  on public.section_patterns (site_id, sort_order asc, created_at desc);

-- Sparse index on thumbnail_media_asset_id for FK-related lookups.
create index idx_section_patterns_thumbnail
  on public.section_patterns (thumbnail_media_asset_id)
  where thumbnail_media_asset_id is not null;

-- Automatically maintain updated_at on any UPDATE.
create trigger trg_section_patterns_updated_at
before update on public.section_patterns
for each row
execute function public.set_updated_at();

-- Server-only helpers use the Supabase service role key, which bypasses RLS.
-- No public policies are added; section patterns are admin/internal metadata.
alter table public.section_patterns enable row level security;
