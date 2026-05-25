-- Content Engine Phase 3: foundation tables for content types and content fields.
--
-- Context:
--   The initial migration (20260521181553_initial_cms_schema.sql) created a
--   placeholder `content_types` table using a classic CPT schema (name,
--   singular_name, slug, schema jsonb, editor_schema jsonb). That schema does
--   not match the Phase 3 Content Engine model (key, label pattern; external
--   content_fields table; editor-first binding model).
--
--   This migration replaces the placeholder with the Phase 3 schema and adds
--   `content_fields`.  It also removes `content_entries` and
--   `content_entry_terms`, which depended on the old content_types.  Both
--   tables will be recreated in a later phase with the correct schema.
--
-- Local-only migration. Do not run against remote without explicit approval.
-- Never run `supabase db push` for this migration.

-- -------------------------------------------------------------------------
-- 1. Remove old placeholder tables.
--
--    `drop ... cascade` handles the full dependency chain:
--      content_types  → content_entries  → content_entry_terms
--
--    The RLS policies, triggers, and indexes on these tables are also
--    dropped automatically.
-- -------------------------------------------------------------------------

drop table if exists public.content_types cascade;

-- -------------------------------------------------------------------------
-- 2. content_types
--
--    A typed kind of content the site uses.
--    Examples: project, person, article, event, room, equipment.
--
--    key  — stable machine identifier, ASCII snake_case, unique per site.
--    label — human-readable display name (Hebrew allowed in the value, but
--            this column has no locale constraint; validation is done in the
--            application layer).
-- -------------------------------------------------------------------------

create table public.content_types (
  id          uuid        primary key default gen_random_uuid(),

  -- Every content type belongs to exactly one site.
  site_id     uuid        not null references public.sites(id) on delete cascade,

  -- Machine key: ASCII snake_case, starts with a lowercase letter.
  -- Unique per site so content types can be referenced by key without
  -- needing the site_id in every query.
  key         text        not null,

  -- Human-readable display label shown in the admin UI (Hebrew allowed).
  label       text        not null,

  -- Optional free-text description.  When present, must be non-empty.
  description text,

  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  -- key must be ASCII snake_case and start with a lowercase letter.
  constraint content_types_key_format
    check (key ~ '^[a-z][a-z0-9_]*$'),

  -- Trimmed label must be non-empty.
  constraint content_types_label_nonempty
    check (trim(label) <> ''),

  -- Description, when present, must also be non-empty after trimming.
  constraint content_types_description_nonempty
    check (description is null or trim(description) <> ''),

  -- Unique machine key per site.
  constraint content_types_site_key_unique unique (site_id, key)
);

-- Fast lookup by (site_id, key) — the primary access pattern.
create index idx_content_types_site_key
  on public.content_types (site_id, key);

-- Time-ordered listing within a site (newest first).
create index idx_content_types_site_created
  on public.content_types (site_id, created_at desc);

-- Reuse the shared updated_at helper from the initial migration.
create trigger trg_content_types_updated_at
before update on public.content_types
for each row
execute function public.set_updated_at();

-- -------------------------------------------------------------------------
-- 3. content_fields
--
--    A typed slot on a content type.
--    Examples: title, body, main_image, date, link.
--
--    field_type values align exactly with the ContentFieldType union in
--    src/lib/content-engine/types.ts.  All currently-known values (MVP +
--    later) are allowed here so that adding new field types later does not
--    require a migration to widen this check constraint.
--
--    Fields marked as "Later" below are type-known but have no editor UI
--    or validation helpers yet.  Storing them is safe; the application
--    validates field_type before inserting.
-- -------------------------------------------------------------------------

create table public.content_fields (
  id              uuid        primary key default gen_random_uuid(),

  -- Inherited site scope from the parent content type.
  site_id         uuid        not null references public.sites(id) on delete cascade,

  -- Parent content type.  Deleting a content type removes all its fields.
  content_type_id uuid        not null references public.content_types(id) on delete cascade,

  -- Machine key: ASCII snake_case, unique within the content type.
  key             text        not null,

  -- Human-readable display label (Hebrew allowed).
  label           text        not null,

  -- Field data type.  Validated against ContentFieldType in the application.
  field_type      text        not null
    check (field_type in (
      -- MVP field types (Phase 3)
      'text',
      'textarea',
      'richText',
      'number',
      'boolean',
      'date',
      'url',
      'media',
      -- Later field types (type-known; UI and helpers not yet implemented)
      'email',
      'select',
      'multiSelect',
      'relation',
      'repeater',
      'gallery'
    )),

  -- Whether the field must have a value on every entry.
  required        boolean     not null default false,

  -- Per-field-type configuration (select choices, media accept list, etc.).
  -- Stored as JSONB; the application validates the shape per field_type.
  options         jsonb       not null default '{}'::jsonb,

  -- Author-controlled display order in the entry editor.
  sort_order      integer     not null default 0,

  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  -- key must be ASCII snake_case and start with a lowercase letter.
  constraint content_fields_key_format
    check (key ~ '^[a-z][a-z0-9_]*$'),

  -- Trimmed label must be non-empty.
  constraint content_fields_label_nonempty
    check (trim(label) <> ''),

  -- sort_order must be non-negative.
  constraint content_fields_sort_order_nonneg
    check (sort_order >= 0),

  -- Unique field key per content type.
  constraint content_fields_type_key_unique unique (content_type_id, key)
);

-- Primary listing index: all fields for a content type, ordered by
-- sort_order then created_at (the typical display order in the entry editor).
create index idx_content_fields_type_sort
  on public.content_fields (content_type_id, sort_order, created_at);

-- Site-scoped listing across content types (used by bulk / admin queries).
create index idx_content_fields_site_type
  on public.content_fields (site_id, content_type_id);

-- Filter fields by type within a site (useful for "show all media fields").
create index idx_content_fields_site_field_type
  on public.content_fields (site_id, field_type);

create trigger trg_content_fields_updated_at
before update on public.content_fields
for each row
execute function public.set_updated_at();

-- -------------------------------------------------------------------------
-- 4. Row-level security.
--
--    Server-only helpers use the Supabase service role key, which bypasses
--    RLS entirely.  No public-read policy is added — content type and field
--    metadata is admin-internal data.  The public renderer never queries
--    these tables directly; it consumes resolved widget props or entry data.
--
--    A permissive admin read/write policy can be added in a later phase when
--    an authenticated admin role is wired up.
-- -------------------------------------------------------------------------

alter table public.content_types enable row level security;
alter table public.content_fields enable row level security;
