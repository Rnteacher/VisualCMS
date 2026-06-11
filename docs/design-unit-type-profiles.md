# Design Unit Type Profiles — Phase X7B (foundation)

**Phase:** X7B
**Date:** 2026-06-03
**Status:** Complete (config foundation). Page and component now resolve an
explicit **profile**; future kinds are defined but inactive. Actual per-kind
canvas *resizing* is deferred to X7C.

---

## 1. What a design-unit profile is

Every editable unit opens in the **same** editor (`DesignUnitVisualEditor`, see
`docs/true-single-editor-shell.md`). A *profile* is pure config describing the
per-kind differences fed into that one editor — never a separate editor.

Source: `src/lib/grid-cms/design-unit-profiles.ts` (pure data + pure lookups; no
React, no DB, no `server-only`, no routes, no tables).

A `DesignUnitProfile` has:
- `kind` — one of `page | component | header | footer | form | template`.
- `active` — usable today? Only `page` + `component` are `true`.
- `canvas` — a `DesignUnitCanvasProfile` (see §4).
- `allowedWidgetTypes` — registry-valid `WidgetType[]` for the palette.
- `allowLinkedComponentInsertion` — needs a recursion guard; off until it exists.
- `settingsGroups` — which settings groups apply (see §6).
- `create` — `{ active: true; method; createUrl }` or `{ active: false }`.

Lookups: `getDesignUnitProfile(kind)` (safe fallback to `page` for unknown
kinds), `getAllowedWidgetTypes(kind)` (returns a **fresh copy**),
`listDesignUnitProfiles()`, `getActiveDesignUnitKinds()`.

## 2. Active kinds now

- **page** — `page-full` canvas, full standard palette, linked components
  allowed, settings: `pageMetadata` + `seo` + `template`, create →
  `POST /admin/pages/create`.
- **component** — `component-auto` canvas, full standard palette, linked-component
  insertion **off** (no recursion guard), settings: `componentMetadata`, create →
  `POST /admin/components/create`.

The "standard palette" is derived from the widget registry minus
`componentInstance`, so it can never drift to an unregistered type and matches
today's palette exactly — i.e. **no behavior change** for page/component.

## 3. Future kinds (defined, inactive, passive)

`header`, `footer`, `form`, `template` exist as profile definitions only:
`active: false`, `create: { active: false }`, no routes, no DB. The
`/admin/design-units` "בקרוב" tiles surface header / footer / form / template /
project-site as passive, non-interactive items (no handlers, create nothing).
Their intended allowed widgets:
- header → `nav, image, text, button, heading`
- footer → `nav, text, richText, image, button`
- form → none yet (no form widgets exist)
- template → page-like standard palette (incl. `dynamicField`)

(`project/site` is a future workspace concept, not a unit profile kind.)

## 4. Canvas profile concept

`DesignUnitCanvasProfile` = `{ id, labelKey, description, frame,
defaultBreakpoint, allowedBreakpoints, suggestedMaxWidthPx, suggestedMinHeightPx }`.
Presets: `page-full`, `component-auto`, `header-wide-short`, `footer-wide`,
`form-narrow`, `section-wide`.

**Implemented now:** the editor shows a small **canvas profile label** chip on the
canvas (e.g. "קנבס עמוד" / "קנבס רכיב"), driven by `canvas.labelKey` →
`he.admin.designUnits.canvasLabels`.

**Implemented in X7C (see §9):** actual per-kind canvas *sizing*.
`suggestedMaxWidthPx` / `suggestedMinHeightPx` now drive the real editor canvas
frame via `resolveEditorCanvasFrame`. Page stays full; component is a narrower,
capped surface. (`frame: "flow"` rendering remains future-only.)

## 5. Allowed widgets concept

`profile.allowedWidgetTypes` drives `EditorLeftSidebar`'s palette filter via the
existing `allowedWidgetTypes` capability. The sidebar can only *restrict* the
registered palette, never inject types. Page/component pass the full standard
palette, so the visible palette is unchanged. Future kinds carry restricted
lists for when they go active.

## 6. Per-kind settings concept

`settingsGroups` enumerates which settings apply per kind: `page` →
`pageMetadata | seo | template`; `component` → `componentMetadata`; `header` /
`footer` → `assignment | componentMetadata`; `form` → `submission`; `template` →
`templateBinding | template`. This is a **foundation only** — no new settings
panels were built. Existing wiring is unchanged: the page-settings panel stays
gated by `capabilities.canEditPageSettings` (page), component metadata stays
component-only. Building assignment/submission/templateBinding UIs is future work.

## 7. Implemented vs deferred

**Implemented (X7B):**
- pure profile module + assertions.
- page/component adapters derive `allowedWidgetTypes` and the linked-component
  policy from their profile (behavior unchanged).
- canvas profile **label** chip in the editor.
- `/admin/design-units` future tiles show kind names + canvas hints, passive.

**Deferred:**
- real per-kind canvas sizing/frames (X7C).
- activating header/footer/form/template (their own phases).
- settings panels for assignment/submission/templateBinding.
- DB consolidation / `design_units` table / projects / sharing — explicitly not
  in scope.

## 9. X7C — real per-kind canvas sizing / frames

The editor canvas is now **driven by the canvas profile**, not by
page/component-specific hardcoding.

**Resolver:** `src/lib/grid-cms/editor-canvas-frame.ts` →
`resolveEditorCanvasFrame(canvas, activeBreakpoint)` (pure, tested) returns
`{ maxWidthPx, minHeightPx, showDeviceChrome, frame, labelKey,
defaultBreakpoint, allowedBreakpoints }`. It combines the profile's
`suggestedMaxWidthPx` with the editor's per-breakpoint device cap (desktop =
none, tablet = 768, mobile = 390) by taking the smaller cap, and uses
`suggestedMinHeightPx` as the editable-area minimum. Missing/malformed canvases
fall back to **page-full**.

**Threading:** adapters pass `getDesignUnitProfile(kind).canvas` →
`DesignUnitVisualEditor` (`canvasProfile`) → `GridVisualEditor`, which resolves
the frame once and passes `frameMaxWidthPx` / `showDeviceFrame` /
`frameMinHeightPx` into the shared `GridVisualSectionEditor`. The same
`maxWidthPx` drives the per-section card wrapper and the inner RGL editable
surface, so RGL still measures the correct width. When these props are absent
(e.g. the panel variant), `GridVisualSectionEditor` falls back to its legacy
per-breakpoint device caps — no behavior change for other callers.

**What page does:** `page-full` → desktop unconstrained (fills the workspace),
tablet 768 / mobile 390 device frames — **unchanged** from before X7C.

**What component does:** `component-auto` → desktop capped at **880px** with a
**320px** min editable height, so the desktop component canvas reads as a
component surface, not a full page. Tablet/mobile keep the device caps. No fake
device chrome on the capped desktop surface (`showDeviceChrome` is true only for
tablet/mobile).

**Device chrome:** the rounded/ring/dots device-mock decoration is now gated by
`showDeviceChrome` (tablet/mobile only), decoupled from the width cap — a capped
desktop component canvas is a clean framed surface.

**Future profiles** (`header-wide-short` min-height 88 / wide; `footer-wide`
min-height 240 / wide; `form-narrow` max-width 560; `section-wide`) are resolved
correctly by the pure helper and covered by assertions, but remain **inactive**:
no create flow, no adapter, never reachable in the real UI.

**Breakpoint enforcement — deferred (honest):** `allowedBreakpoints` is exposed
by the resolver but the device switcher does **not** yet restrict breakpoints.
Page and component both keep desktop/tablet/mobile. Enforcing/hiding
disallowed breakpoints is left to a later phase to avoid churn.

**Unchanged:** public renderer, saved layouts, `WidgetPlacement` /
`GridSectionSettings` / canonical schema, RGL persisted coordinates, page
preview output. Only the editor's transient frame sizing changed.

## 10. X7D — Header activated as the first future kind

Header is now the first activated future design-unit kind. This proves a
future profile can become usable without a new editor, a new layout schema, a
new table, or DB consolidation.

**Profile:** `header` is active. It uses `header-wide-short` canvas, keeps
linked reusable-component insertion disabled (`allowLinkedComponentInsertion:
false`), and limits the palette to `nav`, `image`, `text`, `heading`, and
`button`. Footer, form, and template remain inactive with no active create
preset.

**Backing model:** Header units are stored in the existing
`reusable_components` table with `category: "header"`. Normal reusable
components continue to use their existing categories, usually `general`. No
`design_units` table, migration, package, or page/component consolidation was
added.

**Creation route:** `/admin/components/create?kind=header` creates a draft
reusable component named from `he.admin.designUnits.defaultHeaderName`, writes
`category: "header"`, and seeds a valid default header layout. The default is
one grid section with complete desktop/tablet/mobile placements and one `nav`
widget; it contains no raw RGL `x/y/w/h` fields and no `componentInstance`.

**Editor context:** The existing `/admin/components/[componentId]` route stays
the editor entry point. The component adapter detects `category: "header"` and
feeds the Header profile into the same `DesignUnitVisualEditor`. That changes
only context inputs: header canvas label, `header-wide-short` frame, limited
palette, no page publish/preview/settings controls, no linked-components panel,
and a header-specific save button label. There is no separate Header editor.

**Library UI:** `/admin/design-units` now shows Header as an active create tile
and no longer lists Header in the passive "coming soon" row. Header records
appear in the library as Header / כותרת, with their existing editor link. Footer,
form, template, and project/site remain passive.

**Assignment:** Header creation does not assign the Header globally, create
`scope=all` assignments, replace the live site header, or mutate existing
`site_layout_assignments`. Assignment UI remains deferred; the editor only shows
that assignment is separate/not automatic.

**QA:** Programmatic QA created a scratch Header-equivalent row in
`reusable_components`, verified the `category: "header"` marker, valid layout,
Header profile resolution, limited palette, unchanged `pages.layout` rows,
unchanged real page section counts (`home-draft` 5, `about` 6, `projects` 5,
`contact` 4), and no new `site_layout_assignments`; the QA row was cleaned up.
Public previews for `home-draft`, `about`, `projects`, `contact`, and
`component-instance-scratch` returned HTTP 200. Authenticated Chrome QA was
blocked because the Codex Chrome Extension was not available in the selected
Chrome profile.

## 11. X7E — Header assignment settings MVP

Header assignment is now explicit inside the Header design-unit editor. The
same `/admin/components/[componentId]` editor shell is used; when the component
has `category: "header"`, the right inspector receives a Header-only assignment
panel. Normal reusable components do not receive this panel, and page
SEO/settings remain page-only.

**Creation remains separate from assignment:** `/admin/components/create?kind=header`
still creates a draft Header reusable component only. It does not create a
global assignment, does not create `scope=all`, does not replace the live site
header, and does not mutate real pages.

**Assignment model:** X7E reuses the existing `site_layout_assignments` table
and helpers. No new assignment table, migration, package, resolver, renderer, or
public composition logic was added. The existing resolver continues to compose
assigned `header`/page/`footer` slots and higher priority still wins according
to the documented resolver rules.

**Header-specific API:** `GET/POST /admin/components/[componentId]/assignments`
is intentionally narrower than `/admin/site-layout/assignments`. It validates
that the component exists on `local-site`, has `category: "header"`, and is not
archived. `POST` additionally requires `status: "published"`; draft Headers are
not silently assigned because the public resolver only uses published,
non-archived components. The route forces `slot: "header"` and ignores any
client slot/site id.

**Supported MVP scopes:** creation supports only `page` and `all`. Page scope
uses a real selector from existing admin pages and validates the selected page
belongs to the current local site. All-site scope is available but shown with a
strong warning. Priority defaults to `100`. Existing non-MVP assignments created
through the older generic site-layout route can still be displayed for status,
but the Header panel does not create new `route_base` or `content_type`
assignments.

**UI:** The Header assignment panel lists active assignments for the current
Header with scope/target and priority, provides a deactivate action, and exposes
the create form. `/admin/design-units` Header cards also have a secondary
"assignment" action that opens the same Header editor/panel.

**Assertions and QA:** pure rules assertions cover scope allowlisting, page
target validation, priority defaulting, forced `header` slot, and no client
`site_id` propagation. Source-level route assertions cover Header category,
published-only assignment, archived rejection, and deactivation ownership
checks. Programmatic QA verified Header creation has no automatic assignment,
assignment creation writes only `site_layout_assignments`, deactivation affects
only the target assignment, page layouts and real page section counts are
unchanged, a scratch page-scoped assignment renders in the Header slot and is
deactivated/cleaned up, and public previews continue to return HTTP 200.

## 12. X7E-Fix — Header publish unlocks assignment

X7E intentionally required Header assignments to reference only published,
non-archived Header components. The workflow gap was that saving a Header layout
updates only the source layout/version; it does **not** publish the Header.
Newly created Headers therefore stayed `draft` after save, and assignment
remained correctly blocked.

**Fix:** the Header assignment/settings panel now includes Header lifecycle
status plus an explicit publish action. Draft Headers show a publish-first
explanation and a "Publish Header" action. After publish succeeds, the panel
refreshes local state and the assignment form becomes available. Published
Headers remain editable and savable afterwards.

**Safety retained:** draft Headers still cannot be assigned, archived Headers
cannot be published or assigned from this workflow, and publishing does not
create assignments. Publish and assignment remain separate explicit actions; no
`scope=all` assignment is created automatically.

**Server behavior:** `POST /admin/components/[componentId]/publish` is
Header-only. It validates the component exists on `local-site`, has
`category: "header"`, is not archived, then reuses the existing
`publishReusableComponent` helper to set `status: "published"`. It preserves the
component layout/category and follows the existing helper's no-version-bump
publish behavior. It does not touch `pages.layout` or `site_layout_assignments`.

**Unchanged:** no DB migration, package, new table, public renderer change,
automatic assignment, Footer/Form/Template activation, or separate Header editor.

## 13. X7F — Footer design unit MVP

Footer is now activated as the second design-unit kind, following the same architecture, backing model, and single-editor shell as Header.

**Profile:** `footer` is active. It uses the `footer-wide` canvas profile, keeps linked reusable-component insertion disabled (`allowLinkedComponentInsertion: false`), and limits the palette to `nav`, `text`, `richText`, `image`, `button`, and `heading`.

**Backing model:** Footer units are stored in the existing `reusable_components` table with `category: "footer"`. No new database tables, consolidations, or migrations were introduced.

**Creation route:** `/admin/components/create?kind=footer` creates a draft reusable component with `category: "footer"`, using a valid default footer layout consisting of one section, a `richText` widget for default copyright, and complete desktop/tablet/mobile layouts (no raw RGL coordinates or `componentInstance`).

**Editor context:** The existing `/admin/components/[componentId]` route is reused. The editor shell dynamically switches between `"header"` and `"footer"` slots. It renders the generalized `DesignUnitAssignmentPanel` which supports both header and footer slots and categories.

**Publish/status workflow:** The publish route `/admin/components/[componentId]/publish` is generalized to validate and support both `"header"` and `"footer"` categories. Published footers can be explicitly assigned, while draft footers remain blocked.

**Assignment and Deactivation:** The assignment routes validate and force `slot: "footer"` for components of `category: "footer"`. Assignments support page and all-site scopes. Programmatic QA verifies creation, publishing, assignment to `component-instance-scratch`, layout resolution, and deactivation, ensuring no regressions on other pages' layout section counts.

## 14. X7G - Global Header/Footer replacement readiness

X7G proved that published Header and Footer design units can replace the
existing global Header/Footer by explicit all-site assignment, without changing
the renderer, canonical layout schema, page layouts, component layouts, tables,
migrations, or packages.

**Baseline audit:** the active global Header assignment was
`914fdd6e-ab66-4345-8171-2c1a9f55a214` to component
`0b73989b-ebbf-4e9d-b6ef-6939f80271af` (`slot: "header"`,
`scope: "all"`, priority `100`). The active global Footer assignment was
`aeea8705-917f-4633-9f35-c966e7c3ca89` to component
`30154f99-41b3-46ff-8765-ad1515e20c2d` (`slot: "footer"`,
`scope: "all"`, priority `100`). Both baseline components are published,
not archived, and have one layout section. The four real pages had no
page-scoped Header/Footer overrides. The scratch page had page-scoped X5
Header/Footer overrides, so it intentionally keeps winning over all-site
assignments by resolver precedence.

**Proof candidates:** existing published, non-archived design units were used
instead of creating duplicates: Header component
`7154728c-7e20-4e57-8dbf-df673b19ddae` and Footer component
`fa4305dd-9fea-4e6f-96d4-1be0f45888a5`.

**Proof activation:** two explicit all-site assignment rows were created at
priority `200`, leaving the old global assignments active as priority `100`
fallbacks:

- Header assignment `ea6b9e9a-ed92-4d36-86ec-9bf6486cfe25`,
  `slot: "header"`, `scope: "all"`, priority `200`.
- Footer assignment `df1c1bf5-f6b1-499f-bd1a-fda5b2a19ab1`,
  `slot: "footer"`, `scope: "all"`, priority `200`.

Resolver QA confirmed the priority-200 assignments won on `home-draft`,
`about`, `projects`, and `contact`, while `component-instance-scratch`
continued to resolve its page-scoped X5 Header/Footer overrides. During active
proof, all five previews returned HTTP 200, each rendered exactly one
`data-site-layout-slot="header"` wrapper and exactly one
`data-site-layout-slot="footer"` wrapper, and no public HTML RGL/runtime/secret
markers were found. The candidate section keys appeared on the real pages and
did not appear on the scratch page.

**Rollback:** the two X7G proof assignments were soft-deactivated only
(`is_active: false`) and not deleted. After rollback, the resolver returned the
baseline priority-100 global Header/Footer assignments on the four real pages;
the scratch page still used its page-scoped X5 assignments. Post-rollback
previews for all five requested slugs returned HTTP 200 with one header wrapper
and one footer wrapper, and the X7G candidate section keys were absent.

**Page safety:** real page body section counts stayed unchanged:
`home-draft` 5, `about` 6, `projects` 5, `contact` 4. Page layout hashes were
unchanged before/after activation and rollback. The selected candidate
component layout hashes were unchanged. No old global components or assignments
were deleted. Normal activation remains available through the existing
Header/Footer assignment panels or `/admin/site-layout`; reactivating a
replacement is an explicit assignment action, not automatic creation.

## 15. X7G-Activate — Intentional global Header/Footer activation

**Phase:** X7G-Activate · **Date:** 2026-06-03 · **Status:** Complete and
**left active**. This is a safe activation phase, not a feature phase: the
proven X7G replacements are now the intentional global Header/Footer for the
local site. No code, schema, renderer, migration, package, table, or
`pages.layout` change was made.

**Activation decision (path chosen):** the inactive X7G proof assignment rows
(`ea6b9e9a-…` header, `df1c1bf5-…` footer) were **not** reactivated, because the
assignment API exposes only create + deactivate — there is **no safe
reactivation route or helper**. Per the phase decision rule, the fallback was
taken: **two new all-site `priority: 200` assignments were created** for the
same proven candidate components, mirroring the exact insert performed by
`createSiteLayoutAssignment` (the blessed application write path), executed via
a local-proof script (the project's accepted convention for proof phases). This
exercises the validated insert shape rather than a raw `is_active` flip on
historical rows, and is fully reversible through the existing
`deactivateSiteLayoutAssignment` helper. The old proof rows remain inactive,
untouched, as history.

**Candidate components (proven in X7G, reused unchanged):**
- Header: `7154728c-7e20-4e57-8dbf-df673b19ddae` (`category: "header"`,
  `published`, not archived).
- Footer: `fa4305dd-9fea-4e6f-96d4-1be0f45888a5` (`category: "footer"`,
  `published`, not archived).

**Active replacement assignments (now live):**
- Header `8262e643-8979-4a8c-9b4d-e7de3973a7ce` — `slot: "header"`,
  `scope: "all"`, priority `200` → component `7154728c`.
- Footer `74381afc-5589-489e-8aab-7cd3bf776aa9` — `slot: "footer"`,
  `scope: "all"`, priority `200` → component `fa4305dd`.

**Baseline fallback assignments (kept active, lower priority):**
- Header `914fdd6e-ab66-4345-8171-2c1a9f55a214` — all/priority `100` →
  component `0b73989b-…`.
- Footer `aeea8705-917f-4633-9f35-c966e7c3ca89` — all/priority `100` →
  component `30154f99-…`.

These baseline rows were **not** deactivated or deleted; they remain available
as priority-100 fallbacks. The inactive X7G proof rows (`ea6b9e9a`,
`df1c1bf5`) were left inactive.

**Resolver behavior (verified):** on the four real pages (`home-draft`,
`about`, `projects`, `contact`) the resolver picks the priority-200 candidate
for both slots (higher priority wins among same-scope `all` assignments). The
`component-instance-scratch` page keeps resolving its page-scoped X5 overrides
(`ed01da09` header, `b04aa9ed` footer) because page scope outranks all-site
scope. A separate pre-existing page-scoped pair on `cards-retry-scratch` (to the
same candidate components) is unrelated to this activation and unaffected.

**Preview QA (verified):** `/preview/home-draft`, `/about`, `/projects`,
`/contact`, and `/component-instance-scratch` all return HTTP 200, each renders
exactly one `data-site-layout-slot="header"` wrapper and one `…="footer"`
wrapper, with no public RGL markers, no runtime-error markers, and no
credential leakage. The four real pages render the activated candidate
Header/Footer (the candidate button chrome is present and the baseline footer
email is absent); the scratch page renders its X5 overrides. Real page body
section counts remain `home-draft` 5, `about` 6, `projects` 5, `contact` 4.

**Page/content safety (verified):** all real page layout hashes, the candidate
Header/Footer layout hashes, and the old baseline component layout hashes are
unchanged before/after activation. The only write was to
`site_layout_assignments` — exactly the two intended `scope=all` rows; no new
page-scoped assignments were created and no `pages.layout` row changed.

**Admin UI:** `/admin/site-layout` lists all assignments (active + inactive)
with a priority column, so both priority-200 replacements and the priority-100
baseline fallbacks are visible; its overview block surfaces the priority-200
candidate as the active global Header/Footer (the list is ordered
priority-desc). The candidate editors' `DesignUnitAssignmentPanel` lists their
all-site assignment via `GET /admin/components/[componentId]/assignments`.
Authenticated Chrome QA was not available in this run (admin routes redirect
307 → `/admin/login` in the agent context), so the admin path was verified by
source inspection and programmatic checks.

**Rollback instructions (no `pages.layout` rollback needed):**
1. Deactivate the active priority-200 Header assignment
   `8262e643-8979-4a8c-9b4d-e7de3973a7ce` (set `is_active: false`, e.g. via
   `deactivateSiteLayoutAssignment` / the `/admin/site-layout` deactivate
   action, or the `[assignmentId]/deactivate` route).
2. Deactivate the active priority-200 Footer assignment
   `74381afc-5589-489e-8aab-7cd3bf776aa9` the same way.
3. The baseline priority-100 assignments (`914fdd6e`, `aeea8705`) automatically
   resume as the global Header/Footer — no other action required.
4. No `pages.layout` change is involved at any point; nothing needs restoring.

## 16. X7I — Hero design unit activated

Hero is the first **visual** design unit activated after Header/Footer, and the
first one that is **inserted** into pages (not assigned). It follows the exact
header/footer pattern: reusable-component-backed, same editor, profile-driven
canvas + palette, explicit publish.

**Profile (`hero`, active):** canvas `hero-band`; allowed widgets `heading`,
`text`, `richText`, `image`, `button`; `allowLinkedComponentInsertion: false`
(no recursion guard); `settingsGroups: ["componentMetadata"]` — **no
`assignment` group**; create preset `POST /admin/components/create?kind=hero`.

**`hero-band` canvas:** wide and tall — `suggestedMaxWidthPx: 1280`,
`suggestedMinHeightPx: 360`, `device-frames`, desktop/tablet/mobile. Distinct
from full-width header/footer and the 880px component canvas. Resolved by the
existing `resolveEditorCanvasFrame`; tablet/mobile device caps (768/390) win.

**Backing model:** `reusable_components` with `category: "hero"`, resolved via
`getReusableComponentDesignUnitKind("hero") → "hero"`. No `design_units` table,
no migration, no schema change.

**Creation:** `/admin/design-units` Hero tile → create route seeds a draft Hero
named from `he.admin.designUnits.defaultHeroName` with a valid default layout
(one section composing heading + text + button + image; complete
desktop/tablet/mobile; no raw RGL; no `componentInstance`). No assignment and no
page insertion happen on creation.

**Editor:** the existing `/admin/components/[componentId]` route + the
`ComponentEditorShell` adapter detect `category: "hero"` and feed the Hero
profile into the one `DesignUnitVisualEditor` — Hero canvas label
(`קנבס הירו`), `hero-band` frame, restricted palette, save label `שמור הירו`,
category/version meta. No page-only controls, no linked-components panel, no
assignment panel. A publish-only `DesignUnitPublishPanel` shows status + an
explicit publish action.

**Publish/status:** the publish route
`POST /admin/components/[componentId]/publish` is generalized to header / footer
/ **hero**. Draft Hero edits/saves; archived Hero cannot publish; publishing
only flips status — it never creates assignments or mutates `pages.layout`.

**Insertion model:** a published Hero appears in the page editor's
linked-components panel (the list returns all published components) and is
inserted as a single sealed `componentInstance` (`props.componentId`) — never
cloned. The page stores only the reference; the renderer resolves it read-only.
Hero insertion into component/header/footer/hero contexts stays blocked
(`allowLinkedComponentInsertion: false`), so Hero adds no new recursion risk.

**Legacy `hero` widget:** unchanged — still registered/rendered/valid and not
hidden from the page palette. The new Hero design unit is a separate concept
(composition of primitives); migration is future and non-destructive.

## 17. X7I-Fix — public componentInstance content is interactive

**Bug:** a linked design unit inserted as a `componentInstance` (Hero, general
component, future CTA, …) rendered its links/buttons as **non-clickable on the
public site** — it behaved as if still locked.

**Root cause:** the public `ComponentInstanceWidget`
(`src/lib/grid-cms/renderer/widgets/ComponentInstanceWidget.tsx`) wrapped the
resolved component content in `<div style={{ pointerEvents: "none" }}>`. That is
editor-only sealing leaking into the public render path; it disabled all browser
interaction (anchors, buttons, nav, mailto/tel) on the live site.

**Fix (public renderer only):** removed the `pointer-events: none` wrapper from
the public `ComponentInstanceWidget`. The resolved content now renders as
ordinary interactive content. The wrapper `<div data-component-id …>` is kept as
a structural, **read-only** marker — "read-only" means *not editable from the
host page*, **not** a visual/pointer lock.

**Editor sealing preserved (unchanged):** the editor seals the inserted unit via
its **own** wrapper inside `EditorComponentInstanceFrame`
(`GridVisualSectionEditor.tsx`) — a dedicated sealing wrapper around the inner
preview plus stop-propagation on the outer frame — so in the page editor the
componentInstance is still selectable/draggable/resizable only as the outer
frame, internals stay non-editable, and "edit source" still opens the source
editor. That sealing is independent of the public widget, so this fix does not
weaken it.

**Model unchanged:** componentInstance storage is still a single outer widget
holding `props.componentId`; no internals are cloned into `pages.layout`; no
schema, migration, package, assignment, or Header/Footer change. Header/Footer
public slots remain interactive (they never used the sealed wrapper). Assertions
(`componentInstance-interactivity.assertions.ts`) lock in: no
`pointer-events`/overlay in the public widget, no editor-frame import in public
renderer files, and the editor frame's sealing + edit-source markers remain.

## 18. X7J — CTA design unit activated

CTA is now the second **visual** design unit after Hero. It is inserted into
pages as a linked instance, not assigned as site chrome.

**Profile (`cta`, active):** canvas `cta-band`; allowed widgets `heading`,
`text`, `richText`, `image`, `button`; `allowLinkedComponentInsertion: false`
(no recursion guard); `settingsGroups: ["componentMetadata"]` — **no
`assignment` group**; create preset `POST /admin/components/create?kind=cta`.

**`cta-band` canvas:** compact CTA band — `suggestedMaxWidthPx: 1120`,
`suggestedMinHeightPx: 240`, `device-frames`, desktop/tablet/mobile. It is
shorter and narrower than `hero-band` (`1280` / `360`) and different from the
generic `component-auto` canvas (`880` / `320`). It is resolved by the existing
`resolveEditorCanvasFrame`; tablet/mobile device caps (`768` / `390`) still win.

**Backing model:** `reusable_components` with `category: "cta"`, resolved via
`getReusableComponentDesignUnitKind("cta") → "cta"`. No `design_units` table, no
migration, no schema change, and no site-layout assignment model change.

**Creation:** `/admin/design-units` CTA tile → create route seeds a draft CTA
named from `he.admin.designUnits.defaultCtaName` with a valid default layout
(one compact section composing heading + text + button; complete
desktop/tablet/mobile; no raw RGL; no `componentInstance`; no legacy `cta`
widget). Creation writes only `reusable_components`; it does not assign or
insert the CTA anywhere.

**Editor:** the existing `/admin/components/[componentId]` route +
`ComponentEditorShell` detect `category: "cta"` and feed the CTA profile into
the one `DesignUnitVisualEditor` — CTA canvas label, `cta-band` frame, restricted
palette, save label `שמור קריאה לפעולה`, category/version meta, no page-only
controls, no linked-components panel, and no assignment panel. The shared
`DesignUnitPublishPanel` uses CTA-specific lifecycle text.

**Publish/status:** `POST /admin/components/[componentId]/publish` supports
header / footer / hero / **cta**. Draft CTA edits/saves; archived CTA cannot
publish; publishing only sets status to `published` and never creates
assignments or mutates `pages.layout`.

**Insertion model:** a published CTA appears in the page editor's
linked-components panel and inserts as one sealed `componentInstance`
(`props.componentId`) — never cloned. CTA insertion into component/header/footer/
hero/cta contexts stays blocked because those profiles keep linked insertion
disabled until the recursion guard exists.

**Public interactivity:** CTA inherits the X7I-Fix public componentInstance
behavior. Buttons/links inside a rendered CTA remain normal public anchors; the
public wrapper does not apply pointer-event blocking or editor overlays.

**Legacy `cta` widget:** unchanged — still registered, rendered, valid, and not
hidden from the page palette in this phase. The new CTA design unit is a
primitive-widget composition; migration remains future and non-destructive.

## 19. X7K - Foundation widgets in active profiles

Divider, Spacer, and Icon were added as widgets, not Design Unit kinds. They do
not change the active kind list (`page`, `component`, `header`, `footer`,
`hero`, `cta`), create presets, canvas profiles, assignment behavior, or linked
insertion policy.

**Profile palette decisions after X7K:**
- `page`: standard palette includes `divider`, `spacer`, and `icon`.
- `component`: standard palette includes `divider`, `spacer`, and `icon`.
- `hero`: allows `spacer` and `icon`; excludes `divider`.
- `cta`: allows `spacer` and `icon`; excludes `divider`.
- `header`: allows `icon`; excludes `divider` and `spacer`.
- `footer`: allows `divider`, `spacer`, and `icon`.
- `form`: remains inactive with no active form widgets.
- `template`: remains inactive.

`componentInstance` remains excluded from every profile palette. Page-level
linked insertion still happens through the linked-components panel, while
component/header/footer/hero/cta keep `allowLinkedComponentInsertion: false`
until the recursion/containment guard exists.

**X7K-Fix clarification (profiles unchanged):** the foundation-widget *behavior*
was corrected without touching these palette decisions. Spacer is now
frame-size-driven (no `size` prop control; height follows the grid frame
rowSpan), and Icon now uses a single real icon library (`lucide-react`) through a
curated allowlisted registry with a visual picker. The set of profiles that
allow `spacer`/`icon` above is identical to X7K; only how those two widgets size
and render changed. No canvas, create-preset, assignment, or linked-insertion
policy changed.

## 20. X7N-D - Card source profile activated

Card is now an active reusable-component-backed design-unit kind:
`reusable_components.category = "card"` resolves to `kind: "card"`.

**Profile (`card`, active):** canvas `card-tile`; allowed widgets are
heading/text/richText/image/button/divider/spacer/icon; linked insertion inside
Card is disabled; settings groups are `componentMetadata` only. Card has no
assignment settings group and no site-layout behavior.

**`card-tile` canvas:** narrow source tile, resolved by
`resolveEditorCanvasFrame`: 420px desktop max width, 260px suggested minimum
height, with tablet/mobile following the existing device cap resolver.

**Source-only insertion policy:** Card can be created, edited, saved, and
published as a reusable component source, but it is hidden from the page
linked-components panel and is not insertable into CardsGrid yet. The page
linked-components route explicitly allows only `general`, `hero`, and `cta`
categories. CardsGrid still uses the conservative nested leaf allowlist and
cannot insert `componentInstance` or linked Card.

## 21. X7N-E - Card linkable into CardsGrid (insertion rules)

Card remains a **source-only** profile (canvas/palette/settings unchanged, still
hidden from the page linked-components panel, no assignment behavior), but it is
now **insertable into a CardsGrid card slot** under graph validation.

**Insertion rules.** A CardsGrid card with `mode: "linkedCard"` references a
published, non-archived `category: "card"` component by `componentId`. The
reference is admitted only when it passes the reusable-component reference graph
(no self-reference, no direct/indirect cycle, linked-depth ≤ 3) and the server
save/publish boundary (`cardsgrid-linked-card-validation.ts`), which additionally
rejects non-card categories and draft/archived sources. The insertable-cards
picker route returns safe metadata only.

**Card-source containment (enforced on save + publish).** A Card source layout
may **not** contain `componentInstance` or `cardsGrid` — so there is no
Card-in-Card and no generic linked component inside a Card. Combined with the
no-CardsGrid-in-CardsGrid and no-componentInstance-in-nested-panel rules, the
CardsGrid → Card edge is the single legal nested linked-component edge.

**Non-page-linked visibility unchanged.** Card stays out of the page
linked-components panel and the Tabs/Accordion nested palettes; it appears only
through the CardsGrid linked-card picker.

## 22. X7N-F - Card linked usage polished (profile unchanged)

The **Card source profile is unchanged** (canvas `card-tile`, primitive-only
palette, `componentMetadata` settings, no assignment behavior, hidden from the
page linked-components panel). X7N-F only polished the linked *usage* path:
choosing a Card source for a CardsGrid `linkedCard` slot now resolves it into the
live editor preview via the card-gated editor route
`GET /admin/components/card-preview-source/[componentId]` (published, non-archived,
`category: "card"` only; safe `component` + `mediaAssets` payload). Linked usage
remains **CardsGrid-only**, and the page linked-components panel still **excludes**
Card.

## 8. How to add a new unit kind later (without a separate editor)

1. Add the kind to `DesignUnitKind` and a `DesignUnitProfile` entry in
   `design-unit-profiles.ts` (canvas, allowed widgets, settings groups, create
   preset). Keep `active: false` until its phase.
2. When activating: implement its create route, then build a **thin adapter**
   (like `VisualPageEditorShell` / `ComponentEditorShell`) that builds the
   `EditorUnitConfig` + capabilities from the profile and renders
   `DesignUnitVisualEditor`. Do **not** create a new editor.
3. Add an active create preset + a real create tile only once the route exists.
4. Add canvas sizing in the canvas layer (X7C) keyed off `canvas`, not per
   adapter.
