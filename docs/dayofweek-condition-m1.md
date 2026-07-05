# Milestone 1.5 — Day-of-week visibility condition (+ a note on auth/language)

**Date:** 2026-06-15
**Status:** ✅ Shipped. Fifth/last item of Milestone 1.
**No migration. No package.**

---

## Decision: substituted `dayOfWeek` for the planned `auth` + `language`

The execution order named "auth + language conditions" for M1.5. On inspecting the system, **neither has an
evaluation context today**, so building them would be dead code — contrary to the owner's *minimum, clean*
directive:

- **`auth`** — the public site serves only anonymous visitors. There is no public member/customer auth (admin
  auth is for the CMS, not public pages). An auth condition could never evaluate to anything useful until a
  member-area exists (a Track-S+ concern).
- **`language`** — the site is single-language Hebrew (RTL). There is no language switcher or per-language
  content, so a language condition has nothing to branch on. (Admin-UI localization beyond Hebrew is itself a
  documented deferral.)

So M1.5 ships the **`dayOfWeek`** condition instead — same milestone intent (extend the B3 condition engine
with a new type) but with a **real evaluation context** (the visitor's local weekday, exactly like the shipped
`timeOfDay`), and a genuine use case (business-hours / weekday-only banners). `auth`/`language` stay deferred
until their substrate exists.

## What shipped

`VisibilityConditionDayOfWeek = { type: "dayOfWeek"; days: number[] }` — visible only on the listed weekdays
(0 = Sun … 6 = Sat) in the **visitor's local timezone**. Client-only, mirroring `timeOfDay`:

- **Model** (`conditions.ts`): added to the union + `VISIBILITY_CONDITION_TYPES` +
  `CLIENT_VISIBILITY_CONDITION_TYPES`; pure `normalizeDaysOfWeek` (dedupe/sort/bound 0–6) +
  `evaluateDayOfWeekVisible` (empty set fails open). `normalize` drops an empty list (would always hide) or a
  full 7-day list (no-op); `validate` enforces integer 0–6 days + a non-empty selection.
- **Emit + gate**: `getConditionDataAttributes` now emits `data-cond-days="0,6"` (and can emit it **alongside**
  `data-cond-time` — both ANDed); `hasClientVisibilityCondition` (→ the existing `sectionsNeedConditionsRuntime`
  gate) covers `dayOfWeek`, so pages without client conditions stay zero-JS.
- **Runtime** (`runtime/conditions.js`): now evaluates `[data-cond-time],[data-cond-days]` and ANDs the time
  window with the weekday set (`new Date().getDay()`), re-checking each minute. **Fail-open at SSR** (server
  can't know the visitor timezone) ⇒ JS-off shows the widget.
- **Authoring**: the Visibility-conditions group gains a 7-button weekday picker; `he.ts` `conditionDaysLabel`
  + `conditionDayShort` (א׳…ש׳).

## Verification

- `conditions.assertions.ts` extended: `normalizeDaysOfWeek` (dedupe/sort/bounds), `evaluateDayOfWeekVisible`
  (in/out/empty-fail-open), SSR fail-open, normalize keep/drop-empty/drop-all-7, validate accept/reject
  (range/unknown-key/empty), `data-cond-days` emit, **both attrs together (AND)**, runtime contract.
- Full sweep (**116 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL / package
  scans clean · no migration.

This completes **Milestone 1**. Next: **Milestone 2 — Forms + PDF (`pdfmake`)**.
