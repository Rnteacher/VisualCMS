-- Phase X2: reusable component model foundation.
--
-- Creates two tables that form the DB foundation for the reusable-component /
-- global-slot architecture documented in
-- docs/reusable-components-and-global-slots-plan.md (Phase 6AQ):
--
--   1. public.reusable_components       — the editable component SOURCE
--   2. public.site_layout_assignments   — header/footer slot assignment rules
--
-- IMPORTANT — this is a FOUNDATION-ONLY migration:
--   - No UI, no routes, no editor integration, no componentInstance widget,
--     no renderer change accompany this migration.
--   - These tables are not yet read by the public renderer or any page.
--   - Existing section_patterns / pages / content_templates are untouched.
--
-- Distinction from section_patterns (deliberate):
--   - section_patterns.section_json  = copied INTO a page and dissolved into
--     ordinary editable widgets (copy-on-insert; no back-link).
--   - reusable_components.layout_json = the SOURCE of future linked instances;
--     a page will hold only a reference (componentId) in a later phase.
--   The column is named `layout_json` (not `section_json`) on purpose, to avoid
--   implying it is the same copy-on-insert model.
--
-- Layout shape decision (Option A from the brief):
--   `layout_json` stores a JSONB ARRAY of GridSection objects — the same
--   canonical GridSection shape used by src/lib/grid-cms/schema.ts. This keeps
--   the future component editor and public renderer on the existing schema with
--   no new layout format. The jsonb_typeof CHECK enforces array-only storage;
--   deeper structural validation lives in the pure TypeScript validator
--   (validateReusableComponentLayoutJson).
--
-- Local-only migration. Do not run against remote without explicit approval.
-- Never run `supabase db push` for this migration.

-- ===========================================================================
-- Part A — reusable_components (the component source)
-- ===========================================================================

create table public.reusable_components (
  id            uuid        primary key default gen_random_uuid(),

  site_id       uuid        not null references public.sites(id) on delete cascade,

  -- Display name shown in the component library.
  name          text        not null,

  -- Optional longer description of what this component is for.
  description   text,

  -- Logical grouping (e.g. 'cta', 'hero', 'header', 'footer', 'promo', 'general').
  category      text        not null default 'general',

  -- Serialised ARRAY of GridSection objects (canonical schema shape).
  -- jsonb_typeof check enforces that only JSON arrays are stored.
  layout_json   jsonb       not null,

  -- Lifecycle status. A component can be drafted before any page is allowed to
  -- reference a published version (future phases).
  status        text        not null default 'draft',

  -- Monotonic source version counter. Bumped when the source is edited in a
  -- future phase; instances may pin/upgrade per the versioning decision (§7).
  version       integer     not null default 1,

  -- Soft-delete flag. Archived components are hidden from the library by default.
  is_archived   boolean     not null default false,

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- name must not be blank after trimming.
  constraint reusable_components_name_nonempty
    check (trim(name) <> ''),

  -- category must not be blank after trimming.
  constraint reusable_components_category_nonempty
    check (trim(category) <> ''),

  -- status must be one of the known lifecycle values.
  constraint reusable_components_status_valid
    check (status in ('draft', 'published', 'archived')),

  -- version must be a positive integer (>= 1).
  constraint reusable_components_version_min
    check (version >= 1),

  -- layout_json must be a JSON array (not object, string, number, etc.).
  constraint reusable_components_layout_json_array
    check (jsonb_typeof(layout_json) = 'array')
);

-- Fast lookup by (site_id, category) — primary library query pattern.
create index idx_reusable_components_site_category
  on public.reusable_components (site_id, category);

-- Fast lookup by (site_id, status) — filter draft/published/archived.
create index idx_reusable_components_site_status
  on public.reusable_components (site_id, status);

-- Fast lookup by (site_id, is_archived) — exclude archived in listings.
create index idx_reusable_components_site_archived
  on public.reusable_components (site_id, is_archived);

-- Ordered listing by (site_id, created_at desc).
create index idx_reusable_components_site_created
  on public.reusable_components (site_id, created_at desc);

create trigger trg_reusable_components_updated_at
before update on public.reusable_components
for each row
execute function public.set_updated_at();

-- Server-only helpers use the Supabase service role key, which bypasses RLS.
-- No public policies are added; component sources are admin/internal metadata.
alter table public.reusable_components enable row level security;

-- ===========================================================================
-- Part B — site_layout_assignments (header/footer slot rules)
-- ===========================================================================

create table public.site_layout_assignments (
  id              uuid        primary key default gen_random_uuid(),

  site_id         uuid        not null references public.sites(id) on delete cascade,

  -- Which global slot this assignment fills.
  slot            text        not null,

  -- The reusable component placed into the slot. on delete restrict prevents
  -- deleting a component that is still assigned somewhere.
  component_id    uuid        not null references public.reusable_components(id) on delete restrict,

  -- Assignment scope. Determines which target column must be set.
  scope           text        not null default 'all',

  -- Target columns — exactly one is required depending on `scope`
  -- (see the scope-targets CHECK constraint below).
  page_id         uuid        references public.pages(id) on delete cascade,
  route_base      text,
  content_type_id uuid        references public.content_types(id) on delete cascade,

  -- Higher priority wins when multiple active assignments match a page/route.
  priority        integer     not null default 100,

  -- Inactive assignments are ignored by future resolvers.
  is_active       boolean     not null default true,

  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  -- slot must be header or footer.
  constraint site_layout_assignments_slot_valid
    check (slot in ('header', 'footer')),

  -- scope must be one of the known scope values.
  constraint site_layout_assignments_scope_valid
    check (scope in ('all', 'page', 'route_base', 'content_type')),

  -- priority must be a non-negative integer.
  constraint site_layout_assignments_priority_nonneg
    check (priority >= 0),

  -- route_base, when present, mirrors the content_templates route-base format:
  -- lowercase ASCII, starts with a letter, allows letters/digits/hyphens.
  constraint site_layout_assignments_route_base_format
    check (route_base is null or route_base ~ '^[a-z][a-z0-9-]*$'),

  -- Enforce required target field(s) per scope, and forbid targets on 'all':
  --   all          -> page_id, route_base, content_type_id all null
  --   page         -> page_id not null
  --   route_base   -> route_base not null
  --   content_type -> content_type_id not null
  constraint site_layout_assignments_scope_targets
    check (
      (scope = 'all'
        and page_id is null
        and route_base is null
        and content_type_id is null)
      or (scope = 'page' and page_id is not null)
      or (scope = 'route_base' and route_base is not null)
      or (scope = 'content_type' and content_type_id is not null)
    )
);

-- Primary resolver query: active assignments for a slot, ordered by priority.
create index idx_site_layout_assignments_slot_active_priority
  on public.site_layout_assignments (site_id, slot, is_active, priority desc);

-- Lookup by scope.
create index idx_site_layout_assignments_site_scope
  on public.site_layout_assignments (site_id, scope);

-- Sparse lookup by page_id (scope = 'page').
create index idx_site_layout_assignments_page
  on public.site_layout_assignments (site_id, page_id)
  where page_id is not null;

-- Sparse lookup by route_base (scope = 'route_base').
create index idx_site_layout_assignments_route_base
  on public.site_layout_assignments (site_id, route_base)
  where route_base is not null;

-- Sparse lookup by content_type_id (scope = 'content_type').
create index idx_site_layout_assignments_content_type
  on public.site_layout_assignments (site_id, content_type_id)
  where content_type_id is not null;

-- Lookup by component_id — used when a component is archived/deleted.
create index idx_site_layout_assignments_component
  on public.site_layout_assignments (component_id);

-- NOTE on uniqueness: intentionally NOT over-constrained in this phase.
-- Multiple active assignments may match the same slot/scope; the future
-- resolver (Phase X5) picks the highest-priority match and falls back to
-- scope='all'. A conservative uniqueness rule may be added later once the
-- resolution semantics are confirmed by the owner.

create trigger trg_site_layout_assignments_updated_at
before update on public.site_layout_assignments
for each row
execute function public.set_updated_at();

-- Server-only helpers use the Supabase service role key, which bypasses RLS.
-- No public policies are added; slot assignments are admin/internal metadata.
alter table public.site_layout_assignments enable row level security;
