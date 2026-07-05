# Milestone 2 / F4 — Dynamic notification recipients (foundation)

**Date:** 2026-06-15
**Status:** ● Complete — foundation (data + resolver + submit wiring + DB smoke) **and admin UI** shipped.
**Migration `20260615120000_form_notify_rules.sql` (owner-approved, applied locally). No package.**

---

## What shipped

A form can route its submission notification to **different recipients based on a submitted field value**
("recipients by answer", F4) — e.g. `department = sales` → `sales@…`. Built on the M2.2 email notification.

### Why a migration (and the security point)

Recipient **emails must not live in the public page layout** (it would leak/harvest them). So the rules live
**server-side** in `form_notify_rules`, keyed by the form's `(site_id, page_id, widget_id)`. **RLS: enabled,
no permissive policy ⇒ service-role only** — verified: the `anon` role sees **0 rows**.

### Pieces

- **Migration** `form_notify_rules` (id, site_id→sites FK, page_id, widget_id, match_field, match_value,
  recipient_email, created_at) + a `(site_id,page_id,widget_id)` index. Additive, idempotent, local-first.
- **Pure resolver** (`email-notification.ts`) `resolveNotifyRecipient(data, rules, defaultTo)`: a
  **field-specific** rule (matchField set + value equal) wins; then a **catch-all** rule (empty matchField);
  else the global `FORMS_NOTIFY_TO`. Never throws.
- **DAL** (`form-notify-rules.ts`, service-role): `listNotifyRulesForForm` / `createNotifyRule` /
  `deleteNotifyRule` + `toNotifyRule` row mapper.
- **Submit wiring**: before sending the notification, the endpoint loads the form's rules and resolves the
  recipient (best-effort — a rules-lookup failure falls back to the global recipient; the submission is never
  affected).

## Verification

- `email-notification.assertions.ts` extended: `resolveNotifyRecipient` (field-specific wins, value selects the
  right rule, no-match → catch-all, no-rules → default, field beats catch-all, empty recipient ignored).
- **DB smoke** (local Postgres via the supabase container): insert a rule → read it back → count → cleanup →
  count 0; and **`anon` role sees 0 rows** (RLS deny).
- Full sweep (**118 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL / package
  scans clean · migration applied locally.

## Admin UI (shipped)

`/admin/forms/notify-rules` (proxy-protected) manages the rules, completing F4 end-to-end:

- **Form discovery** — pure `enumerateForms(pages)` (`grid-cms/form-enumeration.ts`) walks every published page's
  layout and surfaces only **first-party (`store: true`) forms** keyed by `(pageId, widgetId)`, with each form's
  field `name`s (the admissible `matchField`s). Server bridge `cms/form-directory.ts` feeds it the pages DAL
  (`listPublishedPagesForSite`). Assertable: `form-enumeration.assertions.ts`.
- **Per-form UI** — lists existing rules (human-readable `when <field> equals <value> → <recipient>`, or the
  catch-all default) with a delete button, plus an add-rule form whose `matchField` is a `<select>` of the form's
  real fields (or catch-all). All **native `<form>` posts → 303 redirect**, so it works with JS off.
- **Routes** — `create` validates the proposed rule against the **authoritative** enumerated forms
  (`isValidRuleTarget`) and the recipient shape (`isLikelyEmail`) before writing; `[id]/delete` removes one rule,
  scoped to the active site. Both go through the service-role DAL (`listNotifyRuleRowsForSite` added for the UI).
- **Discoverability** — sidebar entry (`navFormNotify`) + a "manage rules" link on the submissions page.

## Note on the other F4 item — file → Drive upload

Deliberately **not** bundled here. Public, unauthenticated file upload to the owner's Drive is security-
sensitive (abuse / storage-bomb vectors, strict size+type limits, server-side Drive write with owner creds)
and its core (the Drive upload) isn't verifiable in-repo. It deserves its own carefully-scoped slice rather
than riding on this one.
