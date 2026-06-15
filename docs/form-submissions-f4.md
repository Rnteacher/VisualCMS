# Phase F4 — First-party form submissions + submission→content-entry mapping

**Date:** 2026-06-14
**Status:** ✅ Shipped (full pipeline). Email notification + dynamic recipients deferred (provider gate).
**Migration:** `20260614120000_form_submissions_unit_keyed.sql` — **applied locally.**
**No package. New widget: none** (extends the existing `form` leaf widget).

---

## What shipped

The `form` leaf widget can now **capture submissions first-party** (store them in the platform DB and view them in admin) and optionally **create a draft content entry** from each submission. With JS off it still works: a native HTML POST + 303 redirect.

### Migration — `form_submissions` learns unit identity

The initial schema (`20260521181553`) already created `form_submissions`, but keyed to a `forms` row (the never-built "Forms as Design Unit" model). The shipped form is a **leaf widget** inside a page, so a submission is identified by **(page_id, widget_id)** — "form identity = unit id". The migration (additive, idempotent):

- `form_id` → nullable (leaf-widget submissions have no `forms` row).
- adds `site_id`, `page_id`, `widget_id`, `mapped_entry_id`.
- `form_submissions_identity_check`: a row must have **either** `form_id` **or** `(page_id AND widget_id)`.
- indexes on `(page_id, widget_id, created_at desc)` and `site_id`.
- **RLS unchanged**: enabled, **no policies** ⇒ anon/publishable role can't read or write. All access goes through the service-role server (`createServerClient`).

DB smoke (service-role) verified: insert → read-back → identity-constraint rejects an orphan row → cleanup.

### Pure core — `form-entry-mapping.ts`

Trusted, side-effect-free helpers used by the endpoint:

- `isHoneypotTripped(payload)` — `bot-field` filled ⇒ spam.
- `fieldIsVisible(field, payload)` — mirrors the F2 condition runtime server-side.
- `validateSubmission(props, payload)` → `{ ok, missing, cleaned }`. The payload is **untrusted**: only field `name`s present in the authoritative schema survive; required fields are enforced **only when visible** (hidden conditional fields never block).
- `formHasEntryMapping(props)` / `mapSubmissionToEntry(props, cleaned, fallbackTitle)` → `{ title, values }` keyed by content-field key.

New props on `FormWidgetProps` (normalized in `form-utils.ts`): `store`, `mapToContentType` (slug), `mapTitleField`, `fieldMap` (formField name → contentField key). Setters: `setFormOption({ store, mapToContentType, mapTitleField })`, `setFormFieldMap`. `findFormWidgetProps(sections, widgetId)` locates the authoritative schema.

### Endpoint — `POST /api/forms/submit`

1. Parse `formData()` (urlencoded/multipart → string map).
2. Honeypot tripped ⇒ silently succeed (store nothing).
3. Best-effort per-IP rate limit (8 / 60s, per instance).
4. Require `page_id` + `widget_id`; load the **published** page by id; find the form widget; read its **authoritative** schema (never trust the request shape).
5. Bail unless the widget has `store` on; `validateSubmission`; bail if required-visible fields missing.
6. Insert the submission (service role).
7. If mapping configured: `createContentEntry` (draft) + `upsertContentFieldValue` per mapped field + `attachMappedEntry`. A mapping failure never loses the (already-stored) submission.
8. 303 redirect back to the page with `?submitted=1` / `?form_error=1`.

### Render-context threading

`pageId` flows: public page (`preview/[slug]`, `[routeBase]/[entrySlug]`) → `SiteLayoutComposition` → `GridDocumentRenderer` (per canvas) → `GridPageRenderer` → `SectionRenderer` → `WidgetRenderer` → `FormWidget`. RSC can't use React Context across server components, so this is explicit prop-drilling (only `FormWidget` consumes it). When `store` + `pageId` + `widgetId` are all present, the form posts to `/api/forms/submit` with hidden `page_id`/`widget_id` (pointers to **public** layout data — the server re-validates) and Netlify wiring is suppressed. In the editor/preview (no page context) the form keeps its own `action`, so authoring is unaffected.

### Viewer + editor

- `/admin/forms/submissions` (protected): service-role list of submissions for the active site, newest first, with the mapped-entry badge. Sidebar link + `InboxIcon`.
- `FormContentEditor`: a "store submissions" toggle, and when on, a content-type key + title-field select + per-field "save to content field" map. All strings in `he.ts`.

---

## Verification

- `form-entry-mapping.assertions.ts` (24): honeypot, condition-aware visibility/required, unknown-key stripping, trimming, mapping (title fallback chain, content-key values, unmapped exclusion), prop normalization.
- `form-store.assertions.ts` (13): store form → endpoint action + POST + hidden identity stamps; no-context → keeps author action; store-off → plain; Netlify suppressed; `findFormWidgetProps` hit/miss.
- DB smoke (service role) against local Supabase: insert/read/identity-constraint/cleanup ✓.
- Full sweep (**102 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ (`/api/forms/submit`, `/admin/forms/submissions` present) · Hebrew / RGL / package scans clean · one intentional migration.

## Deferred

- **Email notification** on submit (Resend/SMTP HTTP API) — provider is a **decision gate** (no package; `fetch` to a mail API).
- Dynamic recipients by answer; file-upload fields → Drive; CSV export of submissions; per-form submission filtering in the viewer.

## Hand-check note

The submit endpoint + viewer are HTTP/DB/auth surfaces the assertion harness can't drive end-to-end. The **pure validation/mapping**, the **store rendering**, and the **DB schema** are all verified; the live round-trip (publish a page with a store-enabled form → submit JS-off → see it in the viewer → see the mapped draft entry) is the owner hand-check.
