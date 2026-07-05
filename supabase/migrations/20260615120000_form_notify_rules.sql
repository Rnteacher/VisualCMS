-- Milestone 2 / F4 — Dynamic notification recipients ("recipients by answer").
-- Local-first migration. Additive + idempotent + NON-BREAKING. Do not run remote.
--
-- A form (identified by its page_id + widget_id) may route its submission
-- notification to different recipients based on a submitted field value, e.g.
-- field "department" = "sales" → sales@…. Recipient EMAILS are kept SERVER-SIDE
-- here (never in the public page layout, which would leak/harvest them).
--
-- The submit endpoint loads a form's rules and picks the first whose
-- (match_field, match_value) equals a submitted value; otherwise it falls back to
-- the global FORMS_NOTIFY_TO env recipient.
--
-- RLS: enabled, service-role only (rules are admin-managed and read by the
-- service-role submit handler, which bypasses RLS). No anon/authenticated access.

create table if not exists public.form_notify_rules (
  id uuid primary key default gen_random_uuid(),

  site_id uuid not null references public.sites(id) on delete cascade,
  page_id uuid not null,
  widget_id text not null,

  -- Match the submitted value of `match_field` against `match_value` (case-
  -- sensitive equality). Empty match_field ⇒ a catch-all default for this form.
  match_field text not null default '',
  match_value text not null default '',

  recipient_email text not null,

  created_at timestamptz not null default now()
);

create index if not exists idx_form_notify_rules_form
  on public.form_notify_rules(site_id, page_id, widget_id);

alter table public.form_notify_rules enable row level security;

-- No anon/authenticated policy: the service-role admin manages + reads these.
-- (An explicit deny is implied by RLS-on with no permissive policy.)
