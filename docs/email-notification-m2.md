# Milestone 2.2 — Form submission email notification (F1)

**Date:** 2026-06-15
**Status:** ✅ Wired. **No package** (a plain `fetch` to Resend). **No migration.** Enabled by 3 env vars (owner).
**Provider:** Resend (the plan's recommended provider).

---

## What shipped

When a form submission is stored, the submit endpoint now sends a **best-effort notification email** to the
site owner — **only when the email env is configured**, and **never affecting the submission** (a notification
failure can't lose an already-stored submission).

### Zero-package, env-gated (the Resend HTTP API via `fetch`)

Configure to enable (all three required; absent ⇒ graceful no-op):

```
RESEND_API_KEY     the Resend API key
FORMS_NOTIFY_TO    notification recipient (the owner)
FORMS_NOTIFY_FROM  verified sender (a Resend-verified domain address)
```

No package is added — `email-send.ts` POSTs to `https://api.resend.com/emails` with `fetch`. (A different
provider with a compatible API would be a small change to that one file.)

### Pieces (minimum, layered like the PDF slice)

- **Pure** `email-notification.ts`: `buildSubmissionNotificationEmail(input)` → `{ to, from, subject, text }`
  (subject = label + page title; body = submitter line + `field: value` lines; anonymous fallback). Plus
  `resolveEmailConfig(env)` → the gating made **pure** (takes env as an argument) so it's assertable. Hebrew
  labels are passed in from `he.ts` (no inline Hebrew in the builder).
- **Server** `email-send.ts` (`server-only`): `getEmailConfig()` = `resolveEmailConfig(process.env)`;
  `sendEmail(payload)` — best-effort, returns `{ ok, skipped }` when unconfigured (no network), **never
  throws**.
- **Wiring**: the submit route calls it after store + mapping, inside a `try/catch`, so the visitor's result is
  untouched. `he.ts` `formSubmissions.notify.*`.

## Verification

- `email-notification.assertions.ts`: the builder (to/from, subject±page-title, submitter line, field lines,
  anonymous fallback) and `resolveEmailConfig` (all-present → config; any-missing → null; whitespace = unset;
  trimming). The actual Resend `fetch` is owner-hand-check (needs a real key) — its skip branch delegates to the
  asserted resolver.
- Full sweep (**118 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL / package
  scans clean · no migration, no package.

## To enable

Set the 3 env vars (Resend account + a verified sender domain). That's the only outstanding input — like the
PDF font, the credential is the owner's to supply.

## Deferred (rest of F-track)

- **Dynamic recipients by answer** (route a submission to different addresses based on a field) — F4, builds on
  this. **File → Drive upload field** — needs a storage/schema migration (owner-gated).
