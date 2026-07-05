-- Phase F (Form v2) — first-party submissions for the `formContainer` widget.
-- Local-first migration. Additive + idempotent. Do not run against remote.
--
-- Form v2 identifies a submission by (page_id, widget_id) — the same unit shape
-- the leaf `form` widget already uses (20260614120000) — PLUS a stable text
-- `form_key` (the container's `formId`) so submissions can be grouped/looked up
-- by form identity independent of where the container lives in the layout.
--
-- NOTE: the pre-existing `form_id` column is a UUID FK to the legacy `forms`
-- table (the never-built "Forms as Design Unit"), so it cannot hold the v2 text
-- identity. `form_key` is a NEW, additive, nullable column for that purpose.
-- Legacy leaf-widget + `forms`-linked submissions are unaffected (form_key null).
--
-- The identity CHECK constraint already accepts (page_id, widget_id), which a v2
-- submission always sets, so no constraint change is needed.
--
-- RLS unchanged: `form_submissions` has RLS enabled with NO policies; all access
-- is server/service-role only (submit endpoint + admin viewer).

alter table public.form_submissions
  add column if not exists form_key text;

-- Group/look up v2 submissions by form identity within a site, newest first.
create index if not exists idx_form_submissions_form_key
  on public.form_submissions(site_id, form_key, created_at desc);
