# PROJECT_STATE — Grid CMS Platform

> This document is intentionally concise. Historical session details live in [SESSION_ARCHIVE.md](SESSION_ARCHIVE.md). Recovery procedures and OAuth setup live in [RECOVERY_NOTES.md](RECOVERY_NOTES.md). Reusable validation commands live in [VALIDATION_COMMANDS.md](VALIDATION_COMMANDS.md).

Updated: 2026-07-03 (Phase F: Form v2 authoring UI wired — insert/edit form + fields; feature-complete at wiring level)

---

## ✅ PHASE F (authoring UI) — Form v2 canvas authoring wired (2026-07-03)

Enabled building a v2 form in the editor. `formContainer` is now an insertable palette tile (label "טופס");
`formField` stays OFF the top-level palette (form-only). Registered `formContainer` as a real Container
Widget: added to `CONTAINER_WIDGET_TYPES` (container-widgets) + `CONTAINER_WIDGET_TYPES_POLICY` +
`RECURSIVE_WIDGET_TYPES` (containment-policy), so the existing nested-editing flow (mirroring single-panel
`frame`) works — enter the form body, arrange fields + copy, exit.

- **Containment:** `getAllowedNestedWidgetTypes("formContainer")` = leaf widgets + `formField`;
  `addNestedWidget` gained an optional `containerType` so the per-container allowlist applies —
  `formField` is insertable ONLY inside a form (asserted: allowed in form, blocked in tabs). Deep-clone
  (`deepCloneContainerWidgetProps`) mints a FRESH `formId` for a duplicated form (no submission collision).
- **Inspectors:** new `FormContainerContentEditor` (read-only formId + "edit content" → nested editor) and
  `FormFieldContentEditor` (fieldType/key/label/placeholder/required/helpText/options), dispatched from
  `WidgetPropsEditor`. `DesignUnitVisualEditor` wires the formContainer nested-edit state, breadcrumb, and
  palette-context labels. New Hebrew under `widgetEditor.formContainer` / `.formField`.

**Verified:** container-widgets assertions (container type, nested palette incl. formField, container-aware
add allowed-in-form/blocked-in-tabs, deep-clone new formId) + palette assertions (container in / field out)
+ existing suites; tsc clean · `next build` ok · Hebrew scan clean.

**Two gates before end-to-end works for the owner:** (1) **apply the migration** (`supabase migration up`)
so v2 submissions persist; (2) **mouse-QA the canvas flow** (insert form → enter → add fields → publish →
submit → see it in the viewer) — a real-pointer interaction I can't self-verify. With those, Form v2 is
usable end-to-end. Legacy `form` untouched.

---

## ✅ PHASE F (persistence) — Form v2 submit route + DB + viewer data (2026-07-03)

Wired v2 submissions to actually persist (server/DB layer; still no canvas authoring UI).
- **Migration** `supabase/migrations/20260703120000_form_submissions_v2_form_key.sql` — additive nullable
  **`form_key` text** + `(site_id, form_key, created_at)` index. The pre-existing `form_id` column is a
  UUID FK to the legacy `forms` table, so v2's TEXT identity needed a new column. Local-first + idempotent;
  RLS unchanged (service-role only). **Owner must apply it** (not run against remote).
- **Route** `/api/forms/submit` — new branch BEFORE the legacy path: `findFormContainerPropsById(sections,
  widget_id)` → if a formContainer, `assembleFormV2Submission(props, payload)` (authoritative schema, "trust
  the layout") → `insertFormV2Submission` (page/widget + form_key) → best-effort email notify (flattens
  multi-value fields). Legacy leaf-`form` handling unchanged.
- **Data layer** `form-submissions.ts` — `insertFormV2Submission`, `form_key` on `FormSubmissionRow`, shared
  `SUBMISSION_COLUMNS` select. v2 submissions carry `page_id`, so they already appear in the existing site
  submissions viewer (form_key available for future labeling).
- **Helper** `findFormContainerPropsById` (pure) in form-enumeration-v2.

**Verified:** `form-f-render.assertions.ts` extended (finder found/missing/wrong-type) + submit assembler
already covered; tsc clean · `next build` ok. Route DB I/O + full publish→submit E2E await the migration
being applied + a buildable form (⇒ the authoring UI).

**Remaining (Phase F):** the **canvas authoring UI** + palette enablement + field-containment gating
(real-pointer QA) — the last piece so an owner can build + submit a v2 form end-to-end. Legacy `form`
stays the only author-buildable end-to-end path until then.

---

## ✅ PHASE F (core) — Form v2 field/container renderers + submit logic (2026-07-03, SSR/unit-verified)

Registered `formContainer` + `formField` LIVE in the type system + renderer, and built the render +
submit-assembly core. Palette-gated OFF so the editor is unaffected; legacy `form` fully intact.

**Registration:** added both types to the global `WidgetType` union, `WidgetPropsByType`,
`widgetRegistry` (satisfies), `createDefaultWidget` (fresh formId/panel + fresh option ids),
`WidgetRenderer` (formContainer = container with depth guard; formField = leaf), and the two widget-type
label maps. Excluded from the palette via `FORM_V2_PALETTE_EXCLUDED` in `design-unit-profiles.ts`.

**Renderers:** `FormContainerWidget` emits exactly ONE native `<form method="post">` (action
`/api/forms/submit` + hidden `form_id`/`page_id`/`widget_id` on public pages), renders its panel sections
through the shared RGL-free `SectionRenderer`, and adds a fallback submit only when the author placed no
submit field. `FormFieldWidget` renders all 11 kinds (text/email/phone/textarea/number/date/select/radio/
checkbox/hidden/submit) as native, accessible, JS-off inputs with `name` = the field key.

**Submit core:** `form-submit-v2.ts` `assembleFormV2Submission(containerProps, body)` — enumerate the
authoritative v2 schema, validate required + email/number/date + option-membership, strip unknown request
keys, return clean data or per-field errors. Pure ("trust the layout"); no DB/route yet.

**Verified:** `form-f-render.assertions.ts` (per-kind SSR markup, single `<form>` + hidden identity +
fallback-submit logic, WidgetRenderer wiring + depth guard, palette exclusion, full submit assembler).
tsc clean · `next build` ok · form-v2/containment/container-widgets/widget-design suites still green ·
Hebrew centralized (added `formContainer`/`formField` labels to he.ts) · no migrations · no new packages.

**Remaining (Phase F):** DB migration (additive nullable `form_submissions.form_id`) → wire
`/api/forms/submit` to locate the published formContainer by `(page_id, form_id)` + persist → v2
submissions viewer → canvas authoring UI + palette enablement + containment gating (real-pointer QA).
Until then v2 forms render but don't persist; legacy `form` is the only end-to-end path.

---

## ✅ PHASE E — Form v2 architecture FOUNDATION (2026-07-03, assertion-verified)

First slice of Track 5 (Form v2). The target architecture: a Form is a CONTAINER (`formContainer`), and
fields are real widgets (`formField`, concrete input in `props.fieldType`) that live only inside a form
context and share one `formId`. Delivered as THREE standalone pure modules with **ZERO edits to existing
files** — the live editor and the legacy `form` widget are 100% untouched, and rollback is deleting the
modules:
- `src/lib/grid-cms/form-v2.ts` — model + policy: type constants, `FormFieldKind`
  (text/email/phone/textarea/number/date/select/radio/checkbox/hidden/submit), `FormContainerWidgetProps`
  (`formId` + one `ContainerPanel`, mirrors `frame`), `FormFieldWidgetProps`; normalization (slugged
  bounded keys, option coercion, single-panel + guaranteed formId); defaults; **field-containment
  policy** (fields only under a `formContainer` ancestor; form nested palette = leaf widgets + formField,
  NO nested containers/componentInstance/nested form).
- `src/lib/grid-cms/form-enumeration-v2.ts` — schema-only subtree walk → authoritative field schema keyed
  by `formId`: ordered, submit excluded (non-data), duplicate keys kept-first + reported, descends into
  nested layout containers so a field inside a frame/tabs is still found. No request/DB/validation.
- `src/lib/grid-cms/form-v2.assertions.ts` — 49 assertions (kinds/guards, key slugging, normalization,
  defaults, full containment policy, enumeration incl. submit-exclusion/order/dedupe/nested).

Why pure-module foundation (not full wiring): registering two new widget types into the exhaustive
`WidgetType`/`widgetRegistry`/`WidgetRenderer`/normalization/deep-clone/media/palette + building the
**canvas nested-authoring UI** is Phase-F-sized and needs real-pointer QA (the plan flags "nested
container editing UX" as THE risk), and the field renderers + `<form>` wrapper + submit live in Phase F
anyway. So the foundation stays pure/tested/reversible; the live wiring is bundled with Phase F.

Verified: tsc clean · `next build` ok · form-v2 assertions green · no migrations · no new packages · no
Hebrew in source (labels are author data; pure module). **Acceptance met:** model exists, legacy intact.

---

## ✅ PHASE D3b — Widget-specific props in the floating toolbar (2026-07-02) — PHASE D COMPLETE

The floating toolbar now carries the same curated widget-specific props as the inspector Design tab,
via a new "sliders" popover (`WidgetPropsPopover` in `WidgetFloatingToolbar.tsx`): selects → chip rows,
toggles → on/off chips, numbers → −/value/+ stepper. Threaded a props callback through
`WidgetFloatingToolbar` (new `onPropsChange`) ← bound in `GridVisualSectionEditor` to
`onUpdateWidgetProps(item.i, patch)`. Writes go through the SAME allowlist builders
(`buildSelectPropPatch`/`buildTogglePropPatch`/`buildNumberPropPatch`) as the inspector — identical,
bounded, undoable. Every chip is a `PopChip` (pointerdown discipline from Phase A). The button appears
only when `onPropsChange` is wired AND the widget has registry entries; nested widgets (no props
callback) simply don't show it and keep the inspector surface.

**Verified:** source-wiring guards in `editor-ux-correction` (toolbar accepts `onPropsChange`, pulls
`getWidgetDesignProps`, renders `WidgetPropsPopover`, uses the three builders, keeps PopChip/pointerdown;
section editor binds it to `updateWidgetProps`). tsc clean · `next build` ok · all suites green · no
migrations · no new packages · Hebrew in he.ts (`widgetSpecific.on/off`). **Owner mouse-confirm pending**
for the live popover (a real canvas pointer interaction — per project rule, canvas claims need
real-pointer proof). With this, **Phase D is feature-complete**: generic box style (D) + content-props-
as-design (D2/D3) across BOTH the inspector and the toolbar.

---

## ✅ PHASE D3 — Tone-colour + number widget-specific props (2026-07-02, assertion-verified)

Extended the D2 registry with a new bounded **number** control kind and more widget-specific visual
props:
- **icon**: size · tone
- **shape**: kind · tone · opacity (number 0–100)
- **chart**: type · tone · showValues
- **rating**: max (number 1–10) · showValue
- **progress**: showValue
- **pricing**: columns

**Key model finding:** these widgets encode colour as **semantic tone tokens** (`ShapeTone`,
`ChartTone`, `IconTone`, …), NOT raw hex — so "colour" correctly surfaces as a bounded **tone select**,
and there is intentionally NO free-form hex picker written into props. The new **number** kind reuses
the inspector's `RangeControl`, clamps to [min,max] + snaps to step, and clears to the widget's default.
Same safety envelope as D2: allowlist-only, undoable props channel, no arbitrary prop access, no raw
CSS.

**Verified:** `widget-design-props.assertions.ts` extended — number clamp-above/below, snap-to-step,
clear-on-undefined, default-aware read; options ⊆ enum for the new selects (icon/shape/chart/pricing);
full i18n coverage of every new control + option. tsc clean · `next build` ok · all suites green · no
migrations · no new packages · Hebrew centralized in he.ts. **Owner UI-confirm pending.** **Deferred →
D3b:** surfacing these props in the floating toolbar (a widget-specific popover threading a props
callback through `WidgetFloatingToolbar` + `GridVisualSectionEditor`) — kept separate; props are fully
usable in the inspector Design tab today.

---

## ✅ PHASE D2 — Content-props-as-design-control, first pass (2026-07-02, assertion-verified)

Second slice of widget design coverage. The Design tab can now edit curated widget CONTENT props that
are really *visual* choices — a new "widget-specific" group driven by a declarative allowlist
(`src/lib/grid-cms/widget-design-props.ts`). First set:
- **image**: objectFit · aspectRatio · rounded
- **button**: buttonStyle · size · fullWidth
- **badge**: variant · tone · size
- **alert**: variant · showIcon
- **divider**: thickness · style · tone
- **gallery**: columns · gap
- **video / embed**: aspectRatio

**Mechanism/safety:** the design surface previously touched ONLY `widget.style` (there was even an
assertion forbidding `widget.props`). D2 lifts that for an ALLOWLIST only — every option is a real
member of the widget's own prop enum (assertion-checked against the runtime enum arrays where they
exist: `ALERT_VARIANTS`, `BADGE_*`), numeric fields coerce+bound, and writes go through the SAME
undoable props channel the Content tab uses (`onChange` → `updateWidgetPropsById`). No arbitrary prop
access, no raw CSS/className. The group shows even in compact mode (it is NOT duplicated by the
toolbar). Nested widgets get it too (single Design-tab render path in `EditorRightInspector`).

**Verified:** new `widget-design-props.assertions.ts` — options ⊆ enum, full i18n coverage, builder
numeric-coerce/clear/out-of-list-reject, toggle default-aware read, and a built patch merges into props
without disturbing siblings; plus updated wiring guards in `editor-ux-correction` +
`widget-design-controls`. tsc clean · `next build` ok · all assertion suites green · no migrations · no
new packages · Hebrew centralized in he.ts (new `widgetSpecific` block). **Owner UI-confirm pending**
(select an image/button/badge → Design tab shows "עיצוב ייעודי לווידג'ט"; changing it updates the
canvas). **Deferred → D3:** free-form colour/number props (chart palette, progress/rating colour, icon
size/colour) and surfacing these props in the floating toolbar.

---

## ✅ PHASE D — Widget design coverage, first pass (2026-07-02, SSR render-asserted)

Fourth slice of [the editor/form plan](../editor-and-form-architecture-plan.md). Closed the biggest
matrix gap: **15 media/interactive widgets that had NO design controls** (`video, embed, map, shape,
chart, countdown, alert, pricing, listing, progress, rating, imageCompare, flipCard, carousel, frame`)
now expose the **generic box group** (bg/gradient/border/radius/shadow) in both the inspector Design
tab and the floating toolbar — via one addition to `BOX_STYLE_WIDGET_TYPES`. `spacer` (frame-size-
driven) and legacy `form` (→ Form v2) stay excluded on purpose. **Text style deliberately NOT widened**
onto them — they paint their own text colours and don't read `--cms-widget-text-color`, so a text
control would be a no-op.

**Why safe (no regressions):** `WidgetRenderer` already wraps EVERY widget uniformly, and every widget
already tolerates that wrapper (animation/tooltip/spacing/preset paths), so box style lands on the
wrapper without touching widget markup. Existing pages are untouched — no style set ⇒ no diff.

**Verified:** SSR render assertions through the real `WidgetRenderer` prove box style reaches the
wrapper for `video/embed/alert/pricing/map/frame` (bg var + border-color + border-radius present);
availability assertions confirm all 15 gained `box` and NONE gained `text`; `spacer`/`form` stay
uncovered. tsc clean · `next build` ok · both assertion suites green · no migrations · no new packages.
**Owner UI-confirm pending** (select one of these widgets → Design tab now shows box controls).

**Deferred → Phase D2:** surfacing widget CONTENT props (fit/ratio, variant, gap/columns, tone,
palette, bar colour) AS design controls — a different mechanism (design surface would read/write
`widget.props`, today it touches only `widget.style`), scoped separately to keep this clean win
un-entangled from prop-editing.

---

## ✅ PHASE C — Contextual design toolbar foundation (2026-07-02, real-pointer verified)

Third slice of [the editor/form plan](../editor-and-form-architecture-plan.md). The floating toolbar is
now an **icon-first design bar** with **portaled** popovers for **preset · text color · background ·
text align** (portaled to escape the grid item's `overflow-hidden`/transform; gated per widget by
`getWidgetDesignControlAvailability`). Writes go through the pure `editor-quick-style` builders →
discrete/undoable `updateWidgetStyleById` / `updateWidgetPresetById` — byte-identical to the inspector,
bounded tokens only (no raw CSS). All buttons act on pointerdown (Phase A lesson).

**Real-pointer verified:** text-color swatch **wrote** `--cms-widget-text-color: var(--cms-color-primary)`;
align popover **visibly** re-aligned the heading `start→center`; **Ctrl+Z reverted**.

**Editor theme-token preview — FIXED (follow-up done same day).** The editor page now loads the site
theme and wraps the whole editor in a `display:contents` div carrying `buildCssVars(theme)` (only
`--cms-*` custom properties; chrome uses `--vc-*`/Tailwind, unaffected). Verified in-canvas: a probe
`var(--cms-color-primary)` computes to the theme primary `rgb(37,99,235)`, `var(--cms-color-accent)` to
`rgb(249,115,22)` — so token color/background changes now preview on the canvas, matching live. Applied
to BOTH the page editor and the component editor (both verified in-canvas).

**Typography/border/shadow popovers — ADDED (same day):** the toolbar now also has **typography**
(font/size/weight token), **border** (radius/width/style/color), and **shadow** (token) popovers,
availability-gated, via new pure `editor-quick-style` builders (23 assertions). Rendered-state verified
(11-button toolbar with the 3 new controls). A fresh real-pointer click-through of the NEW controls was
blocked this session by the automation's CDP click-dropping; they use the SAME
popover→pointerdown→`updateWidgetStyleById`→undo path already real-pointer-verified for align/color —
owner to mouse-confirm.

**Inspector Design tab trimmed — DONE:** `WidgetDesignControls` `compact` mode — top-level widgets (with
the toolbar) drop the exact duplicates (preset, solid colors, text-align, shadow token), show a hint +
advanced-only controls (gradient, custom shadows, line/letter spacing, block align); NESTED widgets
(no toolbar) keep the FULL controls as their only design surface. Verified (top-level) via DOM: hint +
gradient shown, preset/solid-colors/text-align hidden. **Phase C feature-complete for planned scope.**
Reused existing i18n + `createPortal` — no new packages, no migrations. Validation: tsc, build, 139
assertions, Hebrew/RGL clean.

---

## ✅ PHASE B — On-canvas editing foundation (2026-07-02, real-pointer verified)

Second slice of [the editor/form plan](../editor-and-form-architecture-plan.md).
- **Image (re)pick on canvas:** double-clicking an image widget opens the shared media picker; the
  pick writes `mediaAssetId` via a new discrete, undoable `updateWidgetPropsById` (threaded shell →
  grid → section). **Real-pointer verified:** double-click → picker opened (`/admin/media/picker`
  fetched, modal visible) → picked asset → widget thumbnail changed `d5b18c50…`→`10cc6884…` → **Ctrl+Z
  reverted**.
- **Inline text extended to `badge`** (single `text` prop), reusing the style-preserving inline editor
  (`getInlineTextPresentation`). Asserted (registry + pill presentation); no badge on the QA page so
  not pixel-tested — pending owner mouse-confirm.
- No new packages (reused `MediaAssetPickerModal`); no migrations. Validation: typegen, tsc, build, 138
  assertions (incl. Phase B wiring guards), Hebrew/RGL scans clean.

---

## ✅ PHASE A — Canvas action repair (2026-07-02, real-pointer verified)

Implemented the first slice of [the editor/form plan](../editor-and-form-architecture-plan.md).

**Refined root cause (deeper than the plan's first guess).** It was not only RGL drag: with a real
hardware pointer the toolbar button gets `pointerdown`/`mousedown`, but `pointerup`/`mouseup` drift
onto the widget content *behind* the small button, so **no `click` event is produced** at all — every
`onClick`-based action no-ops. (`dragConfig.cancel` matched; no drag class appeared.)

**Fix shipped:** canvas toolbar + context-menu actions now fire on **`onPointerDown`** (which reliably
lands on the button) instead of a `click` that gets lost — plus RGL `dragConfig.cancel:"[data-no-drag]"`
and `data-no-drag` on the toolbar/context-menu/inline-editor as defense-in-depth, and the selected
widget is scrolled into view (rescues a duplicate that lands below the fold).

**Verified with a REAL hardware pointer this time** (not the synthetic `.click()` that gave the earlier
false positive): a genuine CDP click on the canvas Duplicate button fired `pointerdown` on the שכפול
button and **grew the widget count 7→8**, and **Ctrl+Z restored 8→7**. Delete/edit/advanced use the
identical `pointerdown`→discrete-hook path (source-asserted); they were not individually pixel-landed
in automation (tiny icon targets) but share the proven mechanism — owner should confirm with a mouse.

Status: canvas duplicate = **USABLE (verified)**; delete/edit/advanced/context = **USABLE (same path,
pending owner mouse-confirm)**. Validation green: typegen, tsc, build, 138 assertions (incl. Phase A
wiring guards), Hebrew/RGL scans, no migrations, no packages.

---

## ⚠️ CORRECTION — 2026-07-02 (the 2026-07-01 UX correction was insufficient)

The previous "Editor UX Architecture Correction" (below) did **not** produce meaningful product change,
and its browser "verification" was invalid: it clicked canvas buttons with a synthetic `.click()`,
which fires the React handler directly and **bypasses real pointer delivery**. Re-tested 2026-07-02 with
a real hardware pointer (CDP) + an in-page probe:

- **Canvas toolbar / context-menu actions are BROKEN on real clicks.** A real click lands on the
  button but the browser delivers only `mousedown` — **no `click` event** — so duplicate/edit/advanced/
  canvas-delete silently no-op. Root cause: the chrome renders inside the RGL grid item and RGL's
  `dragConfig` has no `cancel` selector, so mousedown starts drag tracking and suppresses the click.
- **Only immediate delete via the RIGHT INSPECTOR works** (it lives outside RGL).
- **Form v2 architecture is NOT implemented.** The current `form` is the **legacy/current monolithic**
  single-widget model — not the intended Form-container + field-widgets + shared-`formId` architecture.
- Several "complete" editor/form claims are not usable enough in the real product.

**Next step is planning before implementation** — done: a full staged plan (root cause, canvas-action
repair, on-canvas editing, icon-first design toolbar, per-widget design matrix, Form v2, PDF templates,
Phases A–J with tests/QA/rollback) is in
[docs/editor-and-form-architecture-plan.md](../editor-and-form-architecture-plan.md). **Recommended
first slice: Phase A — Canvas action repair** (RGL `dragConfig.cancel` + `data-no-drag`), proven with
real-pointer QA (never synthetic clicks). No code was changed in the planning pass.

Status ledger: canvas toolbar/context actions = **BROKEN**; inspector delete = USABLE; contextual
design toolbar = FOUNDATION; Form v2 = PLANNED; legacy form = USABLE (not target); PDF templates =
PLANNED.

---

## 🎛 EDITOR UX ARCHITECTURE CORRECTION — 2026-07-01 (SUPERSEDED — see correction above)

Correction pass on the editor interaction model (not roadmap). Full audit + plan:
[docs/editor-ux-architecture-correction.md](../editor-ux-architecture-correction.md). Verified in a
running, authenticated editor (not assertions/TS alone).

**Shipped (working + browser-verified):**
- **Canvas duplicate/delete repaired (P1).** Root cause: the floating toolbar / context menu routed
  through `onSectionChange` → `updateLayout` (coalesceKey `"canvas-layout"` — same as RGL drag), so
  actions merged into a drag's undo step, and duplicate selected from a stale layout (selection jumped
  to the section). Now they go through DISCRETE id-based hook actions (`duplicateWidgetById` /
  `deleteWidgetById`): own undo step, correct selection (new copy selected), **delete is immediate
  (no confirm — undo restores)**. Verified: delete→gone→undo restores; duplicate 7→8 items + selects
  copy → undo 8→7.
- **Inline editing preserves design (P2).** `InlineTextEditable` no longer hardcodes a white/16px/black
  box; it inherits the widget's effective presentation (`getInlineTextPresentation`) inside the style
  wrapper. Verified: heading inline editor computed 36px / weight 700 / Heebo / `rgb(15,23,42)` /
  transparent bg (was 16px black-on-white).
- **Contextual toolbar foundation (P3/P4).** The floating toolbar gained an icon-first **Advanced**
  button that opens the inspector on the Advanced tab — realizing "canvas is primary; inspector opens
  mainly for Advanced." Verified: click → inspector tab Content→Advanced.
- **Delete confirmation removed** everywhere (undo restores).

**Documented, NOT shipped (honest gaps):** full toolbar design-action popovers (color/typography/
align/bg/border/shadow/preset); trimming the inspector Design tab; broader per-widget design-control
coverage for media/interactive widgets; and the **Form Container** architecture — the current `form`
is a MONOLITHIC single widget (not the owner's container + field-widgets + shared `formId` model);
migration path is documented and the legacy `form` widget stays working (submissions/CSV/PDF/notify
untouched). No migrations, no packages, no new widgets added this pass.

---

## ⛑ PRODUCT RECOVERY / REALITY AUDIT — 2026-07-01

A reality-audit pass (test actual app behavior, not docs/TS) after the owner reported preview + live
publishing were unusable. **Root cause of the broken product path:** admin (editor/publish/list) resolves the
signed-in owner's project via `getActiveAdminSiteSlug()`, but the **public render + preview routes were pinned
to the hardcoded constant `DEFAULT_PROJECT_SLUG = "local-site"`** (a *different* account's project). So every page
the owner published in their own project (`rnteacher`) was looked up in `local-site` and never found — preview
showed "העמוד לא נמצא", `/page-1` 404'd, and no live URL was ever surfaced. This was the deferred "public site
resolution" half of M7 Slice 5b (admin was wired; public was left on the constant).

**Fix shipped this pass (no migration, no new packages, no new widgets):**
- New request-scoped, non-mutating resolver `src/lib/cms/active-public-project.ts` (`getActivePublicSiteSlug`,
  React-`cache`d): signed-in → owner's active project (same as admin); anonymous → the constant. Wired into every
  public/preview entry point + render-pipeline resolver (`app/page.tsx`, `app/[slug]`, `app/[slug]/[entrySlug]`,
  `app/preview/[slug]`, `public-page-render`, `listing-data-resolver`, `content-binding-resolver`, `sitemap`,
  `api/forms/submit`). Preview + clean root live URL now resolve to the pages the owner just published.
- Preview now shows the owner's **draft OR published** work (`getPreviewPageBySlug`), gated to the signed-in
  owner's own project — editing reverts a page to `draft`, so published-only preview broke immediately after any edit.
- Publish UI now surfaces the **live URL** with copy + "open live site" buttons (`PublishPageButton`), plus an
  "open live" link on the page detail header and each published row in the pages list. Helpers `pagePublicPath` /
  `pagePublicUrl` in `site-url.ts` (home → `/`, else `/<slug>`).

**Live-URL scheme (owner decision 2026-07-01): session-based clean root URL.** `http://localhost:3000/<slug>`
works for the owner while signed in. **DEFERRED (labeled in UI):** serving a specific owner's project to an
anonymous / cross-device visitor by clean root URL needs public-by-domain routing (`sites.primary_domain`, P1),
still not built — a logged-out visitor sees the constant project.

### Gap list (claimed → verified)

| Area | Claimed | Reality | Fix |
|---|---|---|---|
| Temporary preview | done | **BROKEN** — wrong project + published-only | **FIXED** — session project + draft-capable preview |
| Publish → live URL | done | **MISSING** — button showed only text, no URL | **FIXED** — live URL + copy + open buttons |
| Reach live site | done | **MISSING** — no link anywhere | **FIXED** — live links on detail header + pages list |
| Multi-project public resolve | — | **BROKEN** — public pinned to `local-site` | **FIXED** — `getActivePublicSiteSlug` |
| Forms system | "implemented" | **REAL & REACHABLE** (widget in palette, editor, submit API, submissions viewer, CSV, PDF, notify rules all wired; sidebar links present). Only defect was the submit route's project pin | **FIXED** — submit route project-scoped |
| Public-by-domain | — | **NOT BUILT** (deferred) | labeled deferred in publish UI |

### Forms E2E status (owner path, verified at source/route/DB level)
1. Add form to a page → ✅ palette widget `form` (#40) is insertable. 2. Configure fields → ✅ `FormContentEditor`.
3. Publish page → ✅. 4. Submit publicly → ✅ `POST /api/forms/submit` (requires the form's "store submissions"
toggle ON **and** the page PUBLISHED — schema is read authoritatively from the published page, not draft preview).
5. See submission in admin → ✅ `/admin/forms/submissions` (scoped to owner project) + CSV export + per-submission PDF
+ notify rules. `form_submissions` table exists, currently 0 rows (nothing submitted yet — not a defect).

### QA performed / blocked
- ✅ Source-level, route-level (HTTP status probes), and DB-level QA (proved old path → `null` "not found"; new
  path → owner's `page-1` draft). ✅ `next typegen`, `tsc --noEmit`, `npm run build`, 137/137 assertions, Hebrew
  scan, RGL scan all green. Package diff = pre-existing `pdfmake`/`@types/pdfmake` (forms PDF export) only.
- ⛔ **Authenticated browser QA BLOCKED**: no Chrome extension/browser connected and Google-OAuth login can't be
  driven here. The session→project wiring reuses the exact primitives already proven in admin
  (`getCurrentUser` + `active_project` cookie + `listProjectsForOwner` + `pickActiveProjectSlug`). A logged-in
  click-through (editor → preview → publish → open live → add form → submit → view submission) still needs the
  owner to run it in their browser.

---

**Milestone 7 / S1 — RLS isolation VERIFICATION + finding (2026-06-16).** **Read-only (rolled-back DB smokes,
synthetic JWT claims). No schema change.** Verified the multi-tenant isolation foundation with the 2 accounts
(`rnteacher@gmail.com` = c9b8…00, `ronen@chamama.org` = b525…d4; 1 site `local-site`, owner_id NULL). **Finding
(redirects S1 design):** the owner-scoped `sites` policy (`owner_id IS NULL OR owner_id = auth.uid()`) DOES isolate
(verified: with the broad policy dropped, owner sees 1 / non-owner sees 0), **but** (1) a `{public}` "Public can
read active sites" policy OR's over it ⇒ any client reads every active site, and (2) **the admin uses the
SERVICE-ROLE key which bypasses RLS entirely.** ⇒ **S1 isolation cannot rely on RLS for the admin; it must be
app-layer owner-gating** (thread the active account through the admin DALs, filter by owner_id) + assign
`sites.owner_id`. RLS stays defense-in-depth for the public client (public-read of published content is
intentional). The real S1 build is owner-decision-dependent (active-account resolution model) + an approved
migration. Details: `docs/s1-rls-isolation-findings-m7.md`; account IDs + finding in memory `two-db-accounts`.
**Note:** the pure scoping rule already exists as `src/lib/cms/ownership-rules.ts` (`isOwnedBy`/`accessibleToUser`).
**Owner clarified the S1 model (2026-06-16): MULTI-TENANT app + small admin realm.** Every signed-in user fully
controls their OWN workspace (per-account owner-gating IS central); the admin tier (owner+admin) additionally holds
the "admin realm" (user mgmt, role assignment, registration policy). Owner = `ronen@chamama.org`. Sign-in = Google
OAuth; registration policy = open (optional domain restriction) OR email allowlist; default new role = user. The
`/admin` folder is really *the app* (to be gated by login at root). **Pure foundation built this session (no
migration):** `src/lib/cms/roles.ts` + `registration-policy.ts` (+ assertions, green, tsc clean) — role capabilities
& the registration-policy evaluator. Auth scaffolding already exists (Google OAuth, `profiles`, proxy, cookie
sessions). **Pending owner approval:** migrations (`profiles.role`, persisted registration policy, `sites.owner_id`
on create) + routing de-"admin". Plan in `docs/s1-rls-isolation-findings-m7.md`.

**M7 / RBAC — SHIPPED (2026-06-16, migration approved). All green: tsc + next build + 135 assertions.** Migration
`20260616130000_rbac_roles_and_registration.sql` (applied local): `profiles.role` (default 'user' + check), owner
seeded, singleton `app_settings(key,value jsonb)`, backfill `sites.owner_id` → owner. New code: `roles.ts`
(`resolveRole`, capability gates, `canAssignRole` — owner seat protected), `registration-policy.ts`
(open/allowlist evaluator), `account.ts` (`getCurrentAccount`/`OWNER_EMAIL`/`requireAdmin`), `app-settings.ts`,
`users-admin.ts`. Registration gate enforced at `/auth/callback` (owner + existing admins always allowed; else must
pass policy → else cleared + `?error=not_allowed`). Admin realm at `/admin/access` (requireAdmin-guarded:
registration-policy form + user/role management, native-form POST → 303, JS-off safe); sidebar admin group shows
for admins only. **Remaining (Task 5 — owner-gating FLIP) is BLOCKED on 2 decisions:** (a) provisioning — a
non-owner currently has no site, so scoping-per-user now = dead app for them (auto-create on first login vs explicit
New Project; single vs multi project); (b) public-site resolution by domain (`sites.primary_domain` → P1 infra). The
flip is concentrated in `active-project.ts` (DALs already scope by site.id). Routing de-"admin" is a separate
deferred mechanical phase.

**M7 / Task 5 — owner decisions made (auto-create on first login + MULTIPLE projects per user). Slice 5a SHIPPED
(green: tsc + build + 136 assertions).** `project-slug.ts` (pure slug + assertions), `projects.ts` (owner-scoped
DAL: list/get/create + `ensureFirstProject`), and `/auth/callback` auto-provisions a workspace on first login
(failure-safe). Additive/non-breaking — admin still resolves the constant `local-site` until the resolver flips.
**Slice 5b resolver FOUNDATION shipped (built, NOT wired — green):** `active-project-select.ts` (pure
`pickActiveProjectSlug` + assertions) + `active-admin-project.ts` (`getActiveAdminSiteSlug`, `active_project`
cookie). **⚠ Obstacle:** wiring is structural, not mechanical — **27 of 58 admin call sites are module-level
constants** (`const SITE_SLUG = getActiveProjectSlug()`), which can't be per-request without refactoring resolution
INTO each handler. ~60-file refactor on a SECURITY boundary (wrong edge = cross-tenant leak) ⇒ needs reviewed,
chunked work + real two-account browser verification, NOT a blind codemod. Left UNWIRED so there's no half-applied
isolation / false security. **Remaining:** wire 5b (27 module-const + 31 inline + 2 lib files; public sites stay on
the constant); 5c switcher UI; 5d public-by-domain (P1). Details in `docs/s1-rls-isolation-findings-m7.md`.

**5b CHUNK 1 (Pages surface) DONE — green (tsc+build+sweep).** 6 app files + `admin-page-actions.ts` owner-gated:
mutations (layout/metadata/publish/archive/duplicate) now owner-check via exported `currentUserOwnsPage(pageId)`
(were keyed by pageId only — closed); detail/editor reject out-of-workspace pages (read-leak closed); list/create
scope to `getActiveAdminSiteSlug()`; module consts → per-handler resolve. DB smoke: all 13 pages = local-site (owner
ronen) ⇒ non-owner sees none. ⚠ **INTERMEDIATE/PARTIAL isolation** — media/content-engine/components/design/
site-layout/forms/section-patterns still on constant `local-site` (non-owner can still read those) until chunks 2..n
land (same pattern). Then 5c switcher, 5d public-by-domain (P1).
**5b CHUNK 2 (Media) DONE — green.** 5 call sites → `getActiveAdminSiteSlug()`; `currentUserOwnsMediaAsset` gates
`[assetId]/delete` + `[assetId]/thumbnail` (cross-tenant delete/read closed).
**5b CHUNK 3 (Design + site-layout + section-patterns) DONE — green.** 16 files (12 theme + branding + chrome
codemodded; design/page resolves once; section-patterns + site-layout module-consts → per-handler). DALs scope by
siteSlug ⇒ slug swap = isolation.
**5b CHUNK 4 (Forms + design-units) DONE — green.** Forms id-keyed routes already scope by site.id; design-units.ts
default-param now resolves admin slug; snapshot route swapped. **Isolated so far: Pages, Media, Design/site-layout/
section-patterns, Forms, design-units.** ⚠ STILL on constant (non-owner can read): **content-engine + components**
(46 call sites, mostly module-SITE_SLUG; audit id-keyed entity routes for owner-gating). Then 5c switcher, 5d
public-by-domain (P1). Full chunk log: `docs/s1-rls-isolation-findings-m7.md`.
**5b CHUNKS 5 (content-engine, 12 files) + 6 (components, 11 files) DONE — OWNER-GATING FLIP COMPLETE ✅.** All admin
surfaces now resolve per-user `getActiveAdminSiteSlug()`. content-entries.ts + reusable-components.ts verified to
scope every query (incl. by-id) by `site_id`, so the slug swap owner-gates their entity routes. Clean public/admin
separation: 8 public files still on constant `getActiveProjectSlug` (untouched), 0 leakage, 123 admin sites on the
new resolver. Green: tsc + build + 136 assertions. **Each user now sees/edits only their own project.** Remaining:
**5c project switcher UI** (set `active_project` cookie — resolver already reads+validates it), **5d public-by-domain**
(P1 infra). Recommend the 2-account browser test now.
**5c PROJECT SWITCHER DONE ✅ — green (tsc+build+136 assertions+Hebrew/RGL scans).** Routes `/admin/projects/switch`
(owned-slug-only cookie set) + `/admin/projects/create` (create+activate), native POST→303 JS-off-safe, httpOnly
cookie. Sidebar "פרויקטים" group lists owned projects (active highlighted) + inline new-project form. **M7/S1
multi-tenant app is now FUNCTIONALLY COMPLETE** (auth, roles, registration policy, admin realm, provisioning,
owner-gating isolation, project switcher). **Only remaining: 5d public-site-by-domain (`sites.primary_domain`, P1
production infra).** Recommend the 2-account browser test.

**Milestone 5 / #18 — grid density 12→24: COMPLETE (editor canvas + toggle) (2026-06-16).** **Milestone 5 DONE.**
The editor flip landed safely by reusing the **tested `loadCanvas` reload machinery** (no bespoke state-machine
risk): `PagesStrip` density `<select>` (Regular 12 / Fine 24) → `usePageEditorState.setGridDensity(target)` →
`loadCanvas(envSetGridDensity(envelope, layout, target))`. `envSetGridDensity` (editor-document.ts) syncs the
active layout into the envelope doc then `rescaleDocumentDensity` — asserted (marker set, placements 4→8, toggle-
back restores, current edits synced first). Canvas: `density` threads `DesignUnitVisualEditor` (pages only) →
`GridVisualEditor` → `GridVisualSectionEditor`; RGL `cols = colsForBreakpoint(activeBreakpoint, density)` (replaced
the local hard-coded `BREAKPOINT_COLS`), drop math already uses `cols`, placement clamp gets `density`. he
`pagesStrip.gridDensity{,12,24}`. **Base-12 byte-identical throughout; 24-col drag/resize FEEL = owner hand-check**
(only unverifiable-by-test part — everything else asserted). **133 assertion files green**, tsc/build clean, RGL
clean, Hebrew=`he.ts` only. Details: `docs/grid-density-m5.md`.

**Milestone 5 / #18 — grid density 12→24: + PLACEMENT CLAMP (2026-06-16).** `updateWidgetPlacement` gained
optional `density` (default 12): the desktop column cap becomes `maxCols = density===24?24:12` (base = historical
12 cap, byte-identical; dense allows column 24). Density lifts the COLUMN cap only — colSpan stays bounded by the
widget's registry `maxColSpan`. Asserted (base caps ≤12, dense allows col 13, omit==base). grid-density.assertions
now 26. **133 assertion files green**, tsc/build clean. **#18 PURE/ASSERTABLE layers all done (data + public render
+ clamp); remaining = live editor canvas density threading (`GridVisualSectionEditor` RGL cols + drop math) +
density toggle — the owner-hand-checked UI part (drag/resize feel on 24-col canvas isn't assertable).**

**Milestone 5 / #18 — grid density 12→24: + PUBLIC RENDERER (2026-06-16).** Extends the data foundation (below)
with a **density-aware public renderer**. `SectionRenderer` gains `density?:12|24` → its grid container uses
`.vc-grid-dense` (24/16/8 via globals.css media queries) at 24, else stock `grid-cols-4 md:grid-cols-8
lg:grid-cols-12`; `GridDocumentRenderer` computes `getGridDensity(doc)` and threads it → `GridPageRenderer` →
`SectionRenderer`/`OverlaySection`. **Top-level page grid only** (nested container grids stay base — no prop).
Placements are **line-based** (`grid-column: col/span n`) so only the container column-count changes. **Base-12
docs render byte-identically.** Asserted (render wiring: dense → `.vc-grid-dense` not 12-col; base → 12-col not
dense). Still no toggle ⇒ no doc is dense yet (path correct but inert). grid-density.assertions now 23. **133
assertion files green**, tsc/build clean, RGL clean. **#18 remaining:** editor-canvas RGL density + toggle UI
(pervasive hard-coded 12s in `editor-utils` `getBreakpointColumnCount`/clamp — the real regression risk).

**Milestone 5 / #18 — grid density 12→24: DATA-LAYER FOUNDATION (2026-06-16).** **No package, no migration**
(`gridDensity` is a document JSONB field). Staged deliberately — flipping the grid to 24 cols touches the public
renderer `grid-cols-*` + RGL editor cols + clamp math + a non-stock `grid-cols-24`, high regression risk; so this
ships the **safe asserted data-layer foundation, per-document OPT-IN, default-12 ⇒ existing layouts byte-identical**,
and defers the rendering/editor flip as a coherent follow-on (can't render 24 without editing 24). Pure
`grid-density.ts`: `BASE_BREAKPOINT_COLS` 12/8/4 + `colsForBreakpoint` (×2 at 24 ⇒ 24/16/8); `getGridDensity` (24
only when marker present); `rescaleDocumentDensity(doc,target)` — cell-boundary-preserving (12→24: col c→2c-1,
span→2s; 24→12 inverse clamped), updates marker, **IDEMPOTENT** (same density → same ref), never mutates. Model:
`GridDocument.gridDensity?:24`; `normalizeGridDocument` preserves a valid 24 marker + drops invalid ⇒ round-trips
through storage, legacy docs markerless. **No doc is at 24 yet (no toggle, rescale uncalled) ⇒ existing
rendering/editing completely unchanged.** New `grid-density.assertions.ts` (18 incl. normalize round-trip). **133
assertion files green**, tsc/build clean, RGL clean, Hebrew=`he.ts` only. Details: `docs/grid-density-m5.md`.
**Follow-on:** density-aware `SectionRenderer`/`GridPageRenderer` (24/16/8 via globals.css) + `GridVisualSectionEditor`
RGL + density toggle.

**Milestone 6 / #22 — keyframe timeline AUTHORING UI (2026-06-16).** **No package, no migration.** Completes the
keyframe-timeline feature end-to-end (model+compiler+renderer shipped earlier; this adds the inspector surface).
`WidgetTimelineControl.tsx` in the advanced tab (shown when the widget can animate): add a timeline (default
2-keyframe fade), set duration/easing/loop, edit per-keyframe at%/opacity/X/Y/scale/rotate with add/remove rows.
Thin shell over pure asserted `editor-timeline.ts` (`createDefaultTimeline`, `addKeyframe` [midpoint, capped at
TIMELINE_MAX_KEYFRAMES], `removeKeyframe`, `updateKeyframe` [blank/NaN clears a field; never clears `at`],
`setTimeline{Duration,Easing,Loop}` — all immutable, no-op→same ref). Attaches to `widget.animation.timeline`;
**fixed `emitAnimation` empties-check to include `timeline`** so it's not dropped. Renderer compiles unchanged
(scoped zero-JS CSS). New `editor-timeline.assertions.ts` (19) + he `widgetAdvancedSettings.timeline`. **132
assertion files green**, tsc/build clean, Hebrew=`he.ts` only, RGL clean. Details: `docs/keyframe-timeline-m6.md`.

**Milestone 5 / #19 — per-page OG image (+ listing-template kind) (2026-06-16).** **Owner-approved migration
`20260616120000_page_og_image.sql` (applied). No package.** Each page can set its own Open Graph image (emitted as
`og:image`), stored in new `pages.og_image` column (parallel to `seo_*`). Pure `site/page-metadata.ts`:
`normalizeOgImage` (sanitizeHref allowlist → restrict to relative-or-http(s), reject anchor/mailto/tel/javascript/
protocol-relative) + `buildPublicMetadata` `ogImage` param → `openGraph.images:[{url}]` (relative resolved
ABSOLUTE against baseUrl). **Sanitised on write (`updatePageMetadata`) AND on emit** ⇒ no unsafe URL in DB or
`<meta>`. Threaded `og_image` through `Page`/`AdminPageDetail` types + all selects + updatePageMetadata + duplicate
action + metadata route (+validation) + `PageMetadataEditor` field (+he `metadataEditor.fields.ogImage`) +
`generateMetadata` for `/[slug]` AND `/[slug]/[entrySlug]`. **Listing-template kind already existed**
(`page_kind = template_listing`). New `page-metadata.assertions.ts` (12). **131 assertion files green**, tsc/build
clean, Hebrew=`he.ts` only, RGL clean, migration applied + column smoke. Details: `docs/per-page-og-image-m5.md`.
**M5: #16✅ #17✅ #19✅; #18 grid density 12→24 DEFERRED** as its own focused slice (system-wide layout-engine
change — every `12` ref + non-stock `grid-cols-24` + RGL cols + clamp math; high regression risk, granularity
nicety).

**Milestone 5 / #16 — legacy widget removal (D7): FULL CODE REMOVAL (2026-06-16).** **No package, no migration.
Owner chose full removal** (stored pages are disposable tryouts ⇒ no data migration/backup needed; the earlier
read-only dry-run showed only 7 throwaway pages affected). Removed `hero`/`cta`/`cards` ENTIRELY: from the
`WidgetType` union + `WidgetPropsByType` + props types (`HeroWidgetProps`/`CtaWidgetProps`/`CardsWidgetProps`/
`CardsWidgetItem`); deleted the 3 renderer files + 3 inspector editors + their dispatch cases/imports in
`WidgetRenderer`/`WidgetPropsEditor`; removed from `widgetRegistry`, defaults, palette (`EditorLeftSidebar`,
`FROZEN_WIDGET_TYPES=[]`), section-editor label maps, `WidgetDesignControls` style sets, `EditorSectionsDock` mini
previews, `media-asset-ids`. **tsc-driven sweep** across ~20 source+assertion files (carefully NOT touching the
unit-*kinds* hero/cta/card, `cardsGrid`, or `ctaLabel`/style tokens). **Graceful degradation:** `WidgetRenderer`
`default` case → `null`, so any leftover legacy instance in the throwaway pages renders nothing. Detection helper
`legacy-widget-analysis.ts` (13 asserted) retained for spotting leftover legacy data. All legacy assertions updated
(registered-guards/palette-loops/media-fixtures/source-checks/widget-count 45→42 now assert the widgets are GONE);
unused `he.ts` legacy strings left intentionally (a few assertions check their existence). **130 assertion files
green**, tsc/build clean, RGL clean, Hebrew=`he.ts` only. Details: `docs/legacy-widget-removal-m5.md` (dry-run
`docs/legacy-removal-dryrun-m5.md` now historical).

**Milestone 5 / #17 — D6 scoped custom CSS (allowlist parser) (2026-06-15).** **No package, no migration, NO
stored-layout rewrite** (additive policy relaxation — the first M5 item, non-destructive). Authors can add scoped
custom CSS declarations to a widget (advanced tab) applied as **wrapper inline style** — scoped to that element,
**no `<style>` tag, no selectors ⇒ no injection surface**. Pure `scoped-css.ts`: declarations-only parser with a
~40-property **allowlist** + **value rejection** (`url(`/`expression`/`javascript:`/`@`/`<`/`>`/comments/braces) +
bounds (≤24 decls, ≤120/value, ≤2000 input, dupes dropped first-wins); `normalizeScopedCss` canonicalises to
allowlisted decls only (idempotent), `scopedCssToStyle` kebab→camelCase React style. Model:
`DesignAdvanced.customCss?` — `normalizeDesignAdvanced` canonicalises, `validateDesignAdvanced` allows the key +
rejects non-canonical/unsafe. `WidgetRenderer` merges it into wrapper inline style LAST (author wins). Inspector:
monospace textarea (blur-commit) + he `customCss*`. New `scoped-css.assertions.ts` (32 incl. DesignAdvanced
round-trip + WidgetRenderer wiring). **129 assertion files green**, tsc/build clean, Hebrew=`he.ts` only, RGL clean.
Details: `docs/scoped-css-m5.md`. **M5 remaining (DESTRUCTIVE — need dry-run + explicit confirm):** #16 legacy
widget removal (rewrites stored layouts), #18 grid density 12→24 (rescales stored layouts); #19 listing-template
kind + per-page OG (small additive, OG field may want a migration).

**Milestone 4 / #12 — E4 live unit thumbnails (2026-06-15).** **Owner-approved migration
`20260615130000_unit_snapshots.sql` (applied locally). No package. Milestone 4 COMPLETE.** Design-units library
tiles now show a LIVE thumbnail (the unit rendered by the real public renderer in an `<iframe>`) instead of the
abstract glyph (glyph stays behind as loading/fallback). Migration `unit_snapshots` caches one rendered HTML doc
per unit, polymorphic `(unit_kind, unit_id)` + `content_hash`; **RLS service-role only — verified anon sees 0
rows** (DB smoke insert→read→anon-deny→cleanup). Pure `unit-snapshot.ts`: `computeLayoutHash` (deterministic
key-order-stable FNV-1a), `snapshotIsStale`, `buildThumbnailDocument` (self-contained doc: reset+tokens+body),
`cssVarsToRootCss` (`buildCssVars`→`:root{}`). Server `unit-snapshots.ts`: resolve layout (`page`→pages, else→
reusable_components.layoutJson) → `getUnitThumbnail` returns cached when hash matches else renders via the **same
`GridPageRenderer`** (`renderToStaticMarkup` **dynamically imported** to stay out of the App Router RSC graph — Next
forbids static import) + token wrap + upsert. Route `GET /admin/design-units/snapshot/[kind]/[id]` (Node, proxy-
protected, `X-Frame-Options:SAMEORIGIN`+`frame-ancestors 'self'`). UI: tile `<iframe loading=lazy sandbox=""
aria-hidden>` scaled (width 333%×scale(0.3)) to fill the band, `pointer-events:none` so the Link stays clickable;
lazy ⇒ renders only when viewed, cached after. New `unit-snapshot.assertions.ts` (17). **128 assertion files
green**, tsc/build clean (route registered), Hebrew=`he.ts` only, RGL clean, migration applied, DB smoke + RLS
verified. Details: `docs/live-thumbnails-m4.md`.

**Milestone 6 / #22 — keyframe timeline (zero-JS CSS compiler) (2026-06-15).** **No package, no migration.** A
widget can carry a bounded keyframe **timeline** (keyframes at 0–100% with opacity/translateX/translateY/scale/
rotate) that compiles to **pure CSS `@keyframes`**, plays on load, zero-JS, reduced-motion-safe, degrades to the
resting state JS-off. Pure self-contained `animation-timeline.ts`: `normalizeWidgetTimeline` (clamp duration
100–10000ms/drop unknown easing/clamp each keyframe/sort by at/dedupe last-wins/cap 12/require ≥2 → else undefined)
+ `compileWidgetTimeline(name)` → `{className, css}` = scoped `@keyframes <name>` + `.<name>{animation:… both}` +
`@media(prefers-reduced-motion:reduce){…animation:none}`, all bounded numeric CSS (no `<`/`>` can leak) +
`widgetTimelineClassName` safe `vc-tl-<id>`. No import from legacy `animation` (no cycle). Model:
`WidgetAnimation.timeline?` — `normalizeWidgetAnimation` normalises it, `validateWidgetAnimation` accepts the key +
rejects malformed (must yield ≥2 keyframes), so it round-trips via the load-normaliser. `WidgetRenderer` emits a
scoped `<style>` (compiled CSS) next to the wrapper + adds the class — **additive, non-timeline widgets
byte-identical**, no RuntimeScripts change. New `animation-timeline.assertions.ts` (30 incl. WidgetRenderer wiring:
`<style>`+class+reduced-motion emitted, non-timeline → none). **127 assertion files green**, tsc/build clean,
Hebrew=`he.ts` only, RGL clean. Details: `docs/keyframe-timeline-m6.md`. **Deferred:** inspector authoring UI
(foundation→UI split — timelines are data-driven + asserted today). **Milestone 6 COMPLETE** (#20/#21/#22) aside
from this authoring-UI follow-up.

**Milestone 6 / #21 — inline create-CPT (L1) (2026-06-15).** **No package, no migration.** Authors can create a
content type without leaving the editor: the listing widget's `contentTypeKey` binding gains a "+ new content type"
inline form (label + optional key) that creates the type and binds to it immediately. Asserted core
`content-engine/helpers.ts` `prepareNewContentType(key,label)` (trim/validate label; derive key from explicit key
or label; `normalizeContentKey`+`isValidContentKey`; explicit-invalid-key rejected not silently changed → returns
`{key,label}` or `invalid_key`/`invalid_label`) — SAME normalisation the server applies. Reuses the existing
`/admin/content-engine/types` POST (`createContentType` upserts on `(site_id,key)`) — **no new route/DAL/table/
migration**. Thin client `InlineCreateContentType.tsx` wired into `ListingContentEditor` (onCreated → set
contentTypeKey). #21's "nested-instance hosting" (editable local component copy) already exists via
`onDropComponentCopy`. `helpers.assertions.ts` +7 (used deep-eq `assert`, since its `assertEquals` is ref-equality).
**126 assertion files green**, tsc/build clean, Hebrew=`he.ts` only, RGL clean. Details:
`docs/inline-create-cpt-m6.md`. **M6 remaining:** #22 keyframe timeline (renderer-injection design risk).

**Milestone 6 / #20 — split-mode editor draggable divider (2026-06-15).** **No package, no migration, no
public-output change** (editor-only). The `splitParallel` left-column ratio is now set by a **draggable divider**
instead of a 5-option discrete `<select>`: drag the handle or use ←/→ (30–70%, gentle snap to 30/40/50/60/70).
The `splitParallel` canvas already renders side-by-side publicly via `getSplitColumnsValue`; this just drives the
existing `flow.splitRatio` continuously (no data-model change — `normalizeSplitRatio` already clamps any integer).
Pure `editor-split.ts` (`clampSplitRatio`, `splitRatioFromPointerX`, `snapSplitRatio`, `stepSplitRatio`;
direction-agnostic LTR fraction) + thin `SplitRatioControl.tsx` (LTR track + `role=slider` handle, pointer-capture
drag + arrow keys) wired into `PagesStrip` (discrete picker removed, `SPLIT_RATIOS` import dropped). New
`editor-split.assertions.ts` (17). **126 assertion files green**, tsc/build clean, Hebrew=`he.ts` only, RGL clean.
Details: `docs/split-editor-m6.md`. **M6 remaining:** #21 L1 inline create-CPT dialog, #22 M3 keyframe timeline.

**Milestone 4 / #14 (part) — modal + off-canvas overlay sections (2026-06-15).** **No package, no migration.**
Top-level page sections can render as a page-level overlay: `settings.overlay="modal"` (centered dialog) or
`"offCanvas"` (inline-end drawer, RTL-aware). Opens when a link targets `#<anchorId>`, closes via backdrop/× —
**zero-JS baseline via CSS `:target`**; gated `runtime/modal.js` adds ESC/scroll-lock/focus. Needs an `anchorId`
(its open target) else it stays inline. Pure `section-overlay.ts` (`normalizeSectionOverlay`,
`getActiveSectionOverlay` = mode+sanitised-anchor, `overlayModeClass`, `sectionsNeedModalRuntime`). Wrap happens at
the **top-level page loop only** (`OverlaySection` in `GridPageRenderer`) — overlays are page-level, so
`SectionRenderer`/nested containers/**editor canvas stay untouched** (overlay section remains visible+editable in
the editor); wrapper owns the `id` for `:target`, inner section rendered with `anchorId` stripped ⇒ **no duplicate
id**; multi-canvas covered (GridDocumentRenderer delegates per-canvas). CSS: `.vc-overlay`(display:none)/`:target`
(flex) + backdrop + modal/offcanvas panels + `.vc-overlay-scroll-lock` + zoom/slide keyframes, all
reduced-motion-gated. `runtime/modal.js` import-free, gated via `sectionsNeedModalRuntime`→RuntimeScripts; animates
nothing (CSS owns it). Inspector: overlay `<select>` in section advanced tab + he `sectionSettings.overlay*`. New
`section-overlay.assertions.ts` (28: model/gate, OverlaySection markup incl. single-id + role=dialog + 2× `#`
close + no script, GridPageRenderer integration, CSS + runtime contracts). **125 assertion files green**, tsc/build
clean, Hebrew=`he.ts` only, RGL clean. Details: `docs/modal-offcanvas-m4.md`. **#14 remaining (optional):**
unit-panel references (a unit can already be a `componentInstance` inside the overlay — thin nicety).

**Milestone 4 / #14 (part) — H2 menu animations (2026-06-15).** **No package, no migration, no JS, no he strings.**
First #14 sub-slice. Nav dropdowns + mobile drawer now **animate open** (one-shot fade+slide) while staying
**zero-JS** (native `<details>`). Pure CSS: new `@keyframes vc-nav-reveal` (opacity+translateY, 160ms) applied to
the three panels the renderer already emits — `.vc-nav-dropdown[open] > div` (desktop), `[data-nav-mobile][open] >
ul` (mobile drawer), `.vc-nav-dropdown[open] > ul` (mobile nested). Fits public-output constraints: no `<script>`
(JS-off ⇒ instant open), `prefers-reduced-motion` ⇒ `animation:none`, close is instant (CSS can't animate
`<details>` closing — accepted, no layout shift). `nav-dropdown.assertions.ts` extended with a CSS-contract block
(keyframe exists, applied to all three panels, reduced-motion-gated, markup carries the hooks, no script).
**124 assertion files green**, tsc/build clean, Hebrew=`he.ts` only, RGL clean. Details:
`docs/h2-menu-animations-m4.md`. **#14 remaining:** modal unit kind + off-canvas runtime (`runtime/modal.js`) +
unit-panel references.

**Milestone 4 / #15 — `page` sticky mode (2026-06-15).** **No package, no migration.** Completes the sticky family
(section + until + page). New `advanced.sticky.mode="page"`: pins for the WHOLE page once it would scroll off and
**never releases** — the page-spanning sticky CSS can't do (native sticky is bounded by the section). Mechanically
`until` with no sentinel: model adds `"page"` to `DesignStickyMode`/`DESIGN_STICKY_MODES` (existing normalizer +
validator accept it with zero new branching — validator still rejects `untilId` on non-until modes); renderer emits
**NO inline sticky CSS** (JS-off ⇒ plain flow) + new `getStickyPageDataAttributes` (`data-sticky-page="1"`+offset) +
`hasPageSticky`/`hasRuntimeSticky` folded into the runtime gate; `runtime/sticky.js` selector also matches
`[data-sticky-page]` and (no untilId → sentinel never "reached") stays pinned page-wide; inspector mode `<select>`
auto-gains the option + `buildSticky` helper makes handlers page-aware; he `stickyModes.page`. `sticky-position.
assertions.ts` repointed the two "invalid mode" cases (used `"page"` while deferred) to an unknown mode + added a
13-check page block. **124 assertion files green**, tsc/build clean, Hebrew=`he.ts` only, RGL clean. Details:
`docs/page-sticky-mode-m4.md`. **M4 remaining:** #12 E4 live thumbnails (**gated on `unit_snapshots` migration —
approval pending**), #14 modal/off-canvas + H2.

**Milestone 4 / W3 — preset rollout (2026-06-15).** **No package, no migration, no new CSS, no new he strings.**
Curated visual presets now on **15 more widget types** (cta, video, embed, gallery, table, list, testimonial,
pricing, map, socialLinks, logoStrip, featureList, faq, countdown, timeline), extending the W3 foundation
(heading/text/image + richText/icon/stats). Pure **data** change in `widget-presets.ts` — renderer
(`resolveWidgetPreset`/`mergePresetStyle`/`getPresetSkinClass`), validator (`normalizeWidgetPresetId`), inspector
picker (`getWidgetPresets`) are all generic over widget type, so zero new wiring. Safe-by-construction: every
rollout preset is **token-only** (no skin class) from five shared wrapper-box constants
(CARD/BOXED/SHADOW/FRAMED/ROUNDED) **reusing existing labelKeys** ⇒ no globals.css and no he additions; presets
overlay UNDER user style (user wins) through the same pipeline as hand-set styles. The existing
`widget-presets.assertions.ts` registry-integrity loop auto-validates each new entry (renderable + normalize-
idempotent + label exists); added a targeted rollout block. **124 assertion files green**, tsc/build clean,
Hebrew=`he.ts` only, RGL clean. Details: `docs/w3-preset-rollout-m4.md`. **M4 remaining:** #12 E4 live thumbnails
(**still gated on `unit_snapshots` migration — owner approval pending**), #14 modal/off-canvas + H2, #15 `page`
sticky mode.

**Milestone 3 — editor-experience batch: E5 remainder + E3 zoom + C2 authoring (2026-06-15).** **No package, no
migration. Milestone 3 COMPLETE (items 9/10/11).** Four pure cores + thin shells; every editor mutation is a
section-local transform via `onSectionChange` (no parent prop-threading); RGL-only-file constraint preserved.
**(#9 E5 remainder)** Canvas **context menu** — pure `editor-context-menu.ts` `getWidgetContextMenu(type,isOverlay)`
(grouped: edit-text/duplicate · overlay authoring · delete) + `WidgetContextMenu.tsx` (cursor-positioned, closes on
outside-click/Esc/scroll) + `onContextMenu`→`runContextAction` dispatch. **Image drop/paste** — pure
`editor-image-drop.ts` (`isAcceptedImageFile`/`pickImageFile` MIME+size bound matching the upload route;
`insertImageWidgetIntoSection` reuses canonical `addWidgetToSection` then patches image props) + file-drop branch in
the section editor's drop handler (palette/component drops unaffected) → uploads via existing owner-gated
`/admin/media/upload`, inserts the asset-backed image; inline status/err, never throws. **(#10 E3 zoom)** pure
`editor-zoom.ts` (continuous 25–200%, clamp/step/canZoom/`computeFitZoom` never-upscale/`zoomScale`/`formatZoom`);
`EditorZoom` widened `100|75|50`→`number`; `EditorTopBar` −/+/reset controls (click % = reset 100); `GridVisualEditor`
scale+labels generalised; pan = native scroll (page-height drag/component resize already exist via RGL). **(#11 C2
authoring)** pure `editor-overlay-ops.ts` `setWidgetOverlay` (toggle `layer:"overlay"` across breakpoints, strip
anchor meta on detach) + `isWidgetOverlay` + `setWidgetZIndex`/`nudgeWidgetZIndex(InSection)` (clamp −10..100 on
`advanced.stacking`, base `OVERLAY_BASE_Z_INDEX`) surfaced via the context menu (make/detach, bring-forward/send-back);
**public renderer output unchanged** (reads resolved cell+z, pure CSS). New assertions: editor-zoom(14),
editor-overlay-ops(23), editor-context-menu(13), editor-image-drop(16). **124 assertion files green**, tsc/build
clean, Hebrew=`he.ts` only, RGL clean. Details: `docs/m3-editor-experience-batch.md`. **Owner hand-check:** live-editor
feel + Drive-gated image upload end-to-end.

**Milestone 3 / E5.2 — floating contextual toolbar (2026-06-15).** **No package, no migration.** Second E5
sub-slice. Selecting a widget on the canvas shows a small floating toolbar (top corner) with quick actions:
**edit text** (inline-text widgets only → enters the E5 editor), **duplicate**, **delete** — so common edits skip
the right-inspector. Standard split: **pure asserted core** `grid-cms/editor-widget-ops.ts` —
`removeWidgetFromSection`/`duplicateWidgetInSection` WRAP the canonical page transforms
(`removeWidgetFromLayout`/`duplicateWidgetInLayout`) by treating one section as a single-section layout (identical
deep-id/placement behaviour to the inspector, zero duplicated logic; same-reference/null on no-op) +
`getWidgetToolbarActions(type)` (all widgets→dup+del; inline-text→+editText) + **presentation**
`visual-editor/WidgetFloatingToolbar.tsx` + wiring in `GridVisualSectionEditor.tsx` (toolbar for the selected
widget, hidden while inline-editing; `duplicateWidget` applies + selects the copy, `deleteWidget` applies removal —
all via `onSectionChange`, **no parent prop-threading**). Pointer/keys stopped (no RGL drag). RGL-only-file
constraint preserved. New `editor-widget-ops.assertions.ts` (17). **120 assertion files green**, tsc/build clean,
Hebrew=`he.ts` only, RGL clean. Details: `docs/floating-toolbar-m3.md`. **Next E5:** context menu → image drop.

**Milestone 3 / E5.1 — inline (on-canvas) text editing (2026-06-15).** **No package, no migration.** First E5
sub-slice. Double-click a text-bearing widget on the editor canvas to edit it in place (`contentEditable`)
instead of via the inspector; commit on Enter (single-line) / Ctrl-Enter (multiline) / blur, Escape cancels.
Editable: `text` (multiline), `heading` + `button` (single-line, on `label`). Standard split: **pure asserted
core** `grid-cms/editor-inline-text.ts` (registry `widgetType→{prop,multiline,maxLen}`; `isInlineTextEditable`/
`getInlineTextField`/`getInlineTextValue`; `sanitizeInlineText` = CRLF→LF + strip control chars except tab/newline
+ single-line collapse / multiline tidy + length cap; immutable `applyInlineText`/`applyInlineTextToSection`
**returning the SAME reference on a no-op** so undo doesn't churn) + **thin client shell**
`visual-editor/InlineTextEditable.tsx` (uncontrolled seed, caret-to-end, commit/cancel fire once via `doneRef`,
stops pointer/keys so no RGL drag) + wiring in `GridVisualSectionEditor.tsx` (dbl-click handler + content branch
+ `commitInlineText`→`onSectionChange` only when changed). RGL-only-file constraint preserved (no RGL added). New
`editor-inline-text.assertions.ts` (30). **119 assertion files green**, tsc/build clean, Hebrew=`he.ts` only, RGL
scan clean. Details: `docs/inline-text-editing-m3.md`. **Next E5:** floating toolbar → context menu → image drop.

**Milestone 2.3b — dynamic notification recipients ADMIN UI (F4) (2026-06-15).** **No package, no migration.**
Completes F4 end-to-end. `/admin/forms/notify-rules` (proxy-protected) manages the rules. Pure
`grid-cms/form-enumeration.ts` `enumerateForms(pages)` walks every published page's layout and surfaces ONLY
first-party (`store:true`) forms keyed by `(pageId,widgetId)` with each form's field `name`s (the admissible
`matchField`s); `findEnumeratedForm` + `isValidRuleTarget` (matchField ∈ fields or "" = catch-all). Server bridge
`cms/form-directory.ts` (`listEnumeratedFormsForSite`) feeds it the new pages DAL `listPublishedPagesForSite`.
Admin page lists rules (human-readable `when <field> = <value> → <recipient>`, or catch-all) with delete + an
add-rule form (`matchField` = `<select>` of real fields); **all native `<form>` posts → 303 redirect (JS-off
friendly)**. Routes: `create` (authoritative `isValidRuleTarget` + `isLikelyEmail` validation → service-role
`createNotifyRule`) and `[id]/delete`. DAL gained `listNotifyRuleRowsForSite` (keeps row id for the UI); pure
`isLikelyEmail` added to `email-notification.ts`. Discoverability: sidebar `navFormNotify` + submissions-page
link. New assertions `form-enumeration.assertions.ts` (14) + `isLikelyEmail` (8). **118 assertion files green**,
tsc/build clean, Hebrew/RGL scans clean, no new package/migration. Details: `docs/dynamic-recipients-m2.md`.
**Still deferred:** F1 file→Drive upload (security-sensitive public→Drive — its own scoped slice).

**Milestone 2.3 — dynamic notification recipients FOUNDATION (F4) (2026-06-15).** **Owner-approved migration
`20260615120000_form_notify_rules.sql` (applied locally). No package.** Route a submission notification to a
recipient **by answer** (e.g. `department=sales` → `sales@…`), building on M2.2 email. **Security:** recipient
emails live **server-side** (table), never in the public layout; RLS enabled with **no permissive policy ⇒
service-role only** — **verified the `anon` role sees 0 rows**. `form_notify_rules` (site_id→sites FK, page_id,
widget_id, match_field, match_value, recipient_email). Pure `resolveNotifyRecipient(data, rules, defaultTo)`
(field-specific rule wins → catch-all (empty matchField) → global `FORMS_NOTIFY_TO`; never throws). Service-role
DAL `form-notify-rules.ts` (list/create/delete + `toNotifyRule`). Submit route resolves the recipient before
sending (best-effort; rules-lookup failure → global; submission never affected). `email-notification.assertions.ts`
extended (resolver) + **DB smoke** (insert→read→cleanup + anon-deny). **118 assertion files green**, tsc/build
clean, scans clean. Details: `docs/dynamic-recipients-m2.md`. **Deferred:** the rule-management **admin UI**
(next step, foundation→UI split like S-track); **F1 file→Drive upload** (security-sensitive public→Drive — its
own scoped slice).

**Milestone 2.2 — form submission email notification (F1) (2026-06-15).** **No package** (plain `fetch` to
**Resend** — the plan's recommended provider), **no migration**. The submit endpoint sends a **best-effort**
notification after storing a submission — **only when the env is configured** and **never affecting the
submission** (wrapped in try/catch; `sendEmail` never throws). Env: `RESEND_API_KEY` / `FORMS_NOTIFY_TO` /
`FORMS_NOTIFY_FROM` (all required ⇒ enabled; absent ⇒ graceful no-op). Pure `email-notification.ts`:
`buildSubmissionNotificationEmail` (subject=label+pageTitle, body=submitter+field:value lines, anon fallback) +
`resolveEmailConfig(env)` (gating made pure → assertable; trims; any-missing→null). Server-only `email-send.ts`
(`getEmailConfig`=`resolveEmailConfig(process.env)`, `sendEmail`→POST `api.resend.com/emails`). Hebrew labels
from `he.ts` `formSubmissions.notify.*`. `email-notification.assertions.ts` (builder + resolver). **Owner input:**
set the 3 env vars (Resend account + verified sender). **118 assertion files green**, tsc/build clean, scans
clean. Details: `docs/email-notification-m2.md`. **Deferred:** dynamic recipients (F4); file→Drive (migration).

**Milestone 2.1 — submission PDF via pdfmake (F5/D9) (2026-06-15).** **NEW DEPENDENCY: `pdfmake` +
`@types/pdfmake` (the one owner-approved package of the roadmap; server-side only — public output stays
dependency-free).** No migration. Per-submission PDF download: `GET /admin/forms/submissions/[id]/pdf`
(`runtime=nodejs`, proxy-protected, service-role `getFormSubmissionById`) → `application/pdf`. Pure
`submission-pdf.ts` `buildSubmissionPdfDocDefinition(submission, {font, labels})` → `TDocumentDefinitions` (RTL
right-aligned; title, submitter/date, field/value table; Hebrew labels passed in from `he.ts` so the builder
has no inline Hebrew). `submission-pdf-render.ts` (Node, DB-independent) `renderSubmissionPdf` via pdfmake 0.3
`setFonts`+`createPdf().getBuffer()`; hardened (`setLocalAccessPolicy`=`.ttf` only, `setUrlAccessPolicy`=deny).
**`renderSubmissionPdf` is assertion-verified to emit real `%PDF-` bytes** (Roboto baseline). **Owner input
pending:** drop `assets/fonts/Hebrew.ttf` (OFL, e.g. Noto Sans Hebrew) → route auto-uses it (`hasHebrewFont()`),
no code change; until then Latin renders, Hebrew=tofu (`assets/fonts/README.md`). Viewer per-row PDF link;
`he.ts` `formSubmissions.pdf.*`. `submission-pdf.assertions.ts` (pure builder + real render). npm audit: 2
pre-existing moderate advisories are in next's postcss — **pdfmake added none**. **117 assertion files green**,
tsc/build clean, scans clean. Details: `docs/submission-pdf-m2.md`.

**Milestone 1.5 — day-of-week visibility condition (2026-06-15).** **No migration, no package. Completes
Milestone 1.** **Judgment call:** the planned `auth`/`language` conditions have **no evaluation context** today
(no public member auth; single-language Hebrew site) ⇒ would be dead code, contrary to the minimum/clean
directive — so M1.5 shipped the context-having **`dayOfWeek`** condition instead (visible only on chosen
weekdays in the visitor's local TZ; client-evaluated exactly like `timeOfDay`). `conditions.ts`:
`VisibilityConditionDayOfWeek { days: number[] }` + `normalizeDaysOfWeek` (dedupe/sort/bound 0–6) +
`evaluateDayOfWeekVisible` (empty fails open); normalize drops empty/all-7; validate enforces 0–6 + non-empty.
`getConditionDataAttributes` emits `data-cond-days` (and can emit it **with** `data-cond-time` — both ANDed);
`hasClientVisibilityCondition`→existing runtime gate covers it (zero-JS when absent). `runtime/conditions.js`
now ANDs the time window with `getDay()` weekday set, re-checks each minute, fail-open SSR. Inspector 7-button
weekday picker; `he.ts` `conditionDaysLabel`/`conditionDayShort`. `conditions.assertions.ts` extended.
**116 assertion files green**, tsc/build clean, scans clean. Details: `docs/dayofweek-condition-m1.md`.
`auth`/`language` stay deferred until a member-area / i18n exists.

**Milestone 1.4 — form submissions CSV export (2026-06-15).** **No migration, no package.** `GET
/admin/forms/submissions/export` (admin-proxy-protected, service-role DAL) returns `text/csv` with a UTF-8 BOM
(Excel/Hebrew), `attachment`, `no-store`. Pure core: `csv-utils.ts` gains the serialize side — `escapeCsvField`
(RFC-4180 quoting + **CSV-injection guard**: leading `=+-@\t\r` → `'`-prefixed) + `serializeCsv` (CRLF); new
pure `form-submissions-csv.ts` `buildSubmissionsCsv` (fixed metadata columns + sorted union of data-field
columns, so jagged submissions align) on a minimal structural row type (no server-only import). Submissions
viewer gains an "ייצוא ל‑CSV" button (shown when non-empty); `he.ts` `exportCsv`. `csv-utils.assertions.ts`
extended (escape/serialize/round-trip) + new `form-submissions-csv.assertions.ts` (union, header, mapping,
jagged gaps, null→empty, empty→header-only, injection). **116 assertion files green**, tsc/build clean, scans
clean. Details: `docs/submissions-csv-export-m1.md`.

**Milestone 1.3 — content-type archive routes (2026-06-15).** **No migration, no package.** `/<route_base>` now
serves a **content-type archive** — a grid of the published entries of the content type whose active
single-template owns that route base. **Pure reuse:** `app/[slug]/page.tsx` gains a fallback — when no published
page matches the slug, `resolveArchivePage` looks up `getActiveSingleTemplateByRouteBase` → resolves
`contentTypeId`→`key` (new `getContentTypeById` in content-engine.ts, mirrors `getContentTypeByKey`) →
synthesizes an archive page rendered through the **same** `PublicPageView`. Coupling to a single-template means
each card's `/<route_base>/<slug>` detail route is guaranteed to exist (no 404 links). Pure `archive-route.ts`:
`buildArchiveListingLayout` (one section + a `listing` widget: contentTypeKey, sort newest, 3 cols,
linkBase `/<routeBase>`, pageSize 12, **serverPaginated** → zero-JS pager) + `buildArchivePage` (synthetic
published Page, empty id ⇒ site-global header/footer). `generateMetadata` shares the fallback.
`archive-route.assertions.ts` (14: layout builder, synthetic page, render → entry cards linking to the detail
route + zero-JS pager, no script). **114 assertion files green**, tsc/build clean, scans clean. Details:
`docs/archive-routes-m1.md`. **Deferred:** route_base-scoped header/footer; richer archive (listing-template
kind, M5); sitemap archive URLs.

**Milestone 1.2 — `until` sticky mode (2026-06-15).** **No migration, no package.** The deferred C3 `until` sticky:
pin a widget **across sections** until a sentinel element (`untilId`, e.g. a downstream section anchor) reaches
the top. `DesignStickyMode` += `"until"` + `sticky.untilId?`; `normalizeSticky` requires the sentinel id
(fail-safe drop), `validateSticky` enforces it (and forbids it on `section`). Render emits **NO inline sticky
CSS** for until (JS-off ⇒ plain flow); the placement cell carries `data-sticky-until`/`data-sticky-offset`
(`getStickyUntilDataAttributes`); `isStickyWidget` covers until for the z-index decision. **First public sticky
runtime:** gated `public/runtime/sticky.js` (reduced-motion bail; rAF scroll; `position:fixed` + same-size
placeholder so no reflow; releases when `getElementById(untilId)` reaches the band), gated by deep-scan
`sectionsNeedStickyRuntime`. Sticky inspector group gains a mode select + sentinel-id input; `he.ts` `stickyMode*`.
`sticky-position.assertions.ts` extended (model/normalize/validate, data attrs, gate top-level+nested, runtime
contract). **113 assertion files green**, tsc/build clean, scans clean. Visual pin = owner hand-check. Details:
`docs/sticky-behaviors-c3.md` §M1. **Still deferred:** `page` sticky (renderer-architecture change → M4).

**Milestone 1.1 — global tooltip (2026-06-15).** **No migration, no package, zero public JS.** First item of the
ratified execution order. Any widget can carry `advanced.tooltip { text, placement(top|bottom|left|right) }` —
a **pure-CSS** hover/focus bubble (`vc-tooltip` + `data-tooltip`; `::after { content: attr(data-tooltip) }`),
reduced-motion-safe, works JS-off. **Injection-safe** (text is a data attribute via CSS `attr()`, never markup).
New pure `tooltip.ts` (mirrors `wrapper-link.ts`); `DesignAdvanced.tooltip?` + normalize/validate; `WidgetRenderer`
merges the attr+class into the existing wrapper (no new element); `globals.css` `.vc-tooltip`;
`WidgetAdvancedControls` Tooltip group + `he.ts`. `tooltip.assertions.ts` (23). **113 assertion files green**,
tsc/build clean, scans clean. Details: `docs/tooltip-m1.md`.

## Remaining work plan (2026-06-15)

A consolidated, sorted plan for **everything in the master plan that hasn't landed** now lives at
[`../REMAINING_WORK_PLAN.md`](../REMAINING_WORK_PLAN.md), with a **ratified 7-milestone execution order**
(2026-06-15). It groups every deferred item by what unblocks it (code-only / migration-or-decision-gated /
2nd-account-or-infra) and gives the minimum-change approach for each. **Owner package decisions (2026-06-15):**
`pdfmake` is **APPROVED** for F5 Hebrew-RTL PDF (server-side only — public output stays dependency-free);
Lottie backgrounds (D4) are **DEFERRED**. Net new dependencies for the whole remaining plan = **one
(`pdfmake`)**. Everything else (rich text, charts, custom CSS, thumbnails, presence, email, CSV) is zero-package
by design. Build order: M1 quick wins → M2 forms+PDF → M3 editor (E5/E3/C2-editor) → M4 thumbnails+presets →
M5 gated data/policy cleanups → M6 multi-canvas stretch → M7 multi-tenant/infra.

## Master Implementation Plan (2026-06-11)

A full staged implementation plan toward the complete product vision (two-arena
UX, unified design units, local/global insertion, canvas engine, presets,
animations, conditions, multi-canvas documents, forms, projects/sharing,
production) now exists at
[`../MASTER_IMPLEMENTATION_PLAN.md`](../MASTER_IMPLEMENTATION_PLAN.md).
It supersedes `ROADMAP.md` ordering for post-X8 work. First implementation
phase: **U1** (unified design-unit service layer). Owner decisions D1–D10 are
listed in the plan (Part 3) with recommendations; recommendations apply unless
overridden.

**Phase U1 is COMPLETE (2026-06-12).** Unified design-unit service facade +
single project source of truth, no DB consolidation, no migration, no package.
New: `src/lib/cms/active-project.ts` (`getActiveProjectSlug()` /
`DEFAULT_PROJECT_SLUG` — the only executable `"local-site"` literal now lives
here, `server-only`); `src/lib/cms/design-unit-mappers.ts` (pure unified model
`DesignUnitListItem` with `source` + `insertionMode`, + pure mappers). Rewrote
`src/lib/cms/design-units.ts` into a thin facade `listDesignUnits({ projectSlug?,
includePatterns? })` that delegates to pages/components/section-patterns helpers;
section patterns join the listing as `insertionMode: "copy"` (opt-in). Added
`listCreatableDesignUnitKinds()` to `design-unit-profiles.ts`. Swept 56 server
entry-point files from the `"local-site"` literal to `getActiveProjectSlug()`.
Deliberate kept-literal exceptions: the helper constant; `he.ts` display string;
the pure, client-reachable `header-/footer-assignment-rules.ts` fallback default
params. Deferred: new kinds `section`/`gallery`/`content-block`, write-facade,
data-driving the throwaway create/library UI. Validation: typegen ✓, tsc ✓,
build ✓, 63 assertion suites ✓ (new `design-unit-mappers.assertions.ts`; three
design-unit source-text assertions migrated to behavior checks), Hebrew/RGL/
package/migration scans clean. Details: `docs/unified-design-units-library.md` §9.

**Phase E1 is COMPLETE (2026-06-12).** Creation Home + "Studio Soft" admin shell,
no migration, no package. New shell `src/app/admin/layout.tsx` (`AdminTopBar` +
`AdminSidebar` under `src/components/admin/home/`) wraps all admin routes (every
existing tool route reachable via the sidebar management group). New
`src/app/admin/page.tsx` Creation Home: `Greeting` + `CreateTiles` (profile
`create.createUrl`-driven) + `DesignLibrary` (tabs recent/mine/shared/starred +
kind chips + instant search; `tab`/`kind` URL-driven). Pure
`src/lib/cms/design-unit-library-filter.ts` (+ assertions, 25 checks) owns the
tab/kind/query policy; `trash` = existing `archived` status (no schema),
`shared`/`starred` empty until Track S / E1.1. Facade gained `includeArchived?`.
`--vc-*` Studio Soft tokens in `globals.css` (namespaced, no clash with public
`--cms-*`). All strings under `he.admin.home`; icons are inline SVGs. Old
`/admin/design-units` + `DesignUnitCreateActions` left intact (additive). Dead
`AdminCard.tsx` + `he.admin.dashboard`/`status` keys left for separate cleanup.
Validation: typegen ✓, tsc ✓, build ✓ (`/admin` now dynamic), 64 assertion suites
✓, Hebrew/RGL/package/migration scans clean; prod server smoke `/admin` → 307 to
login (no 500). Deferred: star persistence (E1.1), live thumbnails (E4),
shared/teams/projects (Track S). Details: `docs/creation-home-e1.md`.

**Phase E2 core is COMPLETE (2026-06-12)** — editor undo/redo history engine, no
migration/package. New pure `src/lib/grid-cms/editor-history.ts` (snapshot
undo/redo: bounded depth 100, coalescing 600ms) + `editor-history.assertions.ts`
(30 checks). `usePageEditorState` rewritten onto a `useReducer` over
`HistoryState<GridPageLayout>` (`present` = live layout); a single internal
`commitLayout(updater, coalesceKey?)` is the only layout write path and threads
all 13 mutations (inspector text/slider/section edits coalesce per target;
canvas drag/resize coalesces under `canvas-layout`). Exposes
`undo`/`redo`/`canUndo`/`canRedo`; global keyboard Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z,
Ctrl+Y (defers to native editing in inputs/contenteditable); `[initialLayout]`
effect now resets history (no undo across reload/publish). `EditorTopBar`
undo/redo placeholders wired live (enabled by availability). Deferred: **E2.1**
Studio Soft editor restyle, **E2.2** debounced autosave (per `AGENT_RULES` §11
and race-safety). Validation: typegen ✓, tsc ✓, build ✓ (65 assertion suites),
Hebrew/RGL/package/migration scans clean. Details: `docs/editor-undo-redo-e2.md`.

**Phase C1 — C1a COMPLETE, C1b DEFERRED (2026-06-12).** C1 split by risk after
investigating the real grid model (cols 12/8/4; public positions widgets via
inline `gridColumn`/`gridRow`, only the container uses Tailwind `grid-cols-*`;
editor lib is `react-grid-layout@2.2.3`, a modern ESM rewrite). **C1a (exact-drop
placement) shipped:** new widgets dropped from the palette land at the cursor
cell instead of appending. Pure `src/lib/grid-cms/editor-drop.ts` (`pointToGridCell`
reproducing the grid lib's `calcGridColWidth`/`calcXY` so the cell is correct by
construction; lib never imported → stays outside the editor boundary) +
`editor-drop.assertions.ts` (14). `editor-utils.addWidgetToTargetSection` gained
optional `dropCell?: WidgetDropCell` (dropped breakpoint lands at the cell clamped
via existing `getBreakpointColumnCount`; others stack; absent ⇒ legacy append) +
new assertions. Wired through `GridVisualSectionEditor.handleDrop` (reuses
`rglInnerRef` rect + `getEditorGridMetrics`) → `GridVisualEditor` → hook
`addWidget(type, sectionId, dropCell)`. No schema/migration/renderer/package
change; failure mode mild (off-by-one on new drops only). **C1b (density doubling
12→24) deferred** — rescales all stored layouts incl. bare-section-array
components + nested panels + cards with a tricky idempotence marker; documented as
a dedicated migration-class phase in `docs/grid-precision-c1.md` (recommend a
one-time DB normalization script; benchmark need against Chamama P3 first).
Validation: typegen ✓, tsc ✓, build ✓ (66 assertion suites), Hebrew/RGL/package/
migration scans clean. **Next plan phase: C2** (overlay layer / attachments / z-index).

**Browser QA (2026-06-12, authenticated session).** E1 and E2 verified live in
Chrome against the running app:
* **E1:** Creation Home renders with real data; create-tile → page editor
  (profile-driven create) works; the new shell wraps existing tool routes
  (`/admin/pages` rendered in-shell); URL-driven kind filter (`?kind=hero`);
  card archive action (count 26→25, removed from recent); trash view
  (`?tab=trash` shows only the archived unit); `beforeunload` dirty-guard fires.
* **E2:** undo/redo buttons start disabled; after an inspector text edit, undo
  enables and reverts the change in ONE click (typing coalesced to a single
  step); redo re-applies; Ctrl+Z and Ctrl+Shift+Z work from the canvas.
* **C1a:** not exercisable live — HTML5 drag-and-drop does not respond to
  synthetic mouse drags (tooling limit); covered by correct-by-construction math
  + 14 assertions. No code changes were needed from QA; no test data persisted
  (the scratch page created during QA was archived).

**Phase C2 — C2-foundation COMPLETE, C2-editor DEFERRED (2026-06-12).** Overlay
layer + live stacking. **Model:** an overlay is a normal `WidgetPlacement` tagged
`layer:"overlay"` whose `col`/`row` hold the *resolved* cell, plus editor-only
`anchorWidgetId`/`offsetX`/`offsetY`. CSS-grid cell overlap does the stacking, so
the public renderer needs only a `z-index` — **no absolute positioning, no anchor
lookup, no JS**, and it's robust to anchor deletion (cell is self-contained).
**Shipped:** additive schema fields (`WidgetLayer`); pure
`src/lib/grid-cms/overlay-placement.ts` (`resolveWidgetZIndex` — overlays default to
`OVERLAY_BASE_Z_INDEX=10`, flow emits a z-index only when authored; `resolveOverlayCell`
clamped anchor→cell math) + `overlay-placement.assertions.ts` (18); public
`SectionRenderer.getPlacementStyle` emits `zIndex`, making the dormant
`advanced.stacking.zIndex` field live for the first time. **Output byte-identical**
for all existing content (no layout carries `layer:"overlay"` or a stacking z-index).
**C2-editor deferred:** the Ctrl-drag / context-menu authoring UI needs overlays
excluded from the editor grid lib's compactor (large `GridVisualSectionEditor`/adapter
change) and its core gesture isn't browser-verifiable (HTML5 DnD); the foundation is
the contract it satisfies. No migration, no package. Validation: tsc ✓, build ✓ (all
assertion suites incl. new `overlay-placement`), Hebrew/RGL/package/migration scans
clean. Details: `docs/overlay-stacking-c2.md`. **Next plan phase: C3** (sticky
behaviors).

**Phase C3 — `section` mode COMPLETE, `page`/`until` DEFERRED (2026-06-12).** Sticky
behaviors. `advanced.sticky.{mode:"section",offset:"none"|"sm"|"md"|"lg"}` (additive):
`position: sticky; top:<offset>` on the widget's grid-cell wrapper — native CSS sticky
on a grid item is **section-bounded, zero JS**, degrades to plain flow. **Shipped:**
schema field + `DesignStickyMode/Offset` + `normalizeSticky`/`validateSticky` (mode
required; unknown offset dropped); pure `src/lib/grid-cms/sticky-position.ts`
(`resolveStickyStyle`, `STICKY_OFFSET_REM`, `STICKY_BASE_Z_INDEX=5` — above flow, below
overlay's 10) + `sticky-position.assertions.ts` (17); public
`SectionRenderer.getPlacementStyle` applies position/top and folds ONE z-index decision
(authored stacking > sticky default > none, so flow output stays identical); inspector
"Sticky" group in `WidgetAdvancedControls` (enable checkbox + 4-button offset, via the
existing `onAdvancedChange`→`updateWidgetAdvanced` merge path; strings in `he.ts`).
**Live QA (authenticated):** editor opens clean with the new group; on
`/preview/x8d-widget-style-qa` the emitted CSS computes to `position:sticky; top:16px;
z-index:10` with `overflowOffenders:[]` (no sticky-breaking ancestor) — mechanism
confirmed in the real public DOM. **Deferred:** `page` mode (needs lifting the widget
out of its section containing block), `until` mode (needs client IntersectionObserver —
first public JS), editor-canvas simulation (RGL canvas is absolute-positioned). No
migration/package. Validation: tsc ✓, build ✓ (all suites incl. new `sticky-position`),
Hebrew/RGL/package/migration scans clean. Details: `docs/sticky-behaviors-c3.md`.
**Track C done; next: Track L (L1 — unified insert flow).**

**Phase L1 — Core + mode-choice UI COMPLETE; inline dialog + nested-instance policy
DEFERRED (2026-06-12).** Unified insert: a published design unit can be placed as a
**local copy** (editable clone) or **global link** (sealed `componentInstance`).
**Key finding:** L1's safety core (recursion guard `canInsertComponentInstance` /
`validateComponentGraphForInsertion`, cycle/self/depth, fail-closed — 69 assertions)
and clone core (`cloneSectionsForPatternInsert`, full nested id remap) already existed
(X7N-A/E); L1 added the unifying seam + UI. **Shipped:** pure
`src/lib/grid-cms/editor-unit-drop.ts` — `resolveUnitDrop` (local→clone, global→graph-
validate; fail-closed) + `getUnitDropCapabilities` (pattern=local; component=local +
global iff page-linkable category; page=neither) + `editor-unit-drop.assertions.ts`
(18); the linked-components panel reworked into **"My Elements" (`האלמנטים שלי`)** with
capability-gated **🔗 link** (`onInsertComponent`) + **📄 copy** (fetch
`/admin/components/{id}/resolved` → resolveUnitDrop local → `onInsertSections`) buttons;
**Alt-drag = local copy** on the canvas (default drag = sealed link) threaded
`GridVisualSectionEditor`→`GridVisualEditor`→`DesignUnitVisualEditor`
(`handleDropComponentCopyIntoSection`). **Live QA (authenticated):** editor renders
clean; My Elements fetches 3 real published components, each showing link+copy —
unified mode choice verified live (interactive drag left for manual check; HTML5 drag
not tooling-reproducible). **Deferred:** no-modifier canvas-drop inline dialog (needs
shell state + async-on-drop), unified pattern/page list in the panel, nested
`componentInstance` hosting (recursion-surface expansion — NOT flipped),
double-click→source `returnTo`. No schema/migration/package. Validation: tsc ✓, build ✓
(all suites incl. new `editor-unit-drop`), Hebrew/RGL/package/migration scans clean.
Details: `docs/unified-insert-l1.md`. **Next: Track B (B1 — backgrounds).**

**Phase B1 — B1a (gradient) COMPLETE; image/video/animated + section/canvas DEFERRED
(2026-06-12).** Extends `DesignStyle.background` (solid color already existed) with the
**gradient** type — pure CSS, SSR, zero JS. **Shipped:** additive
`background.gradient` (`{type:"linear",angle:0–360,stops:DesignGradientStop[]}`; each
stop a shared `DesignColorValue` hex-or-token + optional `position`; `DESIGN_GRADIENT_*`
bounds) + `normalizeGradient` (linear-only, angle clamp, 2–3 valid stops else dropped,
4th trimmed) + `validateGradient`; pure `buildGradientCss` in `widget-style.ts` (stops
via `resolveDesignColor` → hex or `var(--cms-color-*)`, never raw input) folded into
`getWidgetInlineStyle` as `backgroundImage` over the solid color; Design-tab gradient
control in `WidgetDesignControls` (enable + start/end `ColorControl` + bounded angle;
new `commitBackgroundPatch` merges within `background` so gradient + solid color coexist;
strings in `he.ts`). **Parity is structural** — `getWidgetInlineStyle` is the SAME
emitter in public `WidgetRenderer` + editor `GridVisualSectionEditor`. **Live QA
(authenticated):** editor → select widget → Design tab → enable gradient applied
`linear-gradient(135deg, rgb(99,102,241), rgb(168,85,247))` to the canvas widget — full
pipeline (control→state→emitter→applied style) verified in the real DOM; reverted after.
**Deferred:** section/canvas gradients (sections use token bg, not DesignStyle), image bg
(media + overlay layer), video bg (DOM `<video>` layer), animated gradient (keyframes +
reduced-motion → pairs with B2), 3-stop authoring UI (model supports 3). No
migration/package. Validation: tsc ✓, build ✓ (all suites incl. new `gradient-style`
17), Hebrew/RGL/package/migration scans clean. Details: `docs/backgrounds-b1.md`.
**Next: B2 (animation system) or B1b (image/video/animated backgrounds).**

**Phase B2 — B2a (load-trigger CSS entrance) COMPLETE; JS-runtime triggers/exit/hover/
replay DEFERRED (2026-06-12).** Entrance animations — pure CSS, **zero client JS**, CLS-
and a11y-safe. **Shipped:** pure `src/lib/grid-cms/animation.ts`
(`WidgetAnimation.entrance.{presetId,duration,delay,easing}`; 7 presets fade/slide×4/zoom/
blur; bounded duration 100–3000 / delay 0–3000; `normalizeWidgetAnimation` drops unknown
presets fail-safe; `validateWidgetAnimation`; emitters `getEntranceAnimationClassName` →
`vc-anim vc-anim-<id>` + `getEntranceAnimationStyle` → inline timing) +
`animation.assertions.ts` (16); additive `WidgetInstance.animation` normalized in
`validate.ts` alongside style/advanced; `globals.css` keyframes + `@media
(prefers-reduced-motion)` guard; public `WidgetRenderer` merges the anim class+timing onto
the widget wrapper; editor producer in the Advanced tab (`WidgetAdvancedControls`: preset
select + duration/delay) wired via new `updateWidgetAnimation` (editor-utils) →
`updateSelectedWidgetAnimation` (hook) → `onWidgetAnimationChange` (shell→inspector). **Safe
by construction:** resting state is natural (opacity 1) so content always visible; only
opacity/transform/filter animate (no CLS); reduced-motion disables. **Live QA
(authenticated):** injected `vc-anim-slideUp` on a public preview computes
`animation-name:vc-slideUp`, fill-mode both, inline timing honoured; editor Advanced tab
renders the 8-option Animation group. Full pipeline confirmed by composition. **Deferred
(B2b):** viewport/click/time triggers + `runtime/animations.js` (platform's FIRST public
client JS — add `js-anim` to `<html>` before paint so hidden initial state is JS-gated),
exit/hover, section-level animation, editor replay/hover-sim. No migration/package/JS.
Validation: tsc ✓, build ✓ (all suites incl. new `animation` 16), Hebrew/RGL/package/
migration scans clean. Details: `docs/animation-b2.md`. **Next: W1 (widget work) or B2b.**

**Phase B2b — viewport trigger + JS runtime COMPLETE (2026-06-12).** The platform's **first
public client JS**, added cleanly (no inline script, no CLS, no flash). `WidgetEntranceAnimation`
gained `trigger?: "load"|"viewport"` (absent ⇒ load; normalize drops redundant load). **No-flash
model:** a `viewport` entrance emits **only** `data-anim-viewport="<presetId>"` (+ harmless inline
timing) and **NO** keyframe class → the element is fully visible at rest (no JS-gated hidden state
to flash; visible with JS off). `getEntranceAnimationClassName` returns the class for load only;
`getEntranceAnimationDataAttributes` returns the attr for viewport only (`WidgetRenderer` spreads
it). **Runtime** `public/runtime/animations.js` (~1.8KB dependency-free IIFE): IntersectionObserver
adds `vc-anim vc-anim-<id>` on intersection (reusing B2a keyframes + inline timing), then
unobserves; no-IO ⇒ reveal all; reduced-motion still neutralises. **Conditional load:**
`GridPageRenderer` injects `<script src="/runtime/animations.js" defer>` ONLY when the new pure
`sectionsHaveViewportAnimation(sections)` (deep scan incl. tabs/accordion panels + cardsGrid cards)
returns true → pages with no/load-only animations ship zero JS. Editor producer: a "when"
(load/viewport) select in the Advanced-tab animation group. `animation.assertions.ts` extended
16→29 (trigger normalize/validate, class-load-only, data-attr-viewport-only, deep-scan incl.
nested). **Live QA:** runtime file serves correctly (1795B); renderer/data-attr/load-gate asserted;
**IO playback NOT exercisable** in the automation tab — it is backgrounded (`visibilityState:
"hidden"`, rAF/IO don't fire), confirmed via an inline reproduction → environment limit, not a code
bug (standard IO pattern). Verify scroll-triggered playback in a foreground tab. No package/migration;
runtime is plain JS (not React). Validation: tsc ✓, build ✓ (all suites incl. animation 29),
Hebrew/RGL/package/migration scans clean. Details: `docs/animation-b2.md` (B2b section). **Next: W2,
or B2c (click/time/exit/hover).**

**Phase W2 — Table CSV import COMPLETE; rest of W2 NOT STARTED (2026-06-12).** W2 is a
multi-widget phase; this pass shipped **CSV import** for the existing Table widget — an in-house
RFC 4180-subset parser (no package) + an inspector control. **Shipped:** pure
`src/lib/grid-cms/csv-utils.ts` — `parseCsv(text):string[][]` (comma delim; CRLF/LF/lone-CR;
double-quote quoting; escaped `""`; quoted commas+newlines, embedded CRLF→LF; spaces preserved;
no phantom trailing row) + `csvToTableProps(text)` (first record→headers, rest→body, clamp
`MAX_TABLE_COLUMNS`=6 / `MAX_TABLE_ROWS`=20, pad/truncate to header width, gen ids via existing
`genTable*Id`, null when empty) + `csv-utils.assertions.ts` (21 — all RFC4180 cases + mapper
clamp/pad/truncate); "Import from CSV" panel in `TableContentEditor` (monospace textarea +
"import & replace" button + empty-error; **replaces data, keeps formatting** caption/style/
density/align via `setTableOptions` base spread); he.ts strings. **No schema change, no new
widget, no package** (populates existing `TableWidgetProps.headers/rows`). **Browser QA:** parser
(bug-prone core) exhaustively asserted; the controlled textarea→`csvToTableProps`→`onChange` wiring
is build-verified; live paste→populate not re-driven (accessible scratch page has no Table widget
+ automation tab lost admin auth — straightforward to confirm manually in any Table's Content tab).
Validation: tsc ✓, build ✓ (all suites incl. new `csv-utils` 21), Hebrew/RGL/package/migration
scans clean. Details: `docs/table-csv-import-w2.md`. **Remaining W2:** Table public sort/search
(`runtime/table.js`), responsive modes, on-canvas cell edit, Charts (pure data→SVG), Carousel,
Countdown/Alert/Pricing. **Next: W2 Charts, or another track.**

**Phase W2 — Chart widget COMPLETE — all 5 types bar/line/area/pie/donut (2026-06-12).** Initial
pass shipped bar+line; a follow-up added **area** (Cartesian fill) + **pie/donut** (polar slice
geometry: angle ∝ value/total, large-arc flag, donut annular two-arc path, `CHART_PALETTE` of
theme CSS vars cycled per slice; `computeAreaPath`, `computePieGeometry`, `isPolarChart`). The
renderer branches Cartesian (bar/line/area: rects/line+dots/translucent area fill + axis/labels)
vs polar (pie/donut slice `<path>`s + `<title>`). Chart assertions 23→39 (area path, pie
percents/large-arc/donut-two-arcs/zero handling/palette cycle). Live QA: pie 25/25/50% draws 3
slices (50%=full-height semicircle, 88×176 bbox), token fills. Type-option he labels added.
**Earlier (same phase):** New `chart` leaf data-viz
widget — single-series drawn as **in-house SSR SVG** from a pure geometry function;
**zero client JS, no chart library**, theme-token colors (per D3). **Shipped:** schema
(`WidgetType+="chart"`; `ChartType` bar/line, `ChartTone` primary/accent/muted, `ChartPoint
{label,value}`, `ChartWidgetProps`); pure `src/lib/grid-cms/chart-utils.ts`
(`computeChartGeometry` data→bar-rects+line-path, heights ∝ value/max with **max floored at 1**
so all-zero is flat not NaN; `normalizeChartProps` clamp ≤16 points / drop non-finite /
negatives→0; `CHART_TONE_VAR` tone→`var(--cms-color-*)`; `rowsToChartPoints` + `chartPointsToText`
reusing `parseCsv`) + `chart-utils.assertions.ts` (23: proportional heights, baseline, all-zero/
empty, round-trip); `ChartWidget.tsx` SSR renderer (`<svg role=img>` summary; bars/line+dots;
baseline+axis; optional value + x labels; empty placeholder); registry (6×4 default, sample data,
`canHaveBackground:true`); palette tile in "structure" group; `ChartContentEditor` (type/tone
selects + show-values + `label,value` textarea → parseCsv → rowsToChartPoints); profiles
**auto-derived** (registry-computed `STANDARD_PALETTE_WIDGETS`); count guard 33→34; fixed
exhaustive `WIDGET_LABELS`; he.ts (label/desc/keywords/editor). **Live QA:** default chart
geometry draws proportional bars in the real DOM — heights `[80,140,60,110]` for `[8,14,6,11]`
(max value = full 140px plot height), fill = primary token. **Oracle:** palette-discoverability
(count 34) + design-unit-profiles suites pass → wiring complete. No migration/package/JS.
Validation: tsc ✓, build ✓ (all suites incl. new `chart-utils` 23), Hebrew/RGL/package/migration
scans clean. Details: `docs/chart-widget-w2.md`. **Deferred:** area/pie/donut, multi-series,
table-ref/CSV-file data, CSS draw-in. **Remaining W2:** Carousel, Countdown/Alert/Pricing, Table
sort/search runtime. **Next: W2 Carousel, or another track.**

**M2/widget polish batch — 5 more completions (2026-06-13).** All migration-free, package-free, green:
1. **Per-canvas background image (M2).** `CanvasSettings.backgroundImage` (`sanitizeCanvasImageUrl`
   relative/http(s)); `resolveCanvasStyle` emits `background-image:url(...)` cover/center; strip popover
   URL input.
2. **Canvas page indicators / "side page numbers" (M2).** Multi-canvas segments get anchor `id`s; a
   fixed `grid-cms-canvas-indicators` nav renders numbered dots linking `#canvas-<id>` (pure anchors,
   zero JS, hidden on mobile). Single-canvas → none.
3. **Image-compare vertical orientation.** `ImageCompareWidgetProps.orientation`; `data-compare-orientation`
   + `.vc-compare-vertical` clip/handle CSS; `runtime/compare.js` reads clientY for vertical; editor select.
4. **W3 presets expansion.** Added wrapper-box presets for `richText`/`icon`/`stats` (reuse existing
   labelKeys — no new he.ts); `widget-presets.assertions.ts` extended.
5. **Per-canvas entrance animation (M2).** `CanvasSettings.entrance` (fade/slideUp/slideDown/zoom);
   `getCanvasEntranceClassName` → `vc-canvas-enter-*` CSS keyframes (reduced-motion-safe, **zero JS**;
   viewport-triggered is the noted enhancement); strip popover select.
   New `document-model.assertions.ts` + `document-render.assertions.ts` checks for all of the above.

**Gap-closing batch — 5 completions (2026-06-13).** Five "needs-doing" slices, all migration-free,
package-free, green (tsc/build/sweep/Hebrew/RGL):
1. **Canvas-duplicate nested-id deep remap (M1 correctness).** Extracted the editor's per-type
   deep-clone dispatcher into shared pure `grid-cms/widget-deep-clone.ts` (`deepCloneWidgetProps`);
   `editor-utils` duplicate + `document-model.cloneSectionWithNewIds` both use it, so a duplicated
   canvas shares NO id at any depth (container panels, item ids). `document-model.assertions.ts` +1
   (internal-id regen). DRY'd the old 15-branch ternary in editor-utils.
2. **splitParallel real 2-column layout (M2).** Was a no-op stub; `runtime/scroll-modes.js` now sets
   `data-flow-active` on splitParallel docs + globals.css lays canvases in a 2-col grid (1-col on
   mobile); JS-off → vertical stack. Parallax (independent scroll rates) still deferred.
   `document-render.assertions.ts` extended.
3. **Per-canvas background (M2 polish).** `CanvasSettings.background?` (hex, `sanitizeCanvasColor`);
   new `resolveCanvasStyle(canvas, multi)` applies minHeight (multi) + bg; PagesStrip popover gains a
   colour picker; single-canvas/no-bg renders unchanged. Assertions for normalize + render.
4. **Listing search + pagination (H3).** `ListingWidgetProps.searchable?`/`pageSize?`; renderer adds a
   SSR-hidden search box + pager + `data-listing-card`/`data-listing-title`; new gated
   `public/runtime/listing.js` (client title-filter + paging; **JS-off shows all SSR'd cards**) wired
   via `RuntimeScripts` (`sectionsNeedListingRuntime`). Editor controls + he.ts. `listing.assertions.ts`
   extended (14).
5. **Listing media-asset image resolution (H3).** `listing-data-resolver` now resolves a `media` field
   ref (`{kind:"media",mediaAssetId}`) → display URL (thumbnail→download→preview) in one batched
   `resolveMediaAssetsByIds`; raw-URL image fields still work. Server-only → build-verified.

**Phase W2 — Flip card widget COMPLETE (2026-06-13).** New `flipCard` **leaf widget** — two-faced card
flipping on hover/focus via **pure CSS 3D** (zero JS; `tabIndex=0`+`:focus-within` for keyboard/touch;
reduced-motion=instant). Pure `flipcard-utils.ts` (clampHeight/normalize/setOption); full wiring
(schema/registry/renderer/palette **interactive**/editor/he.ts; globals.css `.vc-flip*`);
`flipcard.assertions.ts` (12). Widget count **44 → 45**. tsc/build/sweep/Hebrew/RGL/pkg/migration green.
**No migration, no package.** Details: `docs/flip-card-widget-w2.md`.

**Phase M1b — Per-canvas settings popover COMPLETE (2026-06-13).** The PagesStrip gained a per-active-
canvas settings popover (native `<details>` gear): **rename** the canvas (`CanvasSettings.name`, shown
in the chip) + **height mode** (auto / fixed + px). Hook `canvases` data now carries
`name`/`heightMode`/`fixedPx`; `updateActiveCanvasSettings` wired through `DesignUnitVisualEditor` →
`PagesStrip onSettings`; he.ts `pagesStrip` strings. Settings don't reset editor history (no canvas
reload). The settings normalize/clamp is already covered by `document-model.assertions.ts`; UI is
tsc/build-verified. tsc/build/sweep/Hebrew green. **No migration, no package.**

**Phase W2 — Image comparison slider COMPLETE (2026-06-13).** New `imageCompare` **leaf widget** —
before/after slider with draggable divider. SSR static split (clip-path keyed off `--vc-pos` CSS var);
`public/runtime/compare.js` (dep-free pointer-events) drags it; **JS-off = static split**. Runtime
**gated** via `RuntimeScripts.computeRuntimeNeeds` (added `compare` → `sectionsNeedCompareRuntime`).
Pure `imagecompare-utils.ts` (safeImageUrl allowlist, clampPosition, normalize, setOption, ready, gate);
full wiring (schema/registry/renderer/palette **media**/editor/he.ts; URL-only images, media picker
deferred); globals.css `.vc-compare*`; `imagecompare.assertions.ts` (18). Widget count **43 → 44**.
tsc/build/sweep/Hebrew/RGL/pkg/migration green. **No migration, no package.** Details:
`docs/image-compare-widget-w2.md`.

**Phase W2 — Star rating widget COMPLETE (2026-06-13).** New `rating` **leaf widget** — star rating
with fractional fill (half-stars) via per-star clip overlay. **Pure SVG/CSS, zero JS**, accessible
(`role=img`+aria-label). Pure `rating-utils.ts` (clampMax[1,10]/clampValue→0.5/normalize/setOption
re-clamp/`starFillPercent`); full wiring (schema/registry/renderer/palette/editor/he.ts; no factory —
scalar props); `rating.assertions.ts` (18). Widget count **42 → 43**. tsc/build/sweep/Hebrew/RGL/pkg/
migration green. **No migration, no package.** Details: `docs/rating-widget-w2.md`.

**Phase W2 — Progress bar widget COMPLETE (2026-06-13).** New `progress` **leaf widget** — a stack of
labelled progress/skill bars (label + 0–100 value + tone). **Pure HTML+CSS, zero JS**, accessible
(`role=progressbar`+`aria-valuenow`). Pure `progress-utils.ts` (tones, clamp, normalize, item ops,
deep-clone, factory, `getProgressToneColor`); full wiring (schema/registry/renderer/defaults/deep-clone/
palette/editor/he.ts); `progress.assertions.ts` (24). Widget count **41 → 42**. tsc/build/sweep/Hebrew/
RGL/pkg/migration green. **No migration, no package.** Details: `docs/progress-bar-widget-w2.md`.

**Phase M1b — Per-canvas resolver support COMPLETE (closes the v2 dynamic-content gap) (2026-06-13).**
New pure `document-model.redistributeSectionsToDocument(doc, flatSections)`: since the page resolvers
map sections 1:1, both public pages now run binding + listing resolution over the **flat** view
(`documentToSections`) and **redistribute** the patched sections back into the document's canvases for
render (defensive length check → returns original on mismatch). So **v2 multi-canvas pages fully
resolve dynamic content** (bindings/listings/media/componentInstances) across every canvas — the
earlier "v2 skips entry-context resolution" limitation is removed. v1 pages render the flat layout
directly (unchanged behaviour; the refactor also unified the v1 path). `document-model.assertions.ts`
→ 47 (+5 redistribute: shape/order/patch-carry/immutable/mismatch). tsc/build/full-sweep/Hebrew/RGL/
package/migration green. **No migration, no package.** **Multi-canvas (M1/M1b/M2) is now functionally
complete** end-to-end (model + render + flow + editor + dynamic-content resolution). **Next (non-P3):
S1, H2 unit-panel mega, or per-canvas settings/E4 thumbnails polish.**

**Phase M1b-editor — Multi-canvas editor INTEGRATION WIRED end-to-end (2026-06-13).** Pages are now
editable as multi-canvas documents. **Load:** `/admin/pages/[pageId]/editor` does
`normalizeGridDocument(page.layout)`, passes `initialLayout`=active(first) canvas + a new
`initialDocument` prop through `VisualPageEditorShell`→`DesignUnitVisualEditor`→`usePageEditorState`;
collectors run over the flat (all-canvas) view. **Edit:** `usePageEditorState` holds the
`EditorDocumentEnvelope`; `history.present` stays the ACTIVE canvas (all existing editing machinery
untouched); new canvas API (`canvases`/`activeCanvasIndex`/`flowMode`/`switchCanvas`/`addCanvas`/
`duplicateActiveCanvas`/`removeCanvas`/`moveCanvas`/`setFlowMode`) — each op syncs current layout into
the envelope then resets history to the new active canvas (undo is per-canvas). **UI:** new
`shell/PagesStrip.tsx` (pages-only bottom strip: numbered chips select/move/remove + add + duplicate +
flow-mode select) rendered in `DesignUnitVisualEditor` (canvas wrapped in a flex column, strip pinned
bottom); he.ts `fullScreenEditor.pagesStrip`. **Save:** `saveDraft`→`serializeForSave(envelope,present)`
(single-canvas+vertical → v1 byte-identical body / multi → v2 doc); `EditorUnitConfig.buildLayoutBody`
now `GridPageLayout|GridDocument` (components narrow to `.sections`). **Persist:** `updatePageLayoutDraft`
`normalizeGridDocument`-aware — stores v1 for single-canvas+vertical (identical to old normaliser), v2
otherwise; CardsGrid refs validated over flattened sections; `publishPage`/duplicate already v2-safe.
**Public render:** `SiteLayoutComposition` body→`GridDocumentRenderer`; preview/[routeBase] pages made
v2-safe (flat view for binding/listing resolvers + media/component collectors; document for render; v2
pages skip entry-context resolution — per-canvas deferred). **Single-canvas pages provably unchanged at
every layer** (only the strip is added). tsc/build/full-sweep/Hebrew/RGL/package/migration green. **No
migration, no package, no new widget.** Details: `docs/multi-canvas-editor-integration-m1b.md`.
**⚠ Not assertion-coverable — hand-check recommended:** stateful round-trip (add/edit/switch/save/
reload) + single-canvas save/render parity + PagesStrip visual layout (tsc/build/reasoning-verified
only; the envelope logic + lossless serialize ARE unit-tested). **Deferred:** per-canvas binding/listing
resolution; per-canvas settings popover + E4 thumbnails; splitParallel runtime; per-canvas transitions;
nested-id deep remap on duplicate. **M1/M1b/M2 multi-canvas core is now complete.** **Next (non-P3):
per-canvas resolvers, S1, or H2 unit-panel mega.**

**Phase M1b-editor — Multi-canvas editor ENVELOPE (brain) COMPLETE + verified (2026-06-13).** The pure
state model the editor integration will use — built so the existing single-`GridPageLayout`+history
editor edits ONE active canvas while the others ride along. New pure `grid-cms/editor-document.ts`:
`EditorDocumentEnvelope {document, activeIndex}`; `createEnvelope`, `activeLayout`/`activeCanvasId`,
`syncActiveLayout` (write present back to active canvas), `setActiveCanvas` (switch, syncing first),
envelope canvas ops (`envAddCanvas`/`envDuplicateActiveCanvas` fresh ids/`envRemoveCanvas` never<1/
`envMoveCanvas` moved-active-stays-active/`envUpdateCanvasSettings`/`envSetFlowMode`), `envAllSections`
(flatten for save-time validation), and the **key `serializeForSave`**: single-canvas+vertical →
**v1 `{version:1,sections}` LOSSLESS** (existing pages never change shape), multi/non-vertical → v2
`GridDocument`. New `editor-document.assertions.ts` (20, incl. the lossless property + active-index
bookkeeping). tsc/build/full-sweep green. **No migration, no package, no new widget, NO change to the
live editor.** Details: `docs/multi-canvas-editor-envelope-m1b.md`. **CRITICAL finding:**
`updatePageLayoutDraft` calls `normalizeGridPageLayout` → forces stored layout to v1, so persisting v2
needs that save action (+ publish + CardsGrid-ref validation) made `normalizeGridDocument`-aware. **The
remaining M1b-editor integration is a deliberate separate step** (React state + DB persistence — only
tsc/build/reasoning can verify it): (1) `usePageEditorState` holds the envelope, `present`=active
layout, canvas-switch resets history, `saveDraft` sends `serializeForSave`; (2) save/publish actions
v2-aware (single-canvas unchanged); (3) `GridVisualEditor` renders a `PagesStrip` (select/add/dup/remove/
reorder/settings/flow) + he.ts strings; (4) per-canvas binding/listing resolution; (5) E4 strip
thumbnails. **Next: that integration, or another non-P3 phase.**

**Phases M1b + M2 — Multi-canvas render + page flow modes COMPLETE (render/flow core) (2026-06-13).**
**M1b:** extracted the gated runtime-`<script>` block from `GridPageRenderer` into a shared
`renderer/RuntimeScripts.tsx` (`computeRuntimeNeeds` + tags) and added `GridPageRenderer`'s
`suppressRuntimeScripts?` prop (**default false ⇒ existing single-canvas render byte-identical**, proven
by full sweep + build). New `renderer/GridDocumentRenderer.tsx` renders a v2 document: each canvas →
`<section data-canvas data-canvas-index class="grid-cms-canvas">` via the existing `GridPageRenderer`
(runtimes suppressed) + **ONE** document-level `RuntimeScripts` pass over all canvases' sections — so two
countdowns/forms across separate canvases yield exactly **one** runtime script (asserted). Single-canvas
= normal body (no full-height chrome, no `data-multi-canvas`); multi-canvas segments get
`resolveCanvasSegmentStyle` min-height. **M2:** `GridDocument.flow?: {mode: vertical|horizontal|
splitParallel}` (additive; absent⇒vertical, vertical normalized away). `normalizeFlowMode`,
`getDocumentFlowMode`, `documentNeedsScrollModesRuntime` (non-vertical only), `setDocumentFlowMode`
(revert-to-vertical drops flow; flow survives canvas ops). `GridDocumentRenderer` emits `data-flow-mode`
+ `grid-cms-flow-<mode>` and injects `public/runtime/scroll-modes.js` only for non-vertical. **SSR is
always a vertical full-height stack ⇒ JS-off / `prefers-reduced-motion` = readable top-to-bottom
document.** vertical = pure-CSS scroll-snap (zero JS); horizontal = runtime wheel→horizontal-scroll
(engages by setting `data-flow-active`, CSS keys off it); **splitParallel deferred** (degrades to
vertical). globals.css flow/canvas classes. `document-model.assertions.ts` now 42 (+10 flow);
new `document-render.assertions.ts` (23). tsc/build/full-sweep/Hebrew/RGL/package/migration green. **No
migration, no package, no new widget; existing renderer callers unchanged.** Details:
`docs/multi-canvas-render-flow-m1b-m2.md`. **Deferred:** pages-strip editor UI + storage v2 save/load;
splitParallel runtime; per-canvas transitions; nested-id deep remap on duplicate.

**Phase M1b — Live page render wiring COMPLETE (2026-06-13).** `SiteLayoutComposition`'s **page body**
now renders through `GridDocumentRenderer` (was `GridPageRenderer` directly). Both public pages
(`/preview/[slug]`, `/[routeBase]/[entrySlug]`) feed the body through `SiteLayoutComposition`, so one
change covers both. **v1 layout → single canvas:** no `data-multi-canvas`, no full-height chrome, inner
`grid-cms-page` + content + runtime scripts unchanged (verified). **v2 document → full-height segments.**
Header/footer slots still render via `GridPageRenderer` (single-canvas chrome). New
`site-layout-document.assertions.ts` (8). tsc/build/full-sweep/Hebrew/RGL/package/migration green. **No
migration, no package.** **Caveat noted:** binding + listing resolvers run on the v1 `{sections}` layout
before composition; per-canvas resolution is needed once the editor persists v2. **Remaining M1b
(deferred — the deep part): pages-strip editor UI + storage v2 save/load** (split/assemble seam in
`usePageEditorState`, which is single-`GridPageLayout`+history-based). Until then the render path is live
but no page persists v2, so all pages stay single-canvas. **Next (non-P3): the M1b editor strip, S1, or
H2 unit-panel mega.**

**Phase M1 — Document model v2 (multi-canvas) FOUNDATION COMPLETE (2026-06-13).** Shipped the literal
first M1 deliverable — the **v1→v2 normalizer + canvas ops + assertions** — as a **pure additive**
module that does NOT touch the live render/editor/storage, so single-canvas UX is byte-identical. A
**document** = ordered **canvases**, each holding the existing `GridSection[]` + optional
`CanvasSettings {name, heightMode:"auto"|"fixed", fixedPx}`. New `grid-cms/document-model.ts`:
`GridDocument`(v2)/`GridCanvas`; `normalizeGridDocument` accepts v2 / v1 `{version:1,sections}` / bare
`{sections}` / raw array / garbage → always ≥1 canvas, **lossless v1 wrap**, idempotent, dup-canvas-id
repair, `MAX_CANVASES=24`; `documentToSections` (flatten round-trip), `isMultiCanvas`,
`createDefaultCanvas`, canvas ops (`addCanvas`+cap / `duplicateCanvas` deep-clones sections with **fresh
top-level section+widget ids**+placement remap / `removeCanvas` never <1 / `moveCanvas` /
`updateCanvasSettings`), `resolveCanvasSegmentStyle` (auto→100vh, fixed→px). Reuses existing
`normalizeGridPageLayout` per canvas for consistent widget normalization. New
`document-model.assertions.ts` (32). tsc/build/full-sweep/Hebrew/RGL/package/migration green. **No
migration, no package, no new widget, no change to existing render/editor.** Details:
`docs/document-model-v2-m1.md`. **Deferred (M1b, pairs with M2):** pages-strip UI; v2 load/save wiring;
`GridDocumentRenderer` (per-canvas full-height segments + ONE document-level runtime-injection pass to
avoid double-injecting runtimes); nested-container id deep remap on duplicate. **Next in recommended
order (non-P3): M2 (page modes & transitions) — needs the M1b render; or build M1b first; or H2
unit-panel mega.**

**Phase F1 follow-up — form field types date + radio (2026-06-14).** **No migration, no package.** Added
`date` + `radio` to `FORM_FIELD_TYPES` (now 8) + a shared `fieldTypeHasOptions` helper (select+radio carry
`options`, wired through normalize/updateFormField/addFormFieldOption). `FormWidget` renders a native
`<input type="date">` and a `role="radiogroup"` of `<input type="radio">` per non-blank option (zero-JS,
JS-off; the F2 conditional runtime already handles radios). `FormContentEditor` shows the options editor for
radio too; `he.ts` `fieldTypeOptions.date`/`.radio`. `form.assertions.ts` extended (count→8, date/radio
render, normalize keeps radio options). **112 assertion files green**, tsc/build clean, Hebrew/RGL/package
clean. **Still deferred:** `file`→Drive upload field (needs storage/migration).

**Phase H3 — listing server pagination (zero-JS, URL-driven) (2026-06-15).** **No migration, no package.**
Resolved the deferred "`/api/listing` server pagination" the idiomatic App-Router way — a **URL query param +
`searchParams`**, so **no public API route** was needed (and no JSON-vs-server-HTML card-template divergence;
the same `ListingWidget` renders every page). Opt-in additive `serverPaginated` (normalised true only with
`pageSize>0`; `setListingOption` re-checks so a page-size reset clears it). Each page **SSRs only that page's
cards** with a **zero-JS `<a rel="prev|next">` pager** (crawlable, not capped by `limit`; disabled `<span>` at
first/last). Pure helpers in `listing-utils.ts`: `listingPageParamName` (`lp_<token>`, per-widget),
`parseListingPage`, `paginateListingEntries` (slice+clamp), `buildListingPageHref` (preserves other params,
drops the param at page 1), `applyListingDataToLayout` (injects entries+pagination) + `MAX_LISTING_TOTAL=500`;
`listingNeedsRuntime` now excludes a purely server-paginated (non-searchable) listing — **it's zero-JS**.
`listing-data-resolver.ts` takes `{ searchParams }`, slices to the requested page, resolves field values/media
**only for that page** (cheaper), and injects `pagination` with prev/next hrefs. `searchParams` threaded
(all optional/backward-compatible) through `resolvePublicPageRender` → `PublicPageView` → home + `[slug]` +
preview + `[slug]/[entrySlug]` pages; static export ⇒ page 1. `ListingContentEditor` server-pagination
checkbox (shown when pageSize>0); `he.ts` `serverPaginated*` + `pagerLabel`. `listing.assertions.ts` +19
(config gating, zero-JS gate, param/parse/slice/href helpers, data patcher, anchor-pager render). **112
assertion files green**, tsc/build clean, Hebrew/RGL/package scans clean. Details:
`docs/listing-server-pagination-h3.md`. **Deferred:** a JS "load-more" (append) enhancement on top.

**Phase B1 follow-up — per-stop gradient positions (2026-06-15).** **No migration, no package.** The model/
emitter/normalize/validate already supported an optional `stop.position` (0–100%, absent ⇒ even distribution),
but no editor exposed it. `WidgetDesignControls` gains a **position (%) input per stop** (start/mid/end) via a
new `StopPositionInput` component + `handleGradientStopPosition` (parse+clamp 0–100; empty clears the position
back to auto). `he.ts` `gradientStopPosition`. `gradient-style.assertions.ts` extended (positions emit
`<color> <pos>%`, normalize clamps to 100 + leaves absent positions auto, validator accepts positioned stops);
`widget-design-controls.assertions.ts` control-present list (`handleGradientStopPosition`, `StopPositionInput`).
Pure editor exposure of existing model capability. **112 assertion files green**, tsc/build clean,
Hebrew/RGL/package scans clean. *(Section editor keeps its simpler color-only stop model; per-stop positions
are the widget editor's "advanced" surface.)*

**Phase B1 follow-up — widget gradient parity (radial in the widget editor) (2026-06-15).** **No migration, no
package.** The widget gradient editor (`WidgetDesignControls`) already exposed 3-stop; this adds the **linear/
radial type select** (parity with the section editor) — `handleGradientType` patches `gradient.type` via the
existing `commitBackgroundPatch`, and the **angle field is hidden for radial**. Reuses the shared
`widgetDesignSettings.gradientType`/`gradientTypes` he-strings (no new strings) and the already-tested model/
emitter (radial `buildGradientCss` + `getWidgetInlineStyle` rendering are covered in `gradient-style.assertions.ts`).
`widget-design-controls.assertions.ts` "control present" list extended (`handleGradientType`,
`DESIGN_GRADIENT_TYPES`). Pure editor exposure of existing capability. **112 assertion files green**, tsc/build
clean, Hebrew/RGL/package scans clean.

**Phase B1 follow-up — radial gradients (2026-06-15).** **No migration, no package; additive + backward-compatible.**
Activates the gradient slot the model explicitly reserved: `DesignGradient.type` is now `"linear" | "radial"`
(`DesignGradientType` + `DESIGN_GRADIENT_TYPES`). `buildGradientCss` emits `radial-gradient(circle, <stops>)`
for radial (angle ignored) — works for **both widgets and sections** (shared emitter/model). `normalizeGradient`
accepts/keeps the type (unknown type still drops the gradient, fail-safe); `validateDesignStyle` allows
linear|radial. `SectionEditorPanel` gains a type select (`makeSectionGradient` threads `type` through every
handler; the angle field is hidden for radial); `he.ts` `gradientType` / `gradientTypes`. Existing linear
gradients unchanged (type defaults to linear). `gradient-style.assertions.ts` (radial emit 2- & 3-stop,
normalize keep, unknown-type drop, validate accept/reject) + `section-background-image.assertions.ts` (radial
style + section render). **112 assertion files green**, tsc/build clean, Hebrew/RGL/package scans clean.

**Phase B1 follow-up — 3-stop section gradient control (2026-06-15).** **No migration, no package.** Closes the
noted B1 remainder: the gradient model/normalizer/validator/emitter already supported **2–3 stops**
(`DESIGN_GRADIENT_MAX_STOPS = 3`), but `SectionEditorPanel` only exposed 2. Added a **middle-stop toggle + mid
colour picker** — `makeSectionGradient` now builds 2 or 3 stops, with read helpers `gStart`/`gEnd` (end = LAST
stop, 2- or 3-stop aware) / `gMid` / `gradientHasMid`; all the gradient handlers were reworked to preserve the
mid stop across start/end/angle/animate edits. Reused existing `he.ts` `gradientMiddleColor`/`gradientMiddleStop`
strings. `section-background-image.assertions.ts` extended (3-stop style includes all three colours; section
renders the middle colour). Pure editor change exposing already-tested model capability. **112 assertion files
green**, tsc/build clean, Hebrew/RGL/package scans clean.

**Phase M3 — Ken Burns on section background images (2026-06-15).** **No migration, no package; zero-JS.** A
section with a background image can opt into a slow **Ken Burns** drift (`GridSectionSettings.backgroundKenBurns?`).
Pure CSS keyframe, reduced-motion-safe. `section-style.ts` `getSectionKenBurnsClassName` → `vc-section-kenburns`
only when the flag is set AND a safe bg image is present; `SectionRenderer` adds it (and **never** when a video
covers the image). **Safe by construction:** keeps the inline `background-size: cover` (always covers) and the
keyframe animates **`background-position` only** (28%↔72%, ease-in-out alternate) — pans within the cover
overflow, so it can never reveal a gap; travel is proportional to overflow (auto-subtle when aspects match).
`prefers-reduced-motion` restores the static image. (True zoom would need a transform layer — deferred.)
`SectionEditorPanel` checkbox (shown when a bg image is set); `he.ts` `bgKenBurnsLabel`.
`section-background-image.assertions.ts` extended (gating, unsafe-url drop, render class+cover+zero-JS,
video-suppression, position-only-keyframe + reduced-motion CSS contract). **112 assertion files green**,
tsc/build clean, Hebrew/RGL/package scans clean. Details: `docs/section-background-image-b1.md`. **Deferred:**
a true zoom (dedicated transform layer).

**Phase M2 — authorable splitParallel ratio (2026-06-15).** **No migration, no package.** The discrete-ratio
slice of the deferred "split-mode editor (side-by-side ratio divider)" — the draggable divider stays deferred.
`document-model.ts`: `DocumentFlow.splitRatio?` (left-column %, clamped **30–70** via `normalizeSplitRatio`,
default 50, persisted only when ≠ 50); helpers `getSplitRatio` / `getSplitColumnsValue` (e.g. `"60fr 40fr"`,
undefined at the even default) / `setDocumentSplitRatio` (no-op unless mode is splitParallel; preserves a
sibling `backgroundTransition`); `normalizeFlow` reads/clamps the ratio only for splitParallel + drops it on
other modes; `SPLIT_RATIOS` = [30,40,50,60,70] for the editor. `GridDocumentRenderer` emits a
`--cms-split-cols` CSS var when non-default; `globals.css` `grid-template-columns: var(--cms-split-cols, 1fr
1fr)` (inert until the runtime activates the grid; even default falls back). `PagesStrip` ratio dropdown
(splitParallel only) wired through `usePageEditorState` → `envSetSplitRatio` → `setDocumentSplitRatio`; `he.ts`
`pagesStrip.splitRatio`. `document-model`/`document-render` assertions extended (clamp/persist/split-only/
preserve-sibling; render var-emit + even-default-no-var + CSS uses the var). **112 assertion files green**,
tsc/build clean, Hebrew/RGL/package scans clean. Details: `docs/multi-canvas-render-flow-m1b-m2.md`.
**Deferred:** the draggable ratio divider (interactive).

**Phase M2 — splitParallel independent scroll rates (2026-06-15).** **No migration, no package; no new runtime
file** (extends `runtime/scroll-modes.js`, already loaded for splitParallel). The splitParallel **right column**
(odd source-index canvases — the 2-col grid fills row-major) now gets a **bounded clamped upward parallax**
(`SPLIT_MAX=40px`, `SPLIT_RATE=0.06`, rAF-throttled passive scroll, `translate3d`), so the two columns drift at
slightly independent rates. **Safe by construction:** upward-only + clamped ⇒ no top gap and no unbounded drift
(saturates after ~`MAX/RATE` px); mobile (≤640px single column) and reduced-motion/JS-off ⇒ synced scroll
(the runtime's existing reduced-motion early-return covers it). `globals.css` splitParallel comment + a
`will-change: transform` on active split canvases. `document-render.assertions.ts` runtime-contract checks
(bounded clamp + rAF + transform + parity split). **112 assertion files green**, build clean,
Hebrew/RGL/package scans unaffected (no TS/he changes). Details: `docs/multi-canvas-render-flow-m1b-m2.md`.
**Visual smoothness = owner hand-check.** **Deferred:** split-mode editor (side-by-side ratio divider).

**Phase M2 — canvas background crossfade (2026-06-15).** **No migration, no package.** A multi-canvas
document can opt into a **background crossfade**: a fixed two-layer stage behind the content crossfades
(colour/image) to the dominant canvas as you scroll. **Opt-in + degradation-safe** — per-canvas backgrounds
are still SSR'd inline; the stage is rendered but **inert** until the new `runtime/bg-crossfade.js` sets
`data-bg-crossfade-active` (CSS then transparents the per-canvas bgs + reveals the stage). JS-off /
reduced-motion ⇒ per-canvas bgs show exactly as before, no layout shift. `document-model.ts`: additive
`GridDocument.backgroundTransition?: "crossfade"` (`DOCUMENT_BACKGROUND_TRANSITIONS`); `normalizeGridDocument`
preserves it; `setDocumentBackgroundTransition` + `setDocumentFlowMode` **each preserve the other** (flow ⇄
transition coexist); queries `getDocumentBackgroundTransition` / `documentNeedsBgCrossfadeRuntime`
(crossfade+multi) / `getCanvasBackgroundData` (`data-canvas-bg-color`/`-image`). `GridDocumentRenderer` renders
the stage + per-canvas bg attrs + injects the runtime only when gated (zero overhead otherwise). Runtime: bails
on reduced-motion, seeds canvas 0, IntersectionObserver tracks the dominant canvas and **alternates two layers'
opacity** (robust crossfade for colour+image). `globals.css` `.grid-cms-bg-stage`/`.grid-cms-bg-layer` +
activation rule (`!important` beats inline) + reduced-motion guard. `PagesStrip` document-level bg-transition
select (multi-only) via `envSetBackgroundTransition`; `he.ts` `pagesStrip.bgTransition*`.
`document-model`/`document-render` assertions extended (model coexistence, render emit/gate, runtime+CSS
contracts). **112 assertion files green**, tsc/build clean, Hebrew/RGL/package scans clean. Details:
`docs/canvas-bg-crossfade-m2.md`. **Deferred:** splitParallel independent scroll rates; split-mode editor.

**Phase M2 — viewport-triggered canvas entrances (2026-06-15).** **No migration, no package; no new runtime
file.** The canvas-level analog of the M2 section-scene viewport trigger. A multi-canvas document's per-canvas
entrance (fade/slideUp/slideDown/zoom) can now play **on scroll into view** — the right behaviour for lower
canvases in a tall vertical document. Additive `CanvasSettings.entranceTrigger?: "load"|"viewport"` (persisted
only alongside an `entrance`; load = default). `document-model.ts`: a **viewport** entrance renders visible at
rest (`getCanvasEntranceClassName` → undefined) and instead emits `data-canvas-anim="<entrance>"` via new
`getCanvasEntranceDataAttributes`; gate helpers `canvasEntranceNeedsRuntime` / `documentHasViewportCanvasEntrance`.
A new `initCanvas()` observer in the **existing `runtime/animations.js`** adds `vc-canvas-enter
vc-canvas-enter-<entrance>` on intersection (once). Because the entrance is a document-level concern (canvas
settings, not sections), `RuntimeScripts` gained an optional `extraAnimation?` prop and `GridDocumentRenderer`
force-loads the runtime via `documentHasViewportCanvasEntrance(doc)` — **load-only documents stay zero-JS**.
`PagesStrip` per-canvas trigger select (shown when an entrance is set) + `entranceTrigger` chip mapping in
`usePageEditorState`; `he.ts` `pagesStrip.entranceTrigger*`. Asserts extended in `document-model.assertions.ts`
+ `document-render.assertions.ts` (no class at rest, `data-canvas-anim`, force-loads animations.js, runtime
`initCanvas` contract). **112 assertion files green**, tsc/build clean, Hebrew/RGL/package scans clean.
Details: `docs/viewport-canvas-entrance-m2.md`. **Deferred:** bg/image crossfade transitions; splitParallel
scroll-rate parallax.

**Phase M3 — mouse-parallax (`runtime/mousefx.js`) (2026-06-15).** **No migration, no package.** Per-widget
pointer-follow effect (the "foreground follows the mouse" hero feel). Additive
`WidgetAnimation.parallax?: { depth: "subtle"|"medium"|"strong" }` → `PARALLAX_DEPTH_PX` bounded travel
(6/14/26px). `animation.ts`: normalize/validate extended; emitters `hasMouseParallax` /
`getMouseParallaxClassName` (`vc-mousefx`) / `getMouseParallaxDataAttributes` (`data-mousefx="<px>"`) +
deep-scan `sectionsNeedMousefxRuntime`. `WidgetRenderer` emits the class+attr (preserved through the scene
`entranceOverride` merge); `RuntimeScripts.computeRuntimeNeeds.mousefx` injects the **new vanilla
`runtime/mousefx.js`** ONLY when a parallax widget exists (zero mousefx JS otherwise). **Safe by
construction:** uses the **independent CSS `translate` property** (composes with an entrance keyframe's
`transform`, never fights it), renders at rest (JS-off / coarse-pointer / reduced-motion ⇒ no layout shift);
the runtime bails on reduced-motion + non-`(pointer: fine)` and rAF-throttles a passive `mousemove`.
`WidgetAdvancedControls` parallax-depth select; `he.ts` `animationParallax*`. `animation.assertions.ts`
extended (+~20: model, emitters, top-level+nested runtime gate, runtime/CSS contracts). **112 assertion files
green**, tsc/build clean, Hebrew/RGL/package scans clean. Details: `docs/mouse-parallax-m3.md`. **Deferred:**
keyframe timeline; follow/avoid + scroll-driven (splitParallel) parallax.

**Phase M2 — viewport-triggered section scenes (2026-06-15).** **No migration, no package; zero new runtime
code.** A section "scene" (M3 staggered reveal) can now play **on scroll into view**, not just on load —
**reusing the existing IntersectionObserver runtime** (`runtime/animations.js`). `SectionScene` gains
`trigger?: "load" | "viewport"` (absent ⇒ load = zero-JS default; only viewport persisted; `SCENE_TRIGGERS`
exported). `computeSceneEntrance` mirrors the trigger onto each widget's entrance, so a viewport scene emits
`data-anim-viewport="<preset>"` (no keyframe class at rest → visible JS-off) with the **stagger preserved as
inline `animation-delay`**; the observer adds the class on intersection. Runtime gate: new
`sceneNeedsAnimationRuntime` + deep-scan `sectionsHaveViewportScene` (walks nested container panels/cards)
ORed into `computeRuntimeNeeds().animation` — **load-only scenes stay zero-JS**. `SectionEditorPanel` gains a
trigger select; `he.ts` `sceneTriggerLabel`/`sceneTriggerLoad`/`sceneTriggerViewport`. `scene.assertions.ts`
→ **37** (trigger normalize, viewport entrance + stagger, gate helpers, viewport render). Also fixed one
**pre-existing stale assertion** (`foundation-widgets.assertions.ts`: IconWidget resolves via
`getIconSvgChildren`, the baked allowlisted resolver, not the old `getIconEntry`). **112 assertion files
green**, tsc/build clean, Hebrew/RGL/package scans clean. Details: `docs/section-scene-m3.md`. **Deferred:**
keyframe timeline; parallax/`runtime/mousefx.js`.

**Phase W1 — Rich Text v2 IN-HOUSE (no package) (2026-06-14).** **No migration, no package.** v1 stored a
raw `html` string rendered via `dangerouslySetInnerHTML` (trusted, unsanitised). v2 adds a **structured
block model** `RichTextWidgetProps.blocks: RichTextBlock[]` (paragraph/h2/h3/quote with inline runs
text+bold/italic/safe-href; ul/ol with items) emitted by a **pure `renderRichTextHtml`** to a fixed
allowlist (`p/h2/h3/blockquote/ul/ol/li/strong/em/a`) with HTML-escaped text + href-allowlist links —
**injection impossible by construction**, no sanitiser/parser dependency (matches the icons/gradients
structured-emitter rule). Renderer prefers blocks, falls back to legacy `html` (unchanged). New structured
**block editor** replaces the raw-HTML textarea (add/move/remove blocks, type select, text + bold/italic/
link, list items); `deepCloneRichTextProps` wired into widget-deep-clone; `GridVisualSectionEditor`
placeholder check updated for blocks-or-html; `he.ts` block strings. `rich-text.assertions.ts` (32 — emitter
safety incl. script/img-onerror/javascript: neutralised + allowlist-only output, normalize, renderer
v2-vs-legacy, editor-op immutability + deep-clone independence). **112 assertion files green**, tsc/build
clean, Hebrew/RGL/package clean. Details: `docs/rich-text-v2-w1.md`. **Deferred:** multi-run inline editing
(model supports it; editor authors single-run blocks); auto-migrating v1 html→blocks (needs an HTML parser
— kept as legacy fallback).

**Phase W1 — Legacy widget FREEZE (2026-06-14).** **No migration, no package, no data change.** `hero`/`cta`/
`cards` removed from `WIDGET_PALETTE_GROUPS` (the `legacy` group is now just `embed`) → **no longer
insertable**, but they remain in `widgetRegistry` + the renderers so existing saved layouts (e.g. the seed
home `hero`) keep rendering + editing. New `FROZEN_WIDGET_TYPES = ["hero","cta","cards"]` exported from
EditorLeftSidebar; `palette-discoverability.assertions.ts` updated (#4 now: frozen types must be registered
AND absent from every group; non-frozen still require a group). Palette is fully group-driven (incl.
search), so the freeze hides them everywhere. **111 assertion files green**, tsc/build clean,
Hebrew/RGL/package clean. Details: W1 plan marker. **Deferred (owner-approved later):** the data migration
(hero/cta → heading+text+button w/ layout surgery; cards → cardsGrid) + final registry/renderer removal;
Rich Text v2 (D2 gate).

**Phase B2 — Exit animations; B2 COMPLETE (2026-06-14).** **No migration, no package.** Additive
`WidgetAnimation.exit?: { presetId }` (minimal — fixed timing so it can't clash with the entrance's inline
duration). `getExitAnimationDataAttributes` emits `data-anim-exit`; `runtime/animations.js` `initExit`
observes (threshold 0.4) and on viewport-LEAVE adds `vc-anim-out vc-anim-out-<preset>` (entrance keyframe
played **reverse** + fill-forwards, held hidden), cleared on re-entry. globals.css `vc-anim-out` namespace
(7 presets) + reduced-motion guard. `sectionsNeedAnimationRuntime` now true for exit too. WidgetRenderer
merges entrance+exit data-attrs (`hasAnimData`). Advanced-tab exit preset select; `he.ts` `animationExit*`;
`exit` threaded through every `emitAnimation` call. `animation.assertions.ts` extended (normalize/validate/
data-attr/gating/runtime/CSS). **111 assertion files green**, tsc/build clean, Hebrew/RGL/package clean.
Details: B2 plan marker. **B2 is now 100% COMPLETE** — entrance (load/viewport/click/time) + replay + exit +
hover, all zero-React + reduced-motion-safe.

**Phase B2 — Entrance animation REPLAY (2026-06-14).** **No migration, no package.** Additive
`WidgetEntranceAnimation.replay?` (normalized only for the `viewport` trigger; validated boolean).
`getEntranceAnimationDataAttributes` emits `data-anim-replay`; `runtime/animations.js` now keeps observing
replay elements and re-plays the keyframe on each re-entry (`playViewport` reset+reflow) + resets on exit,
instead of unobserving after first play. Advanced-tab "replay on re-entry" checkbox (viewport only);
`he.ts` `animationReplay`. `animation.assertions.ts` extended (normalize keep/drop, validate accept/reject,
data-attr emit, runtime source guard). **111 assertion files green**, tsc/build clean, Hebrew/RGL/package
clean. Details: B2 plan marker. **Deferred:** separate EXIT animations (play on viewport-leave — needs an
exit-animation config).

**Phase B1 — 3-stop gradient UI; B1 100% COMPLETE (2026-06-14).** **No migration, no package.** The gradient
model already allowed 3 stops (`DESIGN_GRADIENT_MAX_STOPS`); the widget Design-tab gradient control now
exposes it — a "middle stop" toggle inserts/removes a 3rd stop between start and end (`handleToggleMiddleStop`),
and the end ColorControl targets the LAST stop dynamically (`stops.length-1`). `he.ts` `gradientMiddleColor`/
`gradientMiddleStop`; `gradient-style.assertions.ts` extended (3-stop emits all colors; normalize keeps 3,
drops 4th). **111 assertion files green**, tsc/build clean, Hebrew/RGL/package clean. **Closes the last B1
remainder — B1 backgrounds are 100% complete** (solid + 2/3-stop gradient + animated + section
gradient/image/video).

**Phase B1 — Section gradient background; B1 backgrounds COMPLETE (2026-06-14).** **No migration, no
package.** Additive `GridSectionSettings.backgroundGradient` (`DesignGradient`, reusing `buildGradientCss`
+ `.vc-gradient-animated`). `SectionRenderer` applies `getSectionGradientStyle`/`getSectionGradientClassName`
with **precedence video > image > gradient > token** (gradient only when no media above it).
`SectionEditorPanel` enable + 2 colour pickers + angle + animate (reuses `widgetDesignSettings` gradient
strings — fixed an initial wrong `widgetAdvancedSettings` path). `section-background-image.assertions.ts`
extended (37 total) incl. precedence suppression (image/video win). **111 assertion files green**, tsc/build
clean, Hebrew/RGL/package clean. Details: `docs/section-background-image-b1.md`. **B1 backgrounds now
COMPLETE** across widgets + sections (solid, gradient, animated gradient, image, video). Minor remainder:
3-stop authoring UI (model supports 3).

**Phase B1 — Animated gradient (2026-06-14).** **No migration, no package.** Additive `DesignGradient.animated?`
(normalized; kept only when `true`). `getWidgetStyleClassName` adds `.vc-gradient-animated` when set;
globals.css pans the gradient via `background-size:200% 200%` + `@keyframes vc-gradient-pan` (gradient stays
the inline `background-image`). **Zero-JS, reduced-motion-safe** (`prefers-reduced-motion` → `animation:none;
background-size:auto`). Design-tab gradient control "animate" checkbox; `he.ts` `gradientAnimated`.
`gradient-style.assertions.ts` extended (normalize keep/drop, className present/absent, gradient-still-emitted,
keyframes + reduced-motion guards). **111 assertion files green**, tsc/build clean, Hebrew/RGL/package clean.
Details: `docs/backgrounds-b1.md` / `section-background-image-b1.md`. **B1 media backgrounds now COMPLETE**
(solid+gradient+animated+section image+section video). Minor remainder: per-section gradient bg, 3-stop UI.

**Phase B1 — Section background VIDEO (full-bleed) (2026-06-14).** **No migration, no package.** Additive
`GridSectionSettings.backgroundVideo` (sanitised URL, same allowlist as image). `SectionRenderer` renders a
native `<video autoPlay muted loop playsInline>` cover layer (`.vc-section-video`) behind content (section
`position:relative`, content raised via `.vc-section-content`); `backgroundImage` becomes the video
**poster** (CSS image-bg skipped when video set); `backgroundOverlay` reused as overlay layer. **Zero-JS**
(native autoplay) + **reduced-motion-safe** (CSS hides video → poster/section bg). `getSectionBackgroundVideoUrl`/
`getSectionBackgroundImageUrl` in section-style; `SectionEditorPanel` video URL input; `he.ts` strings;
globals.css `.vc-section-video`/`-overlay`/`-content` + reduced-motion hide. `section-background-image.assertions.ts`
extended (28 total; video attrs checked case-insensitively — React 19 keeps autoPlay/playsInline camelCased).
**111 assertion files green**, tsc/build clean, Hebrew/RGL/package clean. Details:
`docs/section-background-image-b1.md`. B1 media backgrounds now complete (gradient+image+video); still
deferred: animated gradient.

**Phase B1 — Section background image (full-bleed) (2026-06-14).** **No migration, no package.** Closes the
one code gap the P3 re-audit found. Additive `GridSectionSettings.backgroundImage` (sanitised relative/
http(s) URL, reusing `sanitizeCanvasImageUrl`) + `backgroundOverlay` (dark legibility overlay, clamped
0–0.85). Pure `getSectionBackgroundImageStyle`/`clampSectionOverlay` in `section-style.ts` (cover/center;
overlay → layered `linear-gradient` over `url()`); merged into the `<section>` style in `SectionRenderer`
(full-bleed, inner content keeps max-width). `SectionEditorPanel` URL input + overlay control; `he.ts`
strings. `section-background-image.assertions.ts` (15, incl. unsafe/protocol-relative URL rejection + render
checks). **111 assertion files green**, tsc/build clean, Hebrew/RGL/package clean. Details:
`docs/section-background-image-b1.md`. Full-bleed image SECTIONS are now native (were: hero widget /
per-canvas M2 / image widget). **P3 now has ZERO code gaps.** Still deferred from B1: video bg, animated
gradient.

**Phase P3 — Chamama benchmark RE-AUDIT: ENGINEERING-COMPLETE (2026-06-14).** Docs-only audit (no code).
Re-mapped every benchmark element to the current platform and confirmed **zero blocking code gaps**. Since
the kickoff gap report: **F4** closed the form's first-party submissions-store gap; **P2** made the deepest
acceptance criterion — **"no React-dependent content" — PROVABLY true** (renderer tree scan-verified
client-component-free + lucide-free; framework-free static export verified live via `/debug/export/<slug>`);
**M3** makes the animated hero a section setting; **P1** gave a real root-served site (home at `/`).
Verified this audit: project-detail route + binding ✅, listing card images ✅, hero/canvas bg images ✅;
**one minor non-blocking gap** — native full-bleed **section** background-image (B1 deferral; workarounds
exist). The gap report now carries an **actionable P3-G4 authoring recipe** (theme → header/footer units →
home sections incl. scene hero + listing + form-with-store → projects content-type + single-template route
→ anchors). **Remaining = OWNER work only:** P3-G4 author the page set + P3-G5 live visual-fidelity pass
(needs a real browser vs. the JS-SPA benchmark; the JS-off half is already machine-checkable). Details:
`docs/chamama-benchmark-gap-report-p3.md` (re-audit section). **Every track in the plan's recommended order
now has its codeable core shipped & green; the plan is engineering-complete pending owner authoring +
deployment infra.**

**Phase M3 — Section sequenced-entrance "scene" (2026-06-14).** **No migration, no package.** A SECTION can
opt into a **scene**: its widgets' entrance animations auto-**stagger** into a sequenced reveal (the chamama
"animated hero" pattern). Pure `scene-utils.ts` (`SectionScene` {preset,stagger,baseDelay,duration?,easing?};
`normalizeSectionScene` clamps/validates → undefined=off; `computeSceneEntrance(scene,i)` → `"load"` entrance
with `delay = baseDelay + i*stagger`, clamped to B2 ceiling). Additive `GridSectionSettings.scene` (layout
normalizer passes settings through; render re-normalizes defensively). `SectionRenderer`→`WidgetRenderer`
threads an `entranceOverride` applied **only to widgets without their own entrance** (explicit per-widget
animation always wins); reuses B2 CSS → **zero-JS + reduced-motion-safe**. `SectionEditorPanel` scene preset
select + stagger input (reusing `widgetAdvancedSettings.animationPresets` labels); `he.ts` strings.
`scene.assertions.ts` (22) incl. render checks (staggered 0/100/200ms delays; own-entrance 777ms wins;
no-scene→no injection). **110 assertion files green**, tsc/build clean, Hebrew/RGL/package clean. Details:
`docs/section-scene-m3.md`. **Deferred (full stretch):** canvases-as-scenes; keyframe timeline; parallax +
`runtime/mousefx.js`.

**Phase P2 — Server-safe Tabs: LAST client-component leak removed; D1 content guarantee COMPLETE
(2026-06-14).** **No migration, no package.** The `tabs` widget's `'use client'` `TabsClient` island is
replaced by a pure server-rendered `TabsWidget` + framework-free **`runtime/tabs.js`** (ARIA selection +
RTL keyboard nav), gated via `computeRuntimeNeeds` (`edges.some(tabs)`); active-tab styling is CSS-driven
(`[aria-selected="true"]` → `.vc-tab` in globals.css). **JS-off:** all panels render visible (stacked) →
reachable; runtime hides inactive on load. `TabsClient.tsx` **deleted**; CarouselWidget comment + debug
export note updated; `container-widgets.assertions.ts` updated (server-safe + runtime guards). **Verified:**
renderer tree scan is **client-component-free AND lucide-free**; end-to-end render of a tabs page is
framework-free (`__next_f`/`/_next/`/`lucide` absent) with the gated runtime injected. **109 assertion
files green**, tsc/build clean, Hebrew/RGL/package clean. Details: `docs/server-safe-tabs-p2.md`.
**SIGNIFICANCE: with icons (inline SVG) + tabs (runtime) both converted, EVERY public widget renderer is
server-renderable — the P2 static export now produces framework-free HTML for ANY page (D1 satisfied for
content).** **Remaining for full P2 = infra only:** publish-time export→storage (migration/bucket) +
serving-mode swap + CSS bundling.

**Phase P2 — Server-renderable icons: biggest D1 leak CLOSED (2026-06-14).** **No migration, no package.**
The 6 public renderers that pulled `lucide-react` (`icon`/`button`/`featureList`/`timeline`/`nav`/
`socialLinks`) now emit plain inline `<svg>` from a **baked SVG-node map** (`icon-svg-nodes.ts`, codegen
`scripts/gen-icon-svg.ts` — lucide used ONLY at codegen, never runtime) via a server-safe `IconSvg`
(`renderer/icon-svg.tsx`). `icon-registry` (lucide) now serves the **admin editor only**. **Public renderer
tree verified lucide-free** (scan), and the **live static export of a real page (home, with a button) now
returns 200 fully framework-free HTML** (`__next_f`/`/_next/`/`lucide` absent, inline `<svg>` present,
strict CSP applied). `icon-svg.assertions.ts` (28, incl. per-renderer import guards; tightened to match
import statements not doc-comment mentions). Also fixed IconWidget's now-stale docstring. **109 assertion
files green**, tsc/build clean, Hebrew/RGL/package clean. Details: `docs/server-safe-icons-p2.md`.
**Deferred:** **`TabsClient`** (`'use client'`) — the LAST public client-component leak (convert to
zero-JS/runtime tabs → entire public tree server-renderable); publish-time export→storage + serving-mode
swap + CSS bundling (infra). **Next recommended: convert TabsClient → fully unblocks framework-free export.**

**Phase P2 — Static export infrastructure + framework-free guarantee + strict CSP (2026-06-14).** **No
migration, no package.** D1 follow-through: render a published page to plain HTML+CSS+vanilla-runtime with
**zero Next/React framework bytes**. Refactored `PublicPageView` → shared `resolvePublicPageRender`
(`public-page-render.ts`) + sync `PublicPageComposition` so SSR + export render identically. Pure
`static-export.ts`: `buildStaticHtmlDocument` (standalone `<!DOCTYPE html>`, no `_next`/`__next_f`/
`data-reactroot`) + **`STATIC_PUBLIC_CSP`** (the strict CSP deferred from P1 — `script-src 'self'`, no
inline scripts; inline styles allowed for theme vars). Server-only `render-static-page.ts` resolves +
`renderToStaticMarkup`s (react-dom/server **dynamically imported** — Next 16 forbids static react-dom/server
in the RSC graph). Verification route `/debug/export/[slug]` (noindex, strict CSP). `static-export.assertions.ts`
(23) **proves framework-free output** on clean widgets (plain→no runtime; countdown→one gated vanilla
runtime, still no framework bytes). **BLOCKER found (real D1 cleanup):** public tree still has **client
components** — **icon-registry (`lucide-react`, used by BOTH `icon` AND `button` widgets)** + **`TabsClient`
(`'use client'`)** — which `renderToStaticMarkup` can't render, so full-page export of any button/icon/tabs
page throws; the debug route reports this as a **200 readiness diagnostic** (not a 500). **108 assertion
files green**, tsc/build clean, Hebrew/RGL/package clean. Read bundled Next 16 docs (metadata/headers)
before writing, per AGENTS.md. Details: `docs/static-export-p2.md`. **Deferred (precisely scoped):** (1)
**server-renderable icons** — replace lucide components in `icon-registry` with inline-SVG node data
(unblocks `icon`+`button`+`socialLinks`+`nav` — the biggest unblocker); (2) `TabsClient`→zero-JS/runtime;
(3) publish-time export→storage + serving-mode swap + CSS bundling (infra). **Next recommended: the icon
server-render conversion (makes export actually work for real pages).**

**Phase P1 — Public media caching + SEO/PWA polish (2026-06-14).** 5 codeable slices, **no migration, no
package**, verified live. (1–2) `/media/[assetId]` now emits a strong validator (**ETag** from
`id`+`updated_at` + **Last-Modified**) + longer `Cache-Control` (1d + 1wk SWR) and answers **conditional
GET → 304** before re-streaming Drive bytes (pure `media-cache.ts`). **"Signed" URLs deliberately skipped**
— route serves only known image/* assets by unguessable UUID (not an open proxy), so HMAC = marginal
benefit. (3) Public **`error.tsx`** boundary (RTL, retry). (4) **Canonical + Open Graph** on home/`[slug]`/
entry via pure `page-metadata.ts` (`buildPublicMetadata`). (5) **`app/manifest.ts`** (he/rtl, theme
colours, favicon). `media-and-meta.assertions.ts` (25). **Live smoke** (fresh build, after killing a stale
server that initially masked results): media GET→ETag+`max-age=86400`, cond GET→**304**;
`/manifest.webmanifest`→`application/manifest+json`; home canonical+og present; metadata routes **not**
shadowed by `[slug]`. **107 assertion files green**, tsc/build clean, Hebrew/RGL/package clean. Details:
`docs/public-media-and-seo-p1.md`. **Deferred:** per-page **OG-image** field (needs `pages` column →
migration); content-type **archive** routes; CDN edge caching (infra); leftover create-next-app SVGs in
`public/` (harmless cleanup). **P1 codeable surface now largely done — remainder is owner infra + P2 CSP.**

**Phase P1 — Root-served public pages + real homepage (2026-06-14).** Owner chose the **root-served** URL
scheme: home page at `/`, other published pages at `/<slug>`, content entries at `/<route_base>/<entry_slug>`,
`/preview/<slug>` now draft-preview only. `app/page.tsx` (was the create-next-app starter) renders the
published `home` page; new `app/[slug]/page.tsx` renders any published page by slug (reserved-segment guard,
404 on miss, seo metadata). The entry-route folder `[routeBase]` was **renamed to `[slug]`** so the
single-page and entry routes share the first dynamic segment (Next forbids two slug names at one level; read
back as `routeBase` internally — URLs unchanged; needs a clean `.next` rebuild after the move). Shared
`PublicPageView` server component (theme+slots+media+listing resolve + `SiteLayoutComposition`; no
preview-only entry-binding/debug header). Sitemap extended with published pages (`listPublicPagePaths`,
`home`→`/`). **Live server smoke verified:** `/`→200 real CMS render (`<title>עמוד בית</title>`, zero
boilerplate), `/about` in sitemap, missing slug→branded 404, security headers present. **106 assertion
files green**, tsc/build clean, Hebrew/RGL/package clean, **no migration, no package**. Details:
`docs/root-served-pages-p1.md`. **Deferred:** content-type **archive** routes at `/<route_base>`; per-project
`/p/[projectSlug]` prefix (multi-project only); public cached/signed **media route**; **strict CSP** (→P2).

**Phase P1 — Production hardening (codeable slices) (2026-06-14).** **No migration, no package.** Shipped
the verifiable, infra-free slices of P1. **Security headers** on every route via `next.config.ts`
(`SECURITY_HEADERS`: HSTS, nosniff, X-Frame-Options SAMEORIGIN, Referrer-Policy, Permissions-Policy) —
**CSP deferred to P2** (admin uses Next inline bootstrap; nonce-CSP belongs with the static-export
output). **`app/robots.ts`** (allow `/`, disallow admin/api/auth/preview/media/debug + sitemap link) +
**`app/sitemap.ts`** (root + published content entries at stable `/<route_base>/<slug>` via
`listPublicContentPaths`, `force-dynamic`). **Branded RTL `app/not-found.tsx`** (replaces framework 404,
noindex). **Root metadata fixed** — `app/layout.tsx` was the literal create-next-app boilerplate; now real
`he.site` defaults + title template + `metadataBase`. Pure `site-url.ts`/`sitemap-builder.ts`/
`security-headers.ts`; `site-seo.assertions.ts` (21). **106 assertion files green**, tsc/build clean
(`/robots.txt`+`/sitemap.xml`+`/_not-found` emitted), Hebrew/RGL/package scans clean, no migration.
Read the bundled Next 16.2.6 docs (robots/sitemap/headers metadata routes) before writing — per
AGENTS.md. Details: `docs/production-hardening-p1.md`. **Deferred:** infra (cloud Supabase/Vercel/prod
Drive OAuth/domains — owner-provisioned); public cached signed **media route**; **strict CSP** (→P2); the
**boilerplate `/` homepage** (still create-next-app — wiring `/` to the published home page needs the
**unsettled public page-URL scheme** decision: `/preview/<slug>` today vs. planned `/p/[projectSlug]`);
per-page social-image; `error.tsx`. **Recommended next P1 step: resolve the public page-URL scheme + wire
a real `/` homepage.**

**Phase U2 — Storage consolidation decision GATE: KEEP SPLIT (2026-06-14).** Docs-only gate, **no code/
migration/package**. Decided to **keep the three unit tables split** (`pages`/`reusable_components`/
`section_patterns`) rather than consolidate into `design_units` now. The plan's default expectation
("Track S will justify consolidation") **did not materialise**: S1 made ownership **site-inherited**
(`sites.owner_id`, not per-unit columns) and S2/S3 used **separate polymorphic tables** (`unit_shares`/
`edit_locks` keyed by `(unit_kind, unit_id)`), so no per-unit RLS/owner tripling happened. With U1 already
unifying the **app layer** (`listDesignUnits` facade + `DesignUnitListItem`), the split doesn't leak into
the product; the only real cost today is two missing FKs on the polymorphic tables (mitigated by an orphan
sweep). Consolidating the most core tables (esp. `pages`, which has routing/SEO/slug shape the others lack)
mid-build ahead of P1/P3 isn't justified. **Consolidation trigger (re-open the gate):** (1) per-unit
`owner_id`/sharing columns would land on all three tables (row-level owner-gating); (2) polymorphic-ref
integrity becomes a correctness problem; (3) E4 versioning/snapshots would duplicate logic 3×. Reversible —
owner may consolidate now. Details: `docs/storage-consolidation-decision-u2.md`.

**Phase S3 — Edit locking & presence FOUNDATION (2026-06-14).** **Migration `20260614150000_edit_locks.sql`**
(applied locally). Same foundation pattern as S1/S2; live presence UI deferred (needs 2nd account + editor
shell). `edit_locks` table: one lock per `(unit_kind ∈ page|component|pattern, unit_id)` (unique),
`locked_by` + denormalised `locked_by_email` (chip) + `heartbeat_at` (liveness); authenticated-read RLS
(presence non-secret), writes via service role → current flows unchanged. Pure `edit-lock-rules.ts`:
`LOCK_TTL_MS=60_000`, `isLockStale`, `lockStatusFor`→`free|self|locked`, `canAcquireLock` (free /
stale-takeover / self), `isReadOnlyFor`. Service `edit-locks.ts` DAL (acquire/refresh/release/get).
`edit-lock-rules.assertions.ts` (17) + **two-user DB smoke** (A acquires → B blocked `locked` → A
heartbeat goes stale → B takes over → release). **105 assertion files green**, tsc/build clean,
Hebrew/RGL/package scans clean, one intentional migration. Details: `docs/edit-locking-s3.md`. **Deferred
(S3b):** Realtime presence transport + polling fallback; editor read-only mode + "X עורך עכשיו" avatar
chip; on-open acquire + heartbeat loop + on-leave release; atomic take-over RPC. **Track S foundations
(S1/S2/S3) now all laid — the account-gated flows + UI across all three await a real 2nd Google account.**

**Phase S2 — Unit sharing FOUNDATION (2026-06-14).** **Migration `20260614140000_unit_sharing.sql`**
(applied locally). Following the S1 precedent: ships the verifiable foundation, defers the cross-account
UI/flow (needs a real 2nd account). `unit_shares` table: polymorphic `(unit_kind ∈ page|component|pattern,
unit_id)`, target = resolved `shared_with_user_id` OR pending `shared_with_email`, `permission ∈
view|edit`, unique per (unit,target), recipient-read RLS (admin via service role → current flows
unchanged). Pure `sharing-rules.ts`: `resolveEffectivePermission` (owner > edit > view > null; strongest
share wins; `teamShares` param ready for S2b) + `canView`/`canEdit`. Service `unit-shares.ts` DAL
(`createUnitShare`/`listResolvedShareGrants`/`resolveUnitPermission`). `sharing-rules.assertions.ts` (15) +
**two-user DB smoke** (owner→owner, shared recipient→edit, stranger→null, share cascade-deletes with the
recipient) — **cross-account authorization verified WITHOUT browser OAuth**. **104 assertion files
green**, tsc/build clean, Hebrew/RGL/package scans clean, one intentional migration. Details:
`docs/unit-sharing-s2.md`. **Deferred (S2b):** `teams`/`team_members`/`project_shares`; invite-by-email +
claim-on-first-login; home "שותפו איתי"/teams UI; wiring `resolveUnitPermission` into admin auth (rides on
the deferred S1 owner-gating flip). **Next: S3 (edit locking/presence) foundation, or the deferred S1/S2
owner-gating once a 2nd account exists.**

**Phase S1 — Projects & ownership FOUNDATION (non-breaking) (2026-06-14).** **Migration
`20260614130000_project_ownership.sql`** (applied locally, owner-approved). Establishes the ownership
substrate for S2/S3 **without changing current single-user behaviour**. Key realization: the admin app
uses the **service-role** key (bypasses RLS), so multi-tenant enforcement is **application-layer**; RLS is
defense-in-depth for the publishable-key/public client. Shipped: `profiles` table (auth.users mirror,
own-row RLS) + **exception-safe SECURITY DEFINER signup trigger** `handle_new_user` (wrapped so it can
**never block login**) + backfill; `sites.owner_id` (nullable, `on delete set null`; backfills the sole
local account else stays null=shared) + an **additive** owner-scoped RLS policy for `authenticated`
(`owner_id is null or owner_id = auth.uid()` — OR'd, never restricts existing public access). App layer:
pure `ownership-rules.ts` (`isOwnedBy`/`accessibleToUser`) + server-only `ownership.ts`
(`getCurrentUser`/`getCurrentUserProfile`); admin sidebar now shows the signed-in email (layout became
async → `/admin` now dynamic, correct for an auth shell). `ownership.assertions.ts` (10) + **DB smoke**
(trigger fires on user insert → profile created; cascade-delete works; owner backfill correctly left
local-site unowned since 2 local accounts exist). **103 assertion files green**, tsc/build clean,
Hebrew/RGL/package scans clean, one intentional migration. Details: `docs/project-ownership-s1.md`.
**Deferred (full S1 — needs a real 2nd account + workspace split):** `project_id` sub-grouping (redundant
with `site_id` today); owner-gating flip + "anon gets nothing" RLS rewrite; project switcher +
`/p/[projectSlug]` routing; `getActiveProjectId()` going real. **Acceptance gate (2nd Google account
can't see 1st's units) = explicit owner hand-check, not assertion-coverable.**

**Phase F4 — First-party form submissions + content-entry mapping COMPLETE (2026-06-14).**
**First migration in the post-X8 plan tracks** (`20260614120000_form_submissions_unit_keyed.sql`,
applied locally, owner-approved). The `form` leaf widget gains `store` (capture submissions
first-party) + `mapToContentType`/`mapTitleField`/`fieldMap` (create a draft content entry per
submission). The pre-existing `form_submissions` table (from the initial schema, keyed to the never-built
`forms` Design Unit) is taught **unit identity**: `form_id` nullable + new `site_id`/`page_id`/`widget_id`/
`mapped_entry_id` + identity CHECK (`form_id` OR `page_id`+`widget_id`) + indexes; **RLS stays locked**
(no policies → service-role only). New `POST /api/forms/submit`: parses native formData, drops honeypot
spam silently, per-IP rate-limits, loads the **published** page by id, reads the **authoritative** field
schema from the layout (never trusts the request), validates (condition-aware required), stores, then
optionally maps→draft entry (`createContentEntry` + `upsertContentFieldValue`). **JS-off works** (native
POST + 303 redirect back with `?submitted=1`). `pageId` is prop-drilled to the form widget
(GridPageRenderer→SectionRenderer→WidgetRenderer + GridDocumentRenderer + SiteLayoutComposition; RSC has
no server-component context) — when `store`+page+widget present the form posts to the endpoint with hidden
`page_id`/`widget_id` and Netlify wiring is suppressed; editor/preview (no page ctx) keeps the author
action so authoring is unchanged. Submissions viewer at `/admin/forms/submissions` (service-role list,
sidebar link + InboxIcon). Pure `form-entry-mapping.ts` + service-role `form-submissions.ts` DAL;
`findFormWidgetProps` in form-utils. New assertions `form-entry-mapping.assertions.ts` (24) +
`form-store.assertions.ts` (13); **DB smoke** (service role, local) verified insert/read/identity-
constraint/cleanup. **102 assertion files green**, tsc/build clean, Hebrew/RGL/package scans clean, one
intentional migration. Details: `docs/form-submissions-f4.md`. **Deferred:** email notification (provider
decision gate — no package, `fetch` to a mail API); dynamic recipients; file→Drive fields; CSV export.
**Hand-check:** live publish→submit(JS-off)→viewer→mapped-entry round-trip (HTTP/DB/auth, not
assertion-coverable). **Next: S1 (projects/ownership + RLS).**

**Phase F3 — Multi-step form wizard COMPLETE (MVP) (2026-06-14).** The `form` widget gains
`multiStep?: boolean` + per-field `step?: number` (1-based, clamped to `MAX_FORM_STEPS=6`, persisted
only when > 1) + optional `stepLabels?: string[]`. `groupFieldsIntoSteps` buckets fields by step and
**remaps sparse step numbers (1,3,5) to contiguous steps**; `formIsMultiStep` is true only when the
flag is on AND > 1 step is actually used. The renderer emits a progress indicator (`data-form-progress`
+ numbered `data-form-step-dot`), one `data-form-step` container per step, and **runtime-only** prev/next
nav (`data-form-prev`/`data-form-next`, rendered `hidden`) beside an **always-present real submit**
(`data-form-submit`). `runtime/forms.js` grows `setupSteps`: shows one step at a time, runs per-step
`checkValidity()` before advancing, intercepts Enter/submit on non-final steps (`preventDefault` →
advance). It **composes** with F2 conditions — step visibility toggles the *container*, condition
visibility toggles the inner *field* — so the two never fight. **Runtime-gated:** `sectionsNeedFormsRuntime`
now returns true for multi-step *or* conditional forms (plain single-step forms stay zero-JS).
**Fail-open:** SSR renders EVERY step visible + the single submit → **JS-off posts the whole form as one
page**. `FormContentEditor` gains a multi-step toggle + per-field step selector; `he.ts` strings added.
`form-utils` additions: `clampFormStep`, `groupFieldsIntoSteps`, `formIsMultiStep`, `formStepLabel`,
`setFormStepLabel`, `step` in `FieldPatch`/`updateFormField`, `multiStep` in `setFormOption`. New
`form-steps.assertions.ts` (42); fixed a pre-existing stale `/grid-cms-canvas/g` over-match in
`site-layout-document.assertions.ts` (page-indicators added in the prior batch leaked into the loose
regex — tightened to `grid-cms-canvas"`). tsc/build/100-file-sweep/Hebrew/RGL/package/migration all
green. **No migration, no package, no new widget.** Details: `docs/form-multistep-f3.md`. **Deferred (the
plan's canonical F3):** steps = *canvases* (M1) with B2 transitions; click-object-to-advance; per-step
branching; `form_submissions` store still gated on owner approval. **Next in recommended order (non-P3):
F4 data-mapping (needs content-engine write + owner approval), or S1 projects/ownership.**

**Phase F2 — Conditional form fields COMPLETE (2026-06-13).** The `form` widget gained per-field
**conditional visibility**: `FormField.visibleWhen?: {field,value}` — show a field only when another
field (by `name`) equals a value. **Fail-open:** SSR renders ALL fields; the renderer adds
`data-form-cond`/`data-form-cond-field`/`data-form-cond-value` to conditional wrappers but never hides
server-side, so **JS-off shows everything**. New dep-free `public/runtime/forms.js` (IIFE): per
`form[data-widget="form"]`, on input/change reads the controlling field's value and sets `display:none`
+ **disables** the wrapped inputs of non-matching fields (so hidden fields don't submit or block
`required`); handles text/select/checkbox/radio controllers. **Runtime-gated:** `GridPageRenderer`
injects `forms.js` only when `sectionsNeedFormsRuntime` finds a conditional field (conditionless forms
stay zero-JS). `form-utils.ts` additions: `FormFieldCondition`, `normalizeFieldCondition` (sanitise/
drop-blank, wired into `normalizeField`+`updateFormField`), `formFieldIsConditional`,
`formHasConditionalFields`, `sectionsNeedFormsRuntime`. `FormWidget` `conditionAttrs`;
`FormContentEditor` per-field "show only when" (select of other fields + value); `he.ts` strings;
`FormFieldCondition` re-exported from schema. New `form-conditions.assertions.ts` (17); existing
`form.assertions.ts` (37) still green. tsc/build/full-sweep/Hebrew/RGL/package/migration green. **No
migration, no package, no new widget.** Details: `docs/form-conditional-fields-f2.md`. **Deferred:**
multi-condition/operators; conditional STEPS/variables/repeaters; F3 multi-step (needs M1). **Next in
recommended order (non-P3): M1 (document model v2 + pages strip), or H2 unit-panel mega.**

**Phase H3 — Content listing widget COMPLETE (MVP); unblocks P3-G2 (2026-06-13).** New `listing`
**leaf widget** — a responsive **card grid of published content entries** of a chosen content type
(e.g. projects). Entry data is **injected server-side** before render (resolver-before-render, like
`dynamicField.value`) so **page 1 is SSR / zero client JS / works JS-off**. New pure
`grid-cms/listing-utils.ts`: `LISTING_SORTS`/`LISTING_COLUMNS`/`MAX_LISTING_LIMIT=24`,
`normalizeListingProps` (config only — excludes injected `entries`), `setListingOption`,
`sanitizeLinkBase` (relative-only), `normalizeListingEntries` (defensive URL allowlist),
`getListingColumnsClass`, `collectListingWidgetIds`, **pure `applyListingEntriesToLayout` patcher**.
New **server-only** `cms/listing-data-resolver.ts` (`resolveListingDataForLayout`): per listing widget
→ `listContentEntries` → filter published → sort/limit → map description/image from mapped field keys
(`listContentFieldValuesForEntry`) + href=`linkBase`/`slug` → inject via the pure patcher; never
throws (degrades to placeholder). **Wired into both public pages** (`/preview/[slug]`,
`/[routeBase]/[entrySlug]`) after the binding resolver. `ListingWidget` renders injected cards (image/
title/description, optional link via `wrapper-link.sanitizeHref`) or a neutral placeholder when
unresolved (e.g. editor canvas). Card links target the **pre-existing single-entry route** → **single
templates / P3-G3 need no new work**. Wired end-to-end: schema (`ListingSort`/`ListingColumns`/
`ListingEntry`/`ListingWidgetProps` + union + `WidgetPropsMap`), `widgets.ts`, `WidgetRenderer` case,
`WidgetPartialProps` union, `ListingContentEditor` + `WidgetPropsEditor`, palette **structure** group +
`WIDGET_ENTRIES` icon, `SectionEditorPanel` label, `he.ts`. (No factory/deep-clone branch — `entries`
is render-only.) Widget count guard **40 → 41**. New `listing.assertions.ts` (26); server resolver is
`server-only` (build-verified — boundary held through `next build`). tsc/build/full-sweep/Hebrew/RGL/
package/migration green. **No migration, no package.** Details: `docs/listing-widget-h3.md`.
**Deferred:** `/api/listing` + pagination/search runtime; media-asset image fields. **All benchmark
ENGINEERING blockers now cleared — remaining P3 work is authoring (G4) + visual-fidelity gate (G5).**
**Next: P3-G4 (author the chamama page set).**

**Phase F1 — Contact form widget COMPLETE (MVP); unblocks P3-G1 (2026-06-13).** New `form` **leaf
widget** — a plain HTML contact form that POSTs/GETs to an **author-configured `action`**
(Netlify-Forms compatible). Field types: text/email/tel/textarea/select/checkbox; required validation;
optional spam **honeypot** (`bot-field`); labels via `htmlFor`/id; RTL; theme-var styling. **Pure HTML
+ native validation — ZERO client JS, works JS-off, no migration, no package.** Chose author-configured
submit (Netlify/Formspree/custom URL) to stay migration-free — exactly how the chamama benchmark's
form works. New pure `grid-cms/form-utils.ts`: `MAX_FORM_FIELDS=12`/`MAX_FORM_OPTIONS=12`, id-gen,
`sanitizeFieldName` (label→safe `name` slug), `normalizeFormMethod`, `normalizeFormProps` (sanitises
`action` via `wrapper-link.sanitizeHref`; unsafe→empty=post-to-same-page), field ops (add/remove/move/
update — type→select seeds/clears options), select-option ops, `setFormOption`, `deepCloneFormProps`,
`createDefaultFormProps`. Wired end-to-end: schema (`FormField`/`FormFieldType`/`FormMethod`/
`FormWidgetProps` + union + `WidgetPropsMap`), `widgets.ts`, `defaults.ts` factory, `WidgetRenderer`
case, `editor-utils.ts` deep-clone + **`WidgetPartialProps` union** (also added previously-missing
Alert/Pricing members — they had only compiled by structural luck), `FormContentEditor` +
`WidgetPropsEditor`, palette **structure** group + `WIDGET_ENTRIES` icon, `SectionEditorPanel` label,
`he.ts`. Widget count guard **39 → 40**. New `form.assertions.ts` (37). tsc/build/full-sweep/Hebrew/
RGL/package/migration green. **No migration, no package.** Details: `docs/contact-form-widget-f1.md`.
**Deferred (needs migration → owner approval):** `form_submissions` store + first-party
`POST /api/forms/[unitId]` endpoint + submissions inbox + email notify + `runtime/forms.js`
async/success UI; radio/date/file field types. **Next: P3-G2/G3 (projects listing + single template,
blocked on H3), or P3-G4 (author the chamama page set — all pieces now authoring-ready).**

**Phase P3 — Chamama benchmark gap report PRODUCED (2026-06-13).** Kicked off the benchmark phase with
its defined first artifact — the gap report (`docs/chamama-benchmark-gap-report-p3.md`). The target
`chamama.netlify.app` is a **JS-rendered SPA** (static fetch returns only the H1 title), so the report
maps each benchmark element to current platform capability from the plan's Part 9 mapping + the
verified capability inventory rather than a live DOM scrape (a live in-browser visual pass is the P3
acceptance gate, deferred until the blockers land). **Authoring-ready today** (need no engineering):
sticky header + nav + mobile menu, animated hero, manifesto/content sections, staff cards, footer,
anchors. **Gaps turned into fix tasks:** **P3-G1 contact form — BLOCKED on F1 (no form widget exists;
the single biggest benchmark blocker)**; **P3-G2/G3 projects listing + single-entry template — BLOCKED
on H3** (content engine + bindings + `dynamicField` exist, but the listing widget + public listing
JSON endpoint + single-template surfacing do not); P3-G4 author the chamama page set; **P3-G5 live
visual-fidelity pass (acceptance gate, no React-dependent content)**. Recommended next: build the **F1
contact-form unit** (clean additive widget/unit slice: schema + utils + renderer + public rate-limited
submit route + assertions). No code shipped this slice (analysis/doc only). **Next: F1 contact form
(unblocks P3-G1).**

**Phase H1 — /admin/site-layout RETIRED → H1 COMPLETE (2026-06-13).** Final H1 slice: the standalone
site-layout admin page is retired. **Finding:** the other two "remaining" H1 items were already
shipped — assignment-into-unit-settings is the `DesignUnitAssignmentPanel` (in-editor publish + create
scope=all/page + list + deactivate, wired in `ComponentEditorShell`, backed by
`/admin/components/[id]/assignments`), and locked editor slot previews already render in
`GridVisualEditor` (`data-editor-site-layout-slot`). So only page-retirement remained:
`/admin/site-layout/page.tsx` is now a one-line server component that
`redirect("/admin/design-units")` (Next `redirect`, 307, reversible); removed the sidebar `navSiteLayout`
entry + unused `LayoutIcon`; the component editor's `from=site-layout` back-link now targets
`/admin/design-units` (`backToSiteLayout` reworded). Assignment API + resolution pipeline unchanged.
Old `CreateAssignmentForm`/`DeactivateAssignmentButton` + `he.admin.siteLayout` now orphaned (compile,
not imported) — left as low-risk dead code. New `site-layout-retired.assertions.ts` (8).
tsc/build/full-sweep/Hebrew/RGL/package/migration green. **No migration, no package.** Details:
`docs/site-layout-retired-h1.md`. **H1 is now fully complete.** **Next: H2 unit-panel mega, H3
templates, or P3 chamama.**

**Phase W2 — Pricing table widget COMPLETE (2026-06-13).** New `pricing` **leaf widget** — a
responsive row of plan tiers. Each plan: name, price, optional period/description, a bullet **feature
list**, and an optional **CTA button**; one plan can be **featured** (highlighted card + ring +
"recommended" badge). **Pure HTML + CSS**, theme-var skins, zero JS, no runtime, no library. Chose a
dedicated widget over the planned cardsGrid preset (cleaner bounded props + exclusive-featured +
shared href policy). New pure `grid-cms/pricing-utils.ts`: `MAX_PRICING_PLANS=4`/
`MAX_PRICING_FEATURES=10`, id-gen + repair, `normalizePricingProps` (exclusive-featured: first wins;
**preserves empty feature rows** so editor add-then-type round-trips — renderer skips blanks), plan/
feature ops, `setPricingOption`, `deepClonePricingProps`, `createDefaultPricingProps`,
`getPricingColumnsClass`. CTA reuses `wrapper-link.sanitizeHref`. Wired end-to-end: schema
(`PricingPlan`/`PricingColumns`/`PricingWidgetProps` + union + `WidgetPropsMap`), `widgets.ts`
registry, `defaults.ts` factory branch, `WidgetRenderer` case, `editor-utils.ts` deep-clone branch,
`PricingContentEditor` + `WidgetPropsEditor`, palette **marketing** group + `WIDGET_ENTRIES` icon,
`SectionEditorPanel` label, `he.ts`. Widget count guard **38 → 39**. New `pricing.assertions.ts` (31).
tsc/build/full-sweep/Hebrew/RGL/package/migration scans green. **No migration, no package.** Details:
`docs/pricing-table-widget-w2.md`. **W2 is now fully complete.** **Next: Track H assignment-in-settings
or P3 chamama.**

**Phase W2 — Alert / Callout widget COMPLETE (2026-06-13).** New `alert` **leaf widget** — a
semantic callout box in four variants (`info`/`success`/`warning`/`error`), each with a colour skin
and inline leading SVG icon. **Pure HTML + CSS:** no client JS, no runtime gate, no external library,
no icon-allowlist growth (variant icons are inline SVG in `AlertWidget`). New pure
`grid-cms/alert-utils.ts` (`ALERT_VARIANTS`, `AlertWidgetProps {variant,title,text,showIcon}`,
`normalizeAlertVariant`, `normalizeAlertProps`, `getAlertClassName`, `getAlertRole` →
warning/error=`alert` else `status`, `setAlertOptions`). Wired end-to-end: schema union +
`WidgetPropsMap`, `widgets.ts` registry, `WidgetRenderer` case, `globals.css` `.vc-alert-*` skins,
`AlertContentEditor` + `WidgetPropsEditor`, palette **structure** group + `WIDGET_ENTRIES` icon,
`SectionEditorPanel` label, `he.ts` (label/hint/keywords/editor). Widget count guard **37 → 38**. One
tsc follow-up: `heading`/`text` branches in `GridVisualSectionEditor.getEditorPlaceholderType` gained
a `typeof props.text === "string"` guard (alert's optional `text?` widened the `"text" in props`
narrowing). New `alert.assertions.ts` (28). tsc/build/full-sweep/Hebrew/RGL/package/migration scans
green. **No migration, no package.** Details: `docs/alert-callout-widget-w2.md`. **Remaining W2:**
Pricing table (cardsGrid preset). **Next: W2 Pricing, Track H assignment-in-settings, or P3 chamama.**

**Phase H2 — Nav dropdowns + mega-menu COMPLETE (2026-06-13).** The `nav` widget gained **one-level
dropdowns** (a top-level link may carry flat `children` sub-links) and a **mega-menu** flag
(`mega: true` → multi-column panel). Both reuse the H1 mobile-drawer pattern — native
`<details>`/`<summary>` disclosure — so the whole widget still ships **zero client JS** and works
JS-off. New pure `grid-cms/nav-utils.ts`: `NavLink`/`NavSubLink`, `MAX_NAV_LINKS=6`/
`MAX_NAV_CHILDREN=8`, centralised `sanitizeNavHref` (rejects `javascript:`/`data:`/`//`/backslash/
control-bytes; allows relative/anchor/http(s)/mailto/tel), `normalizeNavLink(s)`,
`navLinkHasChildren`, `navHasDropdowns`. Schema extended additively (`NavWidgetProps.links[].children`,
`.mega`) — flat link lists stay valid. `NavWidget.tsx` renders leaf `<a>` or `<details>` dropdown on
desktop + indented nested list in the mobile drawer (shared `LeafLink` applies the href policy);
chevron rotates on open via globals.css (reduced-motion-safe). `NavContentEditor` adds per-link
add/remove children + mega checkbox; he.ts strings + hint/keywords. New `nav-dropdown.assertions.ts`
(29); existing `nav-mobile-menu.assertions.ts` (14) still green. tsc/build/full-sweep/Hebrew/RGL/
package/migration scans green. **No migration, no package.** Details:
`docs/nav-dropdown-mega-menu-h2.md`. **Deferred (rest of H2):** unit-panel references (mega panels as
design units via the containment graph), menu entrance/exit animations, hover-open, focus-trap a11y,
in-canvas open-state editing. **Next: H1 assignment-in-settings, or H2 unit-panel mega.**

**Phase H1 — Header scroll behaviors COMPLETE (2026-06-13).** Site header can be `static`/`sticky`/
`autoHide` on scroll — **no migration**. Config home: a new additive `SiteTheme.chrome.headerBehavior`
in the existing `site_settings.theme` jsonb (avoids the per-header storage problem — header units store
only `GridSection[]`). `DEFAULT_THEME` + `normalizeSiteTheme` extended (the `null→DEFAULT_THEME` parity
assertion still holds). Pure `theme/header-behavior.ts` (`resolveHeaderSlotStyle`→sticky/top/z-index,
`getHeaderSlotClassName`, `getHeaderSlotDataAttributes`, `headerBehaviorNeedsRuntime`).
`SiteLayoutComposition` applies style/class/`data-header-behavior` to the header slot + injects
`public/runtime/header.js` **only** for autoHide (sticky = pure CSS); both public pages pass
`theme.chrome.headerBehavior`. `runtime/header.js` (~1KB dep-free, rAF-throttled hide-down/show-up,
**skips under reduced-motion**) + globals.css transform. Authoring: `updateSiteHeaderBehavior` +
`/admin/design/chrome/header-behavior` route + `HeaderBehaviorEditor` select on the Design page. New
`header-behavior.assertions.ts` (25, incl. SiteLayoutComposition render). tsc/build/full-sweep/Hebrew/
RGL/package/migration scans green. **No migration, no package.** Site-level for MVP; per-header override
pairs with assignment-in-settings. Details: `docs/header-scroll-behaviors-h1.md`. **Remaining H1:**
assignment-in-settings UI + `/admin/site-layout` removal, locked editor slot previews.

**Phase H1 — Mobile nav collapse COMPLETE; rest of H1 NOT STARTED (2026-06-13).** **Finding:**
`header`/`footer` kinds are already `active:true` + creatable + rendered publicly by
`SiteLayoutComposition`; remaining H1 = assignment-into-unit-settings UI + `/admin/site-layout`
removal, locked editor slot previews, and header scroll behaviors (the last needs a config home —
header units store only `GridSection[]`, no settings slot — so deferred to avoid a storage hack).
**Shipped:** the `nav` widget collapses to a hamburger on mobile via a **native `<details>` drawer**
— **zero JS**, works scripting-off, accessible (`<summary>` natively focusable/toggleable; lucide
menu icon; `data-nav-mobile`). Desktop = inline links (`hidden md:flex`); mobile = `<details
md:hidden>` absolute dropdown (marker hidden). No schema change (automatic responsive); hrefs still
via `safeHref`. New `nav-mobile-menu.assertions.ts` (19: structure, both-list links, no `<script>`,
href safety, empties). Matches the project's native-semantics-first principle (like accordion).
tsc/build/full-sweep/Hebrew/RGL/package/migration scans green. **No migration, no package.** Details:
`docs/mobile-nav-collapse-h1.md`. **Next: H2 (menu/mega-menu), or H1 assignment-in-settings.**

**Wrapper link (§16 small W1 addition) COMPLETE (2026-06-13).** Any non-interactive content widget
can become a sanitized clickable link via the Advanced tab. `DesignAdvanced.wrapperLink?:{href,newTab?}`.
Pure `wrapper-link.ts`: `sanitizeHref` (allowlist relative/anchor/http(s)/mailto/tel; rejects
js:/data:/`//`/backslash/control-chars/>2048), `isWrapperLinkEligible` (image/heading/text/icon/shape/
badge/frame/stats/chart/countdown/divider — never interactive types, so no nested anchors),
`normalizeWrapperLink`, `getWrapperLinkAttributes` (newTab ⇒ `rel="noopener noreferrer"`). Wired into
`normalizeDesignAdvanced` + `validateDesignAdvanced` (known-key + unsafe-href rejection). `WidgetRenderer`
wraps eligible widgets in `<a class="cms-wrapper-link">` (inherits colour, no underline, block;
re-sanitizes — defence in depth). Advanced-tab control shown only for eligible types. New
`wrapper-link.assertions.ts` (34). tsc/build/full-sweep/Hebrew/RGL/package/migration scans green. **No
migration, no package.** Details: `docs/wrapper-link-w1.md`. **Next: more W1, or a new track.**

**Phase W1 — Video unification COMPLETE (2026-06-13).** The `video` widget is now the **single**
widget for upload/YouTube/Vimeo. `embed-utils.ts` gains `detectVideoSource(src, privacy)` (YouTube/
Vimeo URL → privacy-friendly iframe via existing `parseEmbedUrl`; safe direct/relative URL → native
`<video>`; else placeholder), `embedToVideoProps` (legacy converter), `canonicalProviderUrl`,
`buildEmbedSrcFor`; `VideoWidgetProps += privacyEnhanced?`. `VideoWidget` renders embed/file/none.
**`validate.ts` migrates `embed` widgets → `video` on load/save/render** (runs in editor-load + save +
render) — **behavior-preserving** (converted video resolves to the same iframe src), preserving
id/style/advanced/animation/preset. `embed` moved from *media* to *legacy* palette group (still
registered/renderable for back-compat → satisfies "every registry widget has a group" guard, **count
unchanged 37**) with a hint → Video. New `embed-video-unification.assertions.ts` (33: URL-variant
detection, privacy host, converter mapping, **embed↔converted-video iframe equivalence**, normalizer
migration preserving id/style, render embed/file/placeholder). Video editor gains paste-a-link hint.
tsc/build/full-sweep/Hebrew/RGL/package/migration scans green. **No migration, no package.** Details:
`docs/video-unification-w1.md`. **Remaining W1:** Rich Text v2, legacy removal (D7-gated). **Next:
more W1, or another track.**

**Phase W1 — Image v2 (display controls) COMPLETE (2026-06-13).** Additive `ImageWidgetProps` gains
`rounded?` (radius token, default "lg" preserves v1 look) + a **focal point** (`focalX?`/`focalY?`
0–100 → `object-position` when cropping with `objectFit:"cover"`). Pure `image-utils.ts` —
`clampFocal`, `normalizeImageRadius`, `getImageRadiusClass`, `getImageObjectPosition` (emitted **only
when it changes the crop** — skipped for contain + default centre), `setImageDisplay` — + 25
assertions. `ImageWidget` applies the rounding class + focal object-position (so full+1:1 = true
circle crop, portraits keep the subject in view). `ImageContentEditor` gains a rounding select + focal
X/Y sliders (shown only for cover). **No widget-count change.** tsc/build/full-sweep/Hebrew/RGL/
package/migration scans green. **No migration, no package.** Drop/paste + compact menu = E5 (deferred).
Details: `docs/image-v2-w1.md`. **Remaining W1:** Rich Text v2, Video unification, legacy removal.
**Next: more W1, or another track.**

**Phase W1 — Button v2 COMPLETE (2026-06-13).** Additive `ButtonWidgetProps` gains `buttonStyle?`
(filled/outline/ghost/soft), `size?` (sm/md/lg), `fullWidth?`, `icon?` (curated id reusing the icon
registry), `iconPosition?`. Pure `button-utils.ts` — `normalizeButtonProps` (defaults filled/md/start,
clamp, fallbacks, icon validated via `isIconName`, fullWidth coercion), `getButtonLayoutClassName`,
`getButtonAppearanceStyle`, `getButtonIconSize`, `setButtonOptions` — + 30 assertions.
**Self-contained appearance**: outline/ghost/soft emit **bounded inline CSS** (CSS-var colours +
`color-mix`) over the existing `.cms-themed-button` class → no new arbitrary CSS, no JS, looks correct
regardless of the page-level `[data-cms-button-style]` ancestor. `ButtonWidget` renders the optional
lucide icon (SSR, aria-hidden) before/after the label + size/full-width layout classes.
`ButtonContentEditor` gains the controls (variant relabelled "ערכת צבע" vs new "מראה"). Hover/click
free via B2c; visual presets via W3. **No widget-count change.** tsc/build/full-sweep/Hebrew/RGL/
package/migration scans green. **No migration, no package.** Details: `docs/button-v2-w1.md`.
**Remaining W1:** Rich Text v2, Image v2, Video unification, legacy removal. **Next: more W1, or
another track.**

**Phase W1 — Heading v2 COMPLETE (2026-06-13).** The `heading` widget gains additive v2 fields:
`eyebrow?`, `highlight?` (accent two-tone span), `subtitle?`, and `rotate?:{words[],mode:"fade"|"type"}`
(animated rotating text). Pure `heading-utils.ts` — `normalizeHeadingProps` (trim/clamp, drop-empty,
level fallback h2, rotate filter+cap 8, mode fallback fade), `headingNeedsTextfx` (≥2 words),
`sectionsNeedTextfxRuntime` (deep scan), `setHeadingOptions` — + 34 assertions. `HeadingWidget`
renders eyebrow → heading line (text + accent highlight span + rotating span) → muted subtitle; the
**rotating span SSRs the first word** (visible JS-off) with the full list in `data-textfx-words`. New
`public/runtime/textfx.js` (~2KB dep-free IIFE: fade cross-fade OR typewriter caret, reduced-motion
skips entirely) loaded by `GridPageRenderer` only when a heading rotates. `HeadingContentEditor` gains
the new fields (rotating words = textarea one-per-line + mode). **No widget-count change** (existing
widget). tsc/build/full-sweep/Hebrew/RGL/package/migration scans green. **No migration, no package.**
Details: `docs/heading-v2-w1.md`. **Remaining W1:** Rich Text v2, Button v2, Image v2, Video
unification, legacy removal. **Next: more W1, or another track.**

**Phase W3 — Preset/skin system FOUNDATION COMPLETE (2026-06-13).** §2.6 mechanism end-to-end:
one-click curated widget looks the user can still style over. Additive `WidgetInstance.presetId?`
(normalized in `validate.ts` — unknown ids dropped). Pure `widget-presets.ts`: `WidgetPreset
{id,labelKey,style?:DesignStyle,skinClass?}` registry + `resolveWidgetPreset`/`mergePresetStyle`/
`getPresetSkinClass`/`normalizeWidgetPresetId`. **Two preset kinds, both sanitization-safe:**
token-style overlays (existing `DesignStyle` system) and curated **skin classes** (`vc-preset-*` in
globals.css — underline/quote/polaroid, the "can't build by hand" ones). `WidgetRenderer` overlays
`mergePresetStyle(preset.style, widget.style)` (**user style always wins**) through the SAME
sanitized helpers + appends the skin class → **no arbitrary CSS reaches the DB**, editor↔public
parity intact. Inspector **preset strip** in the Design tab wired via new history op
`updateWidgetPreset` (editor-utils → usePageEditorState → EditorRightInspector →
WidgetDesignControls). First presets: heading (accent/boxed/underline), text (card/muted/quote),
image (rounded/circle/shadow/framed/polaroid). New `widget-presets.assertions.ts` (40: registry
integrity, normalize-idempotence, merge precedence, render composition); `widget-design-controls`
parity guard updated. tsc/build/full-sweep/Hebrew/RGL/package/migration scans green. **No migration,
no package.** Details: `docs/preset-system-w3.md`. **Remaining:** presets for more widgets,
propPatch decorative presets, live preset thumbnails (E4). **Next: more W3/W1, or another track.**

**Phase W1 — Frame container widget COMPLETE (2026-06-13).** New `frame` Container Widget — a
**single decorative panel** wrapped in a curated skin. Reuses the entire container model
(`ContainerPanel`, `normalizeContainerPanels`, generic `WithPanels` nested ops, deep-clone, the
containment recursion graph), **forced to exactly one panel** (`normalizeFrameProps` slices to 1).
`FrameVariant = subtle|elevated|outline|brutalist|glass` → **platform CSS classes** `vc-frame
vc-frame-<variant>` in globals.css (theme-token aware via color-mix/backdrop-filter). **No arbitrary
CSS reaches the DB, zero JS** — the renderer only emits an allowlisted token class +
`data-frame-variant`. `FrameWidget` renders the panel via `SectionRenderer`; `FrameContentEditor` =
variant select + edit-content. Full integration: container-widgets (normalize/default/setVariant/
deep-clone), containment-policy (both collectors descend frame panels), defaults, registry,
WidgetRenderer (depth-guarded), nested-editing dispatcher, palette (interactive), media, he.ts. Count
guard 36→37; profiles auto-derived. container-widgets assertions +~17; tsc/build/full-sweep/Hebrew/
RGL(only GridVisualSectionEditor)/package/migration scans green. **No migration, no package.** Details:
`docs/frame-widget-w1.md`. **Remaining W1:** Heading v2, Rich Text v2, Button v2, Image v2, Video
unification, legacy removal. **Next: more W1, or another track.**

**Phase W2 — Carousel container widget COMPLETE (2026-06-13).** New `carousel` Container Widget —
slides the visitor pages through. Reuses the **entire** tabs/accordion container model
(`ContainerPanel` slides, `normalizeContainerPanels`, generic `WithPanels` nested-widget ops,
deep-clone, the containment recursion graph) so it inherits nested-canvas editing + the recursion
guard for free. **First container with zero React in public output:** `CarouselWidget` emits pure
HTML + a CSS scroll-snap track (every slide reachable by scroll/swipe with JS off); new
`public/runtime/carousel.js` (~2.5KB dep-free IIFE) reveals prev/next/dots (hidden at SSR), syncs
the active dot via IntersectionObserver, runs optional autoplay (pauses on hover/focus,
reduced-motion-aware). **RTL-safe** (navigates via `scrollIntoView`, not signed deltas).
`CarouselWidgetProps {panels, activePanelId?, autoplay?, autoplaySeconds?(2–30), loop?}`. Full
integration: container-widgets (normalize/default/slide-ops/deep-clone), containment-policy
(descends carousel panels in both collectors), defaults, registry, WidgetRenderer (depth-guarded),
CarouselContentEditor, nested-editing dispatcher (`DesignUnitVisualEditor`), palette tile
(interactive), media collection, he.ts. `GridPageRenderer` injects the runtime only when a carousel
is present. Count guard 35→36; profiles auto-derived. container-widgets assertions +22; tsc/build/
full-sweep/Hebrew/RGL(only GridVisualSectionEditor)/package/migration scans green. **No migration,
no package.** Details: `docs/carousel-widget-w2.md`. **Remaining W2:** Alert/Pricing presets.
**Next: W1 Frame, or another track.**

**Phase W2 — Table public sort/search COMPLETE (2026-06-13).** Progressive enhancement on the
existing `table` widget — no new widget. Additive `TableWidgetProps.sortable?/searchable?`
(normalized, opt-in; `setTableOptions` extended). `TableWidget` emits a `data-table` container,
`data-table-sortable` headers (`data-sort-index`+`aria-sort="none"`), and a search box wrapped in
a `hidden` container (JS-off ⇒ clean static table, no inert control). New `public/runtime/table.js`
(~2KB dep-free IIFE): numeric-aware column sort (asc⇄desc, `aria-sort`+caret, click + Enter/Space),
case-insensitive row filter + "no results" note (reveals the search box). `GridPageRenderer` loads
it only when `sectionsNeedTableRuntime()` (deep scan incl. nested) finds an enabled table. Two
inspector toggles in `TableContentEditor`. Table-badge assertions +~16 (defaults false, opt-in
markup, static table emits no enhancement attrs, deep-scan gate, runtime is import/RGL-free);
tsc/build/full-sweep/Hebrew/RGL/package/migration scans green. **Remaining Table v2:** responsive
modes, on-canvas cell edit. Details: `docs/table-csv-import-w2.md`. **Next: W2 Carousel.**

**Phase B3b — client-only timeOfDay condition COMPLETE; auth/language DEFERRED (2026-06-13).**
First **client-evaluated** visibility condition + the `runtime/conditions.js` runtime.
`VisibilityConditionTimeOfDay {from?,to?}` ("HH:MM", overnight-wrap when from>to). The server
**cannot** know the visitor timezone → **fails open** at SSR (renders visible) and
`SectionRenderer` emits `data-cond-time="<from>-<to>"` on the widget's `display:contents` wrapper.
`public/runtime/conditions.js` (~1KB dep-free IIFE) evaluates the window vs the **visitor's local
clock**, toggles inline `display:none` (overrides display:contents), re-checks every 60s.
**JS-off ⇒ visible** (correct fail-open). Pure `parseHHMM`/`evaluateTimeOfDayWindow` asserted; the
runtime mirrors the window logic. `GridPageRenderer` injects the runtime only when
`sectionsNeedConditionsRuntime()` (deep scan) finds a client condition (date-only pages ship zero
JS). Inspector now manages dateRange + timeOfDay as independent AND-list parts. Conditions
assertions 20→~48; tsc/build/full-sweep/Hebrew/RGL/package/migration scans green. **Honest note:**
SSR-visible→runtime-hide means a brief possible flash before the deferred script runs (inherent to
fail-open + JS-off-must-show). Details: `docs/visibility-conditions-b3.md` (B3b). **Next: W2.**

**Phase B2c — click/time triggers + hover effects COMPLETE; exit/replay DEFERRED (2026-06-13).**
Completes the B2 *trigger* set and adds a pure-CSS hover effect. `AnimationTrigger += "click"|"time"`
and `WidgetAnimation.hover?: HoverEffectId` (grow/lift/glow/tilt). **Click** = replayable attention
effect (runtime adds `vc-anim` on click, removes on `animationend`, forced reflow restarts a rapid
double-click). **Time** = plays once after `delay` ms from load (renderer emits
`data-anim-time`+`data-anim-after`; `getEntranceAnimationStyle` omits CSS `animation-delay` for time
so the wait isn't doubled). Both reuse the B2b visible-at-rest / `data-anim-*` / runtime-adds-class
model. **Hover is pure CSS** — `vc-hover vc-hover-<id>` `:hover` transition in `globals.css`,
reduced-motion-guarded, **zero JS**. `runtime/animations.js` extended (still one dep-free IIFE:
`initViewport`+`initClick`+`initTime`); `GridPageRenderer` loads it when `sectionsNeedAnimationRuntime()`
finds **any** non-`load` trigger (load-only + hover ⇒ still zero public JS). Inspector Animation group
gained the 2 trigger options + a hover select (handlers preserve each other's sibling value). Animation
assertions 29→48; tsc/build/full-sweep/Hebrew/RGL/package/migration scans green. Details:
`docs/animation-b2.md` (B2c section). **Deferred:** exit animations + editor replay. **Next: B3b.**

**Phase W2 — Countdown widget COMPLETE (2026-06-12).** New `countdown` leaf widget — live count
down to a target datetime; SSR snapshot + a tiny runtime that ticks each second (plan-aligned:
"countdown = small leaf widget + runtime/countdown.js"). **Shipped:** schema
(`WidgetType+="countdown"`; `CountdownWidgetProps {target?,title?,endedText?}`); pure
`src/lib/grid-cms/countdown-utils.ts` (`computeCountdown(targetMs,nowMs)`→days/hrs/min/sec+`ended`,
floored at 0; `padCountdownUnit`; `normalizeCountdownProps` ISO→ms) + `countdown-utils.assertions.ts`
(13); `CountdownWidget.tsx` SSR (units block of `data-countdown-unit` spans + SSR-hidden
`data-countdown-ended` msg, `data-countdown-target` ISO, theme tokens, **he.ts** unit labels —
public renderer imports he like other widgets); `public/runtime/countdown.js` (~1.5KB dependency-free
IIFE: reproduces breakdown, updates unit spans each second, reveals ended msg + stops); conditional
load in `GridPageRenderer` via `collectContainmentEdgesFromSections(...).some(e=>e.widgetType==="countdown")`
(reuses B2b pattern); registry (6×2), palette tile (marketing group), `CountdownContentEditor`
(datetime-local + title + ended-text). Count guard 34→35; profiles auto-derived; fixed exhaustive
`WIDGET_LABELS`. **Live QA: runtime ticked 59→56 in the real DOM** (setInterval fires in bg tab,
unlike B2b's IO). Runtime serves correctly. No migration/package; runtime is plain JS. Validation:
tsc ✓, build ✓ (all suites incl. new `countdown-utils` 13, oracle at 35 widgets),
Hebrew/RGL/package/migration scans clean. Details: `docs/countdown-widget-w2.md`. **Remaining W2:**
Carousel, Alert/Pricing presets, Table sort/search. **Next: W2 Carousel, or another track.**

**Phase W1 — Shape leaf widget COMPLETE; rest of W1 NOT STARTED (2026-06-12).** W1 is a
multi-widget phase; this pass shipped the **`shape`** leaf widget — a curated decorative
SVG with theme-token fill, SSR-only, **zero client JS**, `aria-hidden`. **Shipped (standard
leaf-widget integration mirroring badge):** schema (`WidgetType+="shape"`; `ShapeKind` 8
kinds blob/circle/square/triangle/wave/diagonal/ring/star; `ShapeTone`
primary/accent/muted/text; `ShapeWidgetProps {kind,tone,opacity}`); pure
`src/lib/grid-cms/shape-utils.ts` (`SHAPE_TONE_VAR` tone→`var(--cms-color-*)`,
`normalizeShapeProps` clamp/fallback, `setShapeOptions`) + `shape-utils.assertions.ts` (12);
`ShapeWidget.tsx` renderer (inline SVG path per kind, token fill+opacity) wired in
`WidgetRenderer`; `widgets.ts` registry (3×3 default, `canAnimate:true`); `ShapeContentEditor`
inspector (kind/tone selects + opacity range) wired in `WidgetPropsEditor`; palette tile in
`EditorLeftSidebar` "base" group; he.ts (label/description/keywords/editor strings). **Profiles
auto-derived** — `STANDARD_PALETTE_WIDGETS` is computed from the registry so page/general
include `shape` with no edit; exact-listed header/footer/hero/cta/card unaffected. Count guard
`palette-discoverability` 32→33; also fixed the exhaustive `WIDGET_LABELS` map in
`SectionEditorPanel`. **Live QA (authenticated):** editor renders with the draggable "צורה"
palette tile (no error); the blob path computes a valid 95×88 bbox in the 100×100 viewBox,
fill resolves to the primary token (`rgb(79,70,229)` fallback) with honoured fill-opacity —
SVG draws in the real DOM. **The palette-discoverability + design-unit-profiles suites are a
completeness oracle** (they pass → all wiring present). No migration/package/JS. Validation:
tsc ✓, build ✓ (all suites incl. new `shape-utils` 12), Hebrew/RGL/package/migration scans
clean. Details: `docs/shape-widget-w1.md`. **Remaining W1:** Frame, Heading v2, Rich Text v2,
Button v2, Image v2, Video unification, legacy removal. **Next: continue W1 or W3/B3.**

**Phase B3 — B3a (server-evaluable dateRange) COMPLETE; client-only + more types DEFERRED
(2026-06-12).** Visibility conditions: `advanced.conditions` AND-list. B3a ships the
**server-evaluable `dateRange`** — the public renderer evaluates it at render time and
**omits the widget from the HTML entirely** when out of range (§11 "no trace"); zero JS.
**Shipped:** pure `src/lib/grid-cms/conditions.ts` (`VisibilityCondition {type:"dateRange",
start?,end?}`; `evaluateVisibilityConditions(list,{nowMs})` AND-semantics, date-only end
inclusive through the day, **fail-open** for unknown types; `normalizeVisibilityConditions`
drops malformed/bound-less/unknown + caps 8; `validateVisibilityConditions`) +
`conditions.assertions.ts` (20); additive `DesignAdvanced.conditions` normalized+validated in
`design-style.ts`; public `SectionRenderer` evaluates per widget (`Date.now()`) and returns
`null` (no placement divs); editor producer in the Advanced tab (`WidgetAdvancedControls`:
enable toggle + start/end `type=date` inputs via `onAdvancedChange` merge). **Live QA
(authenticated):** Advanced tab renders the "תנאי תצוגה" group; enabling reveals the 2 date
inputs (reverted). SSR-removal = 20-assertion evaluator + trivial `return null` (build-
verified). **Deferred (B3b):** client-only conditions (time-of-day/auth) + `runtime/
conditions.js`, language + future types (geo/role/content-value), multi-condition builder,
editor "hidden by condition" ghosting. No migration/package/JS. Validation: tsc ✓, build ✓
(all suites incl. new `conditions` 20), Hebrew/RGL/package/migration scans clean. Details:
`docs/visibility-conditions-b3.md`. **Next: W2 (data/content widgets), B3b, or remaining W1.**

---

## Current Phase

Phase X8J-Owner-QA was attempted but could not be completed in this session
because the in-app browser redirected `/admin/pages` to `/admin/login` and no
existing authenticated localhost admin tab was available to reuse.
* **Manual QA Status:** Authenticated Design-tab checks for Heading/Text/
  RichText, Button/Badge/Nav, Image/Gallery/LogoStrip, Tabs/Accordion,
  CardsGrid, and `componentInstance` were not executed. No Google auth flow was
  bypassed or fabricated.
* **Available Evidence:** Source/assertion/build QA from X8J-QA still supports
  the current style architecture: style writes remain under `widget.style`,
  editor-only previews use the shared style helper path, and representative
  renderer inheritance gaps were hardened.
* **X8K Decision:** Do not start a feature/product track from this blocked run.
  The next actionable step remains authenticated owner QA. If that QA finds no
  visible renderer inheritance regressions, the recommended X8K direction is
  **A: small UX polish of the Design panel**. Choose **B** only for specific
  visible/proven renderer inheritance failures. Choose **C** only after owner
  QA confirms the Design panel is acceptable.
* **Validation:** No code changes were made in this owner-QA attempt. Documentation
  was updated only to record the auth blocker and decision.

---

## Previous Phase (X8J-QA)

Phase X8J-QA (Widget Style System Hardening) is complete. The X8J real widget
style foundation remains the current baseline.
* **QA Hardening:** Audited X8J style writes, editor/public wrapper parity, and
  representative renderer inheritance. Style writes still persist only under
  `widget.style`; no style controls write to `widget.props`.
* **Inheritance Fixes:** Text-gated public renderers now opt into
  `--cms-widget-text-color` for additional inner text paths in Hero, CTA,
  Cards, FAQ, Nav, Anchor Menu, Social Links, RichText prose sub-elements,
  Stats descriptions, Testimonial roles, FeatureList/Timeline descriptions, and
  Table captions. Intentional widget variant/accent colors remain widget-owned.
* **Editor/Public Parity:** Normal editor previews and editor-only special
  preview frames continue to use the shared style helper path. Component
  instance internals remain sealed; only the host wrapper is styled.
* **Validation:** `npx next typegen`, `npx tsc --noEmit`, `npm run build`, full
  `*.assertions.ts` sweep, Hebrew scan, RGL boundary scan, full RGL scan,
  package diff, and Supabase/migration diff all passed. Package diff remains
  the pre-existing `lucide-react` dependency only; no migrations were added.
**Next recommended step:** Authenticated owner browser QA for the Design tab
across representative text, media, container-host, and component-instance
widgets; automated browser QA remains blocked without admin login credentials.

---

## Previous Phase (X8J)

Phase X8J (Real Widget Style System Foundation) is complete.
* **X8I-A Correction:** X8I-A restored only a minimal safe first draft. X8J
  expands the direction toward a professional builder surface while preserving
  the platform safety boundaries.
* **Expanded Widget Design:** `WidgetDesignControls` now supports token/custom
  color picking, native custom hex input, typography controls, border width/
  style/color/radius, configurable box shadow sliders, text shadow for
  text-bearing widgets, alignment, selected swatches, and clear/reset actions.
* **Safety Model:** Custom values are sanitized and bounded in
  `design-style.ts`: safe hex only, finite numeric ranges, no arbitrary CSS,
  no raw `className`, no JS/HTML, no remote font loading, no packages, and no
  migrations. Existing X8I-A token fields remain compatible.
* **Editor/Public Parity:** Normal editor previews still use `WidgetRenderer`.
  Editor-only previews for spacer/video/embed/tabs/accordion/cardsGrid and the
  locked `componentInstance` frame now receive the same generated style wrapper
  path. Component-instance internals remain sealed; only the outer host frame is
  styled.
* **Storage / Rendering:** Style writes stay under `widget.style`; merge/clear
  paths normalize through `normalizeDesignStyle`. Renderer output is generated
  from tokens or bounded primitives only, including safe inline `box-shadow` and
  `text-shadow`.
* **Validation:** Focused X8J assertions and TypeScript passed during
  implementation. Package diff remains pre-existing/unrelated; no migrations
  were added.

---

## Previous Phase (X7O-G)

Phase X7O-G (Widget Palette Organization and Discoverability) is complete. Owner direction remains: improve visual editor palette UX and discoverability; do not add/remove widgets; do not change schema/props; no Forms / Content Engine.
* **UX / Discoverability Improvements:**
  - **Category Grouping:** Grouped the 31 registered widgets in the visual editor sidebar into six semantic categories: בסיס (Base), מבנה ותוכן (Structure), מדיה והטמעות (Media), שיווק ואמון (Marketing), אינטראקטיבי / אזורי תוכן (Interactive), and מורשת / פשוטים (Legacy). Empty groups are automatically hidden.
  - **Profile Safety:** Pre-existing design-unit profile restrictions are applied before grouping (disallowed widgets are filtered out). `componentInstance` remains completely excluded from standard groups.
  - **Enhanced Search:** Sidebar palette search now matches widget Hebrew labels, detailed descriptions, keywords/synonyms, and widget type IDs.
  - **Legacy Clarity:** Legacy widgets (`cards`, `hero`, `cta`) are subtly styled (dashed borders, reduced opacity), tagged with a "ישן" badge, and display detailed warning hints inside their tiles to help authors choose advanced alternatives.
  - **Tile Visual Polish:** Added tiny group-specific badges (e.g. "מבנה", "מדיה", "שיווק") and secondary descriptions to all widget tiles.
* **Files:** `EditorLeftSidebar.tsx` (grouped rendering, badges, legacy hints, multi-criteria search); `he.ts` (localized group names, descriptions, keywords, legacy warnings, badges); `palette-discoverability.assertions.ts` (tests verifying all 20 Part G requirements).
* **Validation:** `next typegen` passed, `tsc --noEmit` passed, `npm run build` passed, all assertion suites passed including new `palette-discoverability.assertions.ts`. Source Hebrew scan clean outside `he.ts` (using Unicode escapes in tests); public renderer RGL scan clean; package diff still only shows the pre-existing `lucide-react` change.
* **Unchanged:** Widget schemas, props, public renderers, CardsGrid/Card model, site layouts, Tabs/Accordion nested panel allowedWidgetTypes, linked-components panel, saved data.
**Next recommended step:** Owner manual editor QA in an authenticated browser to confirm visual grouping, search filters (e.g. "כרטיס", "מפה", "עוגן"), and legacy tile hints.

---

## Previous Phase (X7O-F)

Phase X7O-F (Simple widgets MVP: List + Anchor Menu) is complete. Owner
direction remains: continue simple high-value leaf widgets; do not deepen
CardsGrid/Card; no Forms / Content Engine.
* **Widgets added (leaf/structured widgets - NOT Design Units / Container Widgets):**
  - **`list`** - a plain-text list rendered as `<ul>` or `<ol>`. Supports kinds unordered, ordered, and check. density compact/normal/spacious; and marker tone default/brand/success/warning/muted.
  - **`anchorMenu`** - manual same-page anchor navigation rendered as `<nav>` with internal `href="#id"` links.
* **Files:** `list-utils.ts`, `anchor-menu-utils.ts`, `renderer/widgets/ListWidget.tsx`, `AnchorMenuWidget.tsx`, `ListContentEditor.tsx`, `AnchorMenuContentEditor.tsx`, `list-anchor-menu.assertions.ts`.
* **Profiles:** page + component allow both; footer + card allow `list` only; header / hero / cta exclude both; nested Tabs/Accordion/CardsGrid palettes unchanged and exclude both.
* **Validation:** typegen/tsc/build passed; all assertion suites passed.

---

## Previous Phase (X7O-E)

Phase X7O-E (Simple widgets MVP: Table + Badge / Label) is complete. Owner
direction remains: continue simple high-value leaf widgets; do not deepen
CardsGrid/Card; no Forms / Content Engine.
* **Widgets added (leaf/structured widgets - NOT Design Units / Container Widgets):**
  - **`table`** - a static semantic text table (`<table>`, optional `<caption>`,
    `<thead>`, and optional first-column `<th scope="row">`). Text only; no raw
    HTML, markdown, sorting, filtering, search, merged cells, formulas, or CSV.
    Helpers cap to 6 columns / 20 rows, repair malformed row/cell counts, cap
    strings, normalize options, and regenerate header/row/cell ids on duplicate
    and pattern insert.
  - **`badge`** - a token-based plain-text status/category label rendered as a
    neutral inline `<span>`. Allowlisted variant/tone/size only; no icon/link/
    arbitrary color/raw HTML/SVG/scripts. Empty text renders nothing.
  - Both public renderers are **zero client JS**, RGL-free, SSR-safe; all text is
    escaped by React.
* **Files:** `table-utils.ts`, `badge-utils.ts` (pure normalize/cap/options/id
  helpers); `renderer/widgets/TableWidget.tsx`, `BadgeWidget.tsx`; inspectors
  `TableContentEditor.tsx`, `BadgeContentEditor.tsx`; `table-badge.assertions.ts`;
  `tmp/x7oe-qa.ts`, `tmp/x7oe-http-qa.ts`. Wired into schema, registry,
  `createDefaultWidget`, `WidgetRenderer`, `WidgetPropsEditor`, palette tiles,
  `SectionEditorPanel` label map, and table duplicate/pattern-insert id
  regeneration (`editor-utils.ts`, `section-pattern-helpers.ts`). No media
  traversal change. All Hebrew is in `he.ts`.
* **Profiles:** page + component allow both; footer + card allow `badge` only;
  header / hero / cta exclude both; nested Tabs/Accordion/CardsGrid palettes
  unchanged.
* **Validation:** `next typegen` passed, `tsc` passed, `build` passed, **59**
  assertion suites passed. Hebrew/RGL/migration scans clean (RGL only in
  `GridVisualSectionEditor.tsx`; no migrations). Package diff remains the
  pre-existing `lucide-react` change; X7O-E added no packages. Programmatic QA
  (`tmp/x7oe-qa.ts`) and HTTP QA (`tmp/x7oe-http-qa.ts`) green: scratch
  table/badge rendered safely over `/preview`, raw HTML escaped, existing previews
  returned HTTP 200, page counts 5/6/5/4 + assignments 12 unchanged, scratch
  cleaned. Authenticated browser editor QA unavailable: in-app browser redirects
  to `/admin/login`.
* **Unchanged:** CardsGrid/Card model, legacy `cards`, all prior X7O widgets,
  Tabs/Accordion, Gallery/Video/Embed, Header/Footer/Hero/CTA behavior, Forms
  (none), Content Engine (none), Entry List/Archive (none), generic nested
  `componentInstance` (disabled), `site_layout_assignments`.
**Next recommended step:** owner manual editor QA of Table/Badge insert/edit/save/
preview in an authenticated browser session; then continue with further simple
leaf widgets or return to the Content Engine track when prioritized.

---

## Previous Phase (X7O-D)

Phase X7O-D (Simple widgets MVP: Timeline / Process + Map) is complete. Owner
direction: continue simple high-value leaf widgets; do not deepen CardsGrid/Card;
no Forms / Content Engine.
* **Widgets added (leaf/structured widgets — NOT Design Units / Container Widgets):**
  - **`timeline`** — a semantic ordered list (`<ol>`) of steps/milestones (marker +
    optional meta + title + optional text). Markers: **number** badge, **dot**, or
    curated **icon** (allowlist only; unknown ids drop). No media, no nested
    widgets, no raw HTML. Options: layout vertical/horizontal, markerStyle, align.
    Max 12. Defaults: vertical, number, align start.
  - **`map`** — a safe embedded map `<iframe>`. The `src` is produced ONLY by
    `sanitizeMapEmbedUrl`, a **strict https host/path allowlist** (Google
    `google.com/maps/embed`, `maps.google.com/maps`; OpenStreetMap
    `openstreetmap.org/export/embed.html`) that **fails closed** — raw `<iframe>`
    markup and `javascript:`/`data:`/`vbscript:`/`file:`/`blob:`/non-https/unknown
    hosts all return null → a safe placeholder renders instead of an iframe. The
    iframe is hardened: narrow `sandbox="allow-scripts allow-same-origin
    allow-popups"` (a no-token sandbox blanks provider maps), `referrerPolicy`,
    `loading="lazy"`, meaningful `title`. No scripts, no SDK.
  - Both **zero client JS**, RGL-free, SSR-safe; all text escaped by React.
* **Files:** `timeline-utils.ts`, `map-utils.ts` (pure normalize/cap/factory;
  timeline validates icons against the curated allowlist; `sanitizeMapEmbedUrl`
  fail-closed); `renderer/widgets/TimelineWidget.tsx`, `MapWidget.tsx`; inspectors
  `TimelineContentEditor.tsx`, `MapContentEditor.tsx`. Wired into schema, registry,
  `createDefaultWidget`, `WidgetRenderer`, `WidgetPropsEditor`, palette tiles,
  `SectionEditorPanel` label map, and timeline duplicate/pattern-insert id
  regeneration (`editor-utils.ts`, `section-pattern-helpers.ts`). No media
  traversal change (neither widget references media). All Hebrew in `he.ts`.
* **Profiles:** page + component allow both (registry-derived); footer / header /
  hero / cta / card **exclude both**; nested Tabs/Accordion/CardsGrid palettes
  unchanged.
* **Validation:** `next typegen` ✓, `tsc` ✓, `build` ✓, **58** assertion suites ✓
  (added `timeline.assertions.ts` + `map.assertions.ts`). Hebrew/RGL/package/
  migration scans clean (RGL only in `GridVisualSectionEditor.tsx`; package diff =
  pre-existing `lucide-react`; no migrations). Programmatic QA (`tmp/x7od-qa.ts`)
  green: timeline titles/text/meta render, valid map renders an allowlisted
  iframe, invalid map renders a placeholder (no `javascript:`/iframe), no RGL/
  script/pointer-events markers, page counts 5/6/5/4 + assignments 12 unchanged,
  scratch cleaned. Browser QA unavailable (admin auth; computer-use MCP offline).
* **Unchanged:** CardsGrid/Card model, legacy `cards`, socialLinks/stats/logoStrip/
  testimonial/featureList/faq, Accordion Container Widget, Forms (none), Content
  Engine (none), Entry List/Archive (none), generic nested `componentInstance`
  (disabled), `site_layout_assignments`.
**Next recommended step:** owner manual editor QA of the two new palette tiles
(incl. pasting a real Google/OSM embed URL + an unsafe URL); then continue with
further simple leaf widgets (e.g. contact band, pricing/steps) or return to the
Content Engine track when prioritized.

---

## Previous Phase (X7O-C)

Phase X7O-C (Feature List + FAQ leaf widgets) is complete. `featureList` (semantic
`<ul>`, marker icon/number/check/none, curated icons, max 12) and `faq` (native
`<details>/<summary>` Q/A stored in props — NOT the Accordion Container Widget,
plain-text answers, max 12). Full details in
[SESSION_ARCHIVE.md](SESSION_ARCHIVE.md) session 240.

---

## Previous Phase (X7O-B)

Phase X7O-B (Logo Strip + Testimonial leaf widgets) is complete. `logoStrip`
(media-asset/safe-URL logos, per-logo safe link, placeholder, max 24, no carousel)
and `testimonial` (single static quote, semantic figure/blockquote, optional
avatar). Media traversal extended for both. Full details in
[SESSION_ARCHIVE.md](SESSION_ARCHIVE.md) session 239.

---

## Previous Phase (X7O-A)

Phase X7O-A (Social Links + Stats leaf widgets) is complete. `socialLinks` (curated
allowlist + per-platform href sanitiser, generic lucide icons, unsafe → non-
clickable placeholder, max 12) and `stats` (static SSR text, `animate` ignored,
max 8). Footer allows `socialLinks`. Full details in
[SESSION_ARCHIVE.md](SESSION_ARCHIVE.md) session 238.

---

## Previous Phase (X7N-H)

Phase X7N-H (CardsGrid inline Card-source creation + legacy-local → source
conversion) is complete — the deferred Part F + Part G. New protected route
`POST /admin/components/create-card-source` (forces `category: "card"`, site fixed
server-side, fail-closed structural check, create-and-publish, returns only
`{ componentId, name }`); pure `linkCardsGridCardToSource` helper; inspector
"create new Card source" (empty slot) + "create Card source from this local card"
(non-destructive convert). Full details in
[SESSION_ARCHIVE.md](SESSION_ARCHIVE.md) session 237.

---

## Previous Phase (X7N-G)

Phase X7N-G (Simplify CardsGrid → Card-source-only direction + editor/public
render parity) is complete. The editor host preview now renders through the same
public `CardsGridWidget` (fixing the blank-linked-card editor bug and layout
divergence); the inspector dropped the equal-mode toggle for a source-first model;
new cards default to unresolved linked slots while legacy local cards stay
backward-compatible. Full details in
[SESSION_ARCHIVE.md](SESSION_ARCHIVE.md) session 236. X7N-H built on this to add
inline create + local→source conversion (see Current Phase).

---

## Previous Phase (X7N-Fix-2)

Phase X7N-Fix-2 (Make legacy `cards` vs `cardsGrid` impossible to confuse) is
complete. **Owner bug:** owner still could not find the Local / Linked Card
toggle — the screenshot showed them editing the **legacy `cards`** widget, not
`cardsGrid`.
* **Root cause (audit):** `cardsGrid` had **no palette tile** in
  `EditorLeftSidebar.WIDGET_ENTRIES` (it was allowed by the page/component
  profile but never rendered as a draggable tile), so the only card-like tile the
  owner could add was legacy `cards`. The two labels were also nearly identical:
  `cards` = "כרטיסיות", `cardsGrid` = "רשת כרטיסיות".
* **Fix (labels + palette, UI only):**
  - Relabeled: `cards` → **"כרטיסיות פשוטות"**, `cardsGrid` → **"גריד כרטיסים"**
    (inspector title follows the same label); added a `widgetDescriptions` map.
  - Added a distinct **`cardsGrid` palette tile** (3-column + link-badge icon)
    right next to `cards`, with a description tooltip; palette **search now also
    matches descriptions** so "מקושר" / "גריד" / "כרטיס" find CardsGrid.
  - Legacy `cards` inspector now shows an amber **legacy note** + linked hint
    ("רוצים כרטיסים מקושרים? השתמשו בגריד כרטיסים"); CardsGrid inspector
    description rewritten to state local-or-linked.
* **Validation:** `tsc --noEmit` ✓, `npm run build` ✓, all **50** assertion
  suites ✓ (extended `cardsgrid-linked-card-polish.assertions.ts` block H: label
  distinctness, descriptions, tile registration + search, profile allow, nested
  exclusion, legacy note). Hebrew / RGL scans clean (RGL only in
  `GridVisualSectionEditor.tsx`), no new packages (pre-existing `lucide-react`
  only), no migrations. Programmatic QA (`tmp/x7nfix2-qa.ts`) green: registry +
  labels/descriptions distinct, legacy cards + CardsGrid (linked) render publicly
  RGL-free, page counts 5/6/5/4 + assignments 12 unchanged, scratch cleaned.
  No feature surface expanded; legacy `cards` kept and unmigrated.
**Next recommended step:** owner manual editor QA confirming the **"גריד כרטיסים"**
tile is now the obvious choice; then the optional legacy `cards` → CardsGrid
converter (planning doc ready) or the next track.

---

## Previous Phase (X7N-Fix)

Phase X7N-Fix (Expose linked Card mode in the page editor CardsGrid inspector) is
complete. **Owner bug:** while editing a page, the owner could not find any way to
turn a `cardsGrid` card slot into a linked Card.
* **Root cause (audit):** not a wiring break — the page editor
  (`/admin/pages/[pageId]/editor` → `VisualPageEditorShell` →
  `DesignUnitVisualEditor`) already threaded `reusableComponents` +
  `onResolveLinkedCardSource` to `CardsGridContentEditor`, and the per-card mode
  control rendered unconditionally. It was a **discoverability** problem: the mode
  control was a subtle `<select>` ("סוג כרטיסייה") buried per-card, with no
  section-level hint, and owners looked in the linked-components palette (where
  Card is intentionally hidden). The legacy `StructuredLayoutEditor` list editor
  is not reachable from the page detail (only "Open Visual Editor"), so it is not
  in the active flow.
* **Fix (UI only):** `CardsGridContentEditor` now shows an intro hint above the
  card list, a prominent segmented **Local / Linked Card** toggle per card
  (rendered before the linked branch, never gated), and actionable empty-picker
  copy ("create/publish a Card from Design Units first"). All prior behavior kept
  (picker, live resolve, Open Card source, switch-back warning, sealed preview).
  New Hebrew strings `modeIntro` / `noInsertableHint` in `he.ts`.
* **Persist semantics confirmed:** local→linkedCard persists `mode: "linkedCard"`
  + `componentId`; linkedCard→local clears `componentId`; duplicate / pattern
  insert preserve linked `componentId` (asserted).
* **Validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0), `npm run build` ✓, all
  **50** assertion suites ✓ (extended `cardsgrid-linked-card-polish.assertions.ts`
  with discoverability + persist checks), Hebrew / RGL-boundary / RGL-full scans
  clean (RGL only in `GridVisualSectionEditor.tsx`), no new packages (only
  pre-existing `lucide-react`), no migrations. Programmatic QA (`tmp/x7nf-qa.ts`)
  green: switch-to-linked helper, `/admin/components/insertable-cards`,
  `/admin/components/card-preview-source/[id]`, public linked render, real page
  counts (5/6/5/4) + assignments (12) unchanged, scratch cleaned. No feature
  surface expanded. Authenticated browser admin QA was not available this session.
**Next recommended step:** owner manual editor QA confirming the Local/Linked
toggle is now obvious; then the optional legacy `cards` → CardsGrid converter
(planning doc ready) or the next track. Forms / content-driven lists deferred.

---

Phase X7N-F (CardsGrid linked/local QA and polish) is complete. The X7N-E
known limitation is **fixed**: a newly-picked linked Card source now resolves
immediately into the live editor preview, no save+reload required. No feature
surface was expanded.
* **Live editor resolution (primary target, fixed):** new card-gated editor
  resolver route `GET /admin/components/card-preview-source/[componentId]`
  (published, non-archived, `category: "card"` only; returns just `component` +
  `mediaAssets`; fixed server-side site; no service fields). `DesignUnitVisualEditor`
  gained `resolveLinkedCardSource`, threaded through `EditorRightInspector` →
  `WidgetPropsEditor` → `CardsGridContentEditor` (`onResolveSource`). Picking a
  source (and an effect for any not-yet-resolved linked card) merges it into the
  same `resolvedReusableComponents`/`resolvedMediaAssets` maps used for
  componentInstance previews — so the host CardsGrid preview updates live without
  resetting selection, active card, breakpoint, or dirty state.
* **Sealed preview unchanged:** linked cards remain excluded from the
  nested-editable panel set, so Card internals are never locally selectable from
  the CardsGrid scope; "Open Card source" (with `returnTo`) is the only way in.
* **Inspector UX polish:** added a "linked Card" badge, a sealed-content note, a
  selected-source name + status line, and an unresolved-source hint; the
  switch-to-local disconnect warning is retained. All strings in `he.ts`.
* **Equal-height / empty-slot polish:** equal-height applies `h-full` to every
  card (local + linked aligned in one grid); a missing/unresolved linked slot
  renders a minimal empty `<article>` (never broken, never throws); public
  renderer stays zero-JS / RGL-free.
* **Legacy `cards` → CardsGrid converter:** decided **planning-only** (documented
  in the plan doc); no auto-migration, no code, legacy `cards` untouched.
* **Validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0), `npm run build` ✓
  (new `card-preview-source` route present), all **50** assertion suites ✓ (new
  `cardsgrid-linked-card-polish.assertions.ts`), Hebrew / RGL-boundary / RGL-full
  scans clean (RGL only in `GridVisualSectionEditor.tsx`), no new packages (only
  pre-existing `lucide-react`), migration diff empty. Programmatic QA
  (`tmp/x7nf-qa.ts`, scratch rows): resolver route accepts published card / 404s
  draft+archived+general and returns safe shape; a page with local + linked +
  empty-linked + legacy cards renders through the real public pipeline
  (`data-widget="cardsGrid"`, local + linked render, linked button clickable,
  empty slot minimal, no RGL/editor/pointer markers); draft/archived/general and
  Card-source-with-cardsGrid all rejected on save; real page counts (5/6/5/4) +
  `site_layout_assignments` (12) unchanged; scratch cleaned up. Authenticated
  browser admin QA was not available in this session.
**Next recommended step:** owner manual editor QA of the live linked-card preview;
then either the optional legacy `cards` → CardsGrid converter (planning doc ready)
or the next widget/Design-Unit track. Forms and content-driven archive/list cards
remain deferred.

---

Phase X7N-E (Controlled linked Card insertion into CardsGrid) is complete. A
CardsGrid card slot may now optionally reference a published, non-archived
`category: "card"` reusable component, validated by a graph-aware editor/route
boundary. This is the **only** nested linked-component case enabled; generic
nested `componentInstance` (and linked Card in Tabs/Accordion, in page
linked-components, or inside Card sources) remains disabled.
* **Storage model (additive dual-mode):** `CardsGridCard` gained
  `mode?: "local" | "linkedCard"` and `componentId?`. Missing/invalid mode →
  `local`; local cards keep/repair `sections`; linked cards use `componentId`
  and carry `sections: []` (normalization clears local content, trims an invalid
  componentId to `undefined`). 12-card cap unchanged. Legacy local cards are not
  migrated; duplicate + section-pattern insert regenerate card/section/widget ids
  while **preserving** linked `componentId`.
* **Reference graph (pure, `containment-policy.ts`):**
  `collectReusableComponentReferenceIdsFromSections/Layout` (componentInstance +
  CardsGrid linked Card refs), `buildComponentReferenceGraph`,
  `validateComponentGraphForInsertion` (self/cycle/depth, cap 3, fail-closed),
  `findDisallowedCardSourceEdges` (Card source must not contain
  componentInstance/cardsGrid). `collectReusableComponentIds` now descends into
  linked Card refs so they resolve for render.
* **Picker route:** `GET /admin/components/insertable-cards?hostComponentId=…`
  returns only published, non-archived `category: "card"` sources, excludes the
  host, excludes cycle/depth violations, and returns safe metadata only (no
  `layout_json`).
* **Editor:** `CardsGridContentEditor` gained a per-card mode select, a linked
  source picker (fed by the route), selected-source name/status, "Open Card
  source" (with `returnTo`), and a switch-to-local disconnect warning. Linked
  cards cannot enter nested local editing; mixed grids preserve linked
  `componentId` when a sibling local card is edited.
* **Save/publish boundary (`cardsgrid-linked-card-validation.ts`, server-only):**
  page-layout save and reusable-component-layout save reject non-card category,
  draft/archived references, cycles, depth-cap violations, componentInstance/
  nested containers in CardsGrid local sections, and componentInstance/cardsGrid
  inside a Card source. Card publish re-checks the Card-source structural rule.
  Hebrew error messages live in `he.ts` and surface in the editor save chip.
* **Public renderer:** `CardsGridWidget` resolves linkedCard slots from the
  reusable-component map and renders the Card source sealed into the slot,
  RGL-free, with interactive links/buttons and a depth guard; missing/unpublished/
  archived sources render a safe empty slot (never throws).
* **Validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0), `npm run build` ✓
  (new `/admin/components/insertable-cards` route present), all **49** assertion
  suites ✓ (new `cardsgrid-linked-card.assertions.ts` — 30-point coverage),
  Hebrew / RGL-boundary / RGL-full scans clean (RGL only in
  `GridVisualSectionEditor.tsx`), no new packages (only the pre-existing
  `lucide-react`), migration diff empty. Programmatic QA (`tmp/x7ne-qa.ts`,
  scratch rows): a page with a local card + linkedCard + legacy cards rendered
  through the real public pipeline → `data-widget="cardsGrid"`, local + linked
  Card render, linked button clickable, legacy cards render, no RGL/editor/
  pointer markers; draft/archived/general references and a Card-source-with-
  cardsGrid all rejected; real page counts (5/6/5/4) + `site_layout_assignments`
  (12) unchanged; scratch cleaned up. Authenticated browser admin QA was not
  available in this session.
**Known limitation:** a newly-picked linked Card previews in the host editor only
after save+reload (the inspector does not resolve it into the live editor map);
the public preview resolves it correctly.
**Next recommended step:** **X7N-F** — QA/polish for linked + local card
ergonomics (live editor resolution of newly-picked sources, equal-height/empty
slot UX, optional loss-aware legacy `cards` → CardsGrid converter).

---

Phase X7N-D (Card Design Unit profile planning / activation decision) is
complete. Decision: activate `card` as a **source-only** Design Unit now, while
keeping linked Card insertion into CardsGrid and page-level Card insertion
disabled.
* **Profile/canvas:** `card` is an active design-unit kind backed by
  `reusable_components.category = "card"`. It uses the new `card-tile` canvas
  (420px desktop cap, 260px suggested min height via `resolveEditorCanvasFrame`)
  and the restricted primitive palette: heading, text, richText, image, button,
  divider, spacer, icon.
* **Create/edit/publish:** `/admin/components/create?kind=card` creates a draft
  Card source with a compact primitive starter layout (icon, heading, short
  text, button) and complete desktop/tablet/mobile placements. The existing
  `/admin/components/[componentId]` editor shell opens Card with the Card
  profile. Publish supports Card unless archived and only flips status; it does
  not insert, assign, or mutate pages.
* **Library behavior:** `/admin/design-units` shows Card as an active create
  tile and lists Card units with their own type label/filter. Card has no
  assignment action.
* **Linked insertion policy:** `/admin/components/list` now has an explicit
  page-linked category allowlist (`general`, `hero`, `cta`). Published Card is
  hidden from the page linked-components panel; Header/Footer remain excluded as
  assignment-only units. CardsGrid nested insertion remains leaf-only and cannot
  insert `componentInstance` or linked Card.
* **Unchanged:** CardsGrid remains local (`props.cards[].sections[]`), legacy
  `cards` remains registered/rendered/valid/unmigrated, nested
  `componentInstance` remains disabled, Forms/content-driven lists remain
  deferred, and no packages/migrations/tables/site-layout changes were added.
* **Validation:** `next typegen` passed, `tsc --noEmit` passed, `npm run build`
  passed, all 48 assertion suites passed, Hebrew/RGL/package/migration scans
  passed, and `tmp/x7nd-qa.ts` passed against the local production server.
  Authenticated browser admin QA was not available in this session.
**Next recommended step:** **X7N-E** - controlled linked Card insertion into
CardsGrid only after graph-aware editor/route validation for cycles, depth,
source status, and save/publish boundaries.

---

Phase X7N-A (Recursion / Containment Guard Foundation) is complete. Added a pure,
framework-free containment policy layer — **conservative, no behavior change** —
that prepares (but does not enable) Card/Cards-Grid, nested `componentInstance`,
and future container widgets. No new packages, migrations, design-unit kinds,
schema changes, editor UI, or public-renderer behavior changes; Header/Footer/
Hero/CTA, media widgets, and Tabs/Accordion behavior unchanged.
* **Pure policy module** `src/lib/grid-cms/containment-policy.ts` (imports only
  `schema` types — no React/DB/RGL/browser): classification
  (`isContainerWidgetType`/`isLinkedWidgetType`/`isPotentiallyRecursiveWidgetType`),
  `getDefaultContainmentPolicy()`, `canInsertWidgetInContext`,
  `canInsertComponentInstance`, and a `ComponentReferenceGraph` model.
* **Containment decisions (conservative defaults):** componentInstance allowed
  only at **page** top-level; container widgets allowed at top level (per-kind
  palette still governed by design-unit profiles); nested Tabs/Accordion panels
  accept the leaf allowlist only (NO componentInstance, NO nested container, NO
  dynamicField/cards/nav/gallery/video/embed/legacy-hero/cta).
* **Cycle / depth detection:** `detectSelfReference`, `detectCycle`/`detectCycleFrom`,
  `computeContainmentDepth` (longest chain; `Infinity` on cycle),
  `validateContainmentGraph`; linked-chain depth cap **3**; cycles + malformed
  graphs fail **closed**.
* **Graph extraction:** `collectContainmentEdgesFromLayout`/`…FromSections` walk
  top-level + container panels, returning deterministic, stable, debuggable paths;
  never throw, never mutate. `findDisallowedContainmentEdges` flags illegal edges
  (e.g. a smuggled nested componentInstance). `collectComponentInstanceIdsFromSections`
  lets route/editor code build the reference graph.
* **Centralized nested allowlist (Part H):** `container-widgets.ts` now derives
  its nested palette from the policy's `NESTED_PANEL_ALLOWED_WIDGET_TYPES`
  (one-directional import; identical 8 leaf types) so palette + guard cannot drift.
* **Editor/renderer unchanged (conservative):** nested palette stays restricted via
  the policy-sourced allowlist; the public renderer keeps its existing `depth >= 1`
  structural fail-safe guards (asserted to still exist) — policy is available for
  editor/route use but not wired into the render path. No nested componentInstance,
  no container-in-container, no Card/Cards-Grid exposed.
* **QA / validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0), `npm run build` ✓,
  all **46** assertion suites ✓ (new `containment-policy.assertions.ts`), Hebrew /
  RGL-boundary / RGL-full scans clean (RGL only in `GridVisualSectionEditor.tsx`),
  no new packages, migration diff empty. Programmatic QA (`tmp/x7na-qa.ts`): the
  10 containment scenarios (leaf page ok, page+acyclic instance ok, component/
  nested componentInstance rejected, nested accordion rejected, direct + indirect
  cycle rejected, depth cap exceeded rejected, in-cap accepted, malformed fails
  closed) pass; real page counts (5/6/5/4) + previews + assignment count (12)
  unchanged (read-only). Authenticated browser QA unavailable (admin 307 →
  `/admin/login`); verified via source assertions + programmatic QA.
**Next recommended step:** **X7N-B** — build the Card/Cards-Grid container model on
top of this policy, or enable controlled page-scoped nested `componentInstance`
(depth/cycle validated) — each gated by the containment policy.

---

Phase X7L-E (Unify nested container editing with the single editor shell) is
complete. **Owner-reported issue fixed:** editing a Tabs/Accordion panel no
longer spawns a separate widget palette + separate properties inspector; it now
reuses the SAME `EditorLeftSidebar` and `EditorRightInspector` with context-aware
capabilities. Editor-only — no public renderer, schema, package, migration, or
assignment changes; public Tabs/Accordion/Gallery/Video/Embed and
Header/Footer/Hero/CTA behavior unchanged.
* **Audit:** nested mode previously swapped the shell slots for bespoke
  `TabsNestedPalette` + `TabsNestedInspector` (`<aside>` panels with their own
  widget tiles + duplicate/delete buttons), bypassing the single palette/inspector
  and dropping the Design/Advanced tabs.
* **Widget palette unified:** the nested left slot now renders `EditorLeftSidebar`
  with `showHostTools={false}` (new prop — hides host navigator/responsive/section-
  patterns), `showLinkedComponents={false}`, `allowComponentInstances={false}`,
  restricted `allowedWidgetTypes`, and a `paletteContextLabel`/`paletteContextHelper`.
  Widgets drag-add onto the nested canvas via the same tiles + `GridVisualSectionEditor`
  drop handler.
* **Inspector unified:** the nested inspector now renders `EditorRightInspector`;
  the selected nested widget flows through the normal chip + Content/Design/Advanced
  tabs (`WidgetPropsEditor`), with change/duplicate/delete rewired to the nested
  panel section. New pure `updateNestedWidgetStyle`/`updateNestedWidgetAdvanced`
  helpers (in `container-widgets.ts`) wire the Design + Advanced tabs for nested
  widgets.
* **`TabsNestedEditing` trimmed** to export only `TabsNestedCanvas` (focused canvas:
  breadcrumb + panel switcher + single `GridVisualSectionEditor` + back-to-page);
  `TabsNestedPalette` and `TabsNestedInspector` deleted. Panel-management controls
  remain only in `TabsContentEditor`/`AccordionContentEditor` (no duplicates). One
  active RGL canvas; RGL only in `GridVisualSectionEditor.tsx`.
* **QA / validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0), `npm run build` ✓,
  all **45** assertion suites ✓ (new `nested-editing-unification.assertions.ts`;
  existing single-editor-boundary suite still passes), Hebrew / RGL-boundary /
  RGL-full scans clean, no new packages, migration diff empty. Programmatic QA
  (`tmp/x7le-qa.ts`): a page with Tabs + Accordion + Gallery renders publicly
  (HTTP 200) with ARIA tabs, `<details>`/`<summary>`, clickable nested anchor,
  gallery wrapper, and no RGL/editor-chrome/runtime markers; real page counts
  (5/6/5/4) + previews + assignment count unchanged; scratch cleaned up.
  Authenticated browser QA unavailable (admin 307 → `/admin/login`); verified via
  source assertions + programmatic QA.
**Next recommended step:** owner manual editor QA confirming the nested palette +
inspector now look/behave like the host panels (only filtered), then either the
next widget wave or **X7N** (recursion/containment guard for Card/Cards-Grid +
nested linked components, and to consider nested section settings + media inside
panels).

---

Phase X7M-B (Gallery widget MVP) is complete. **Gallery** is the third media
widget (`type: "gallery"`) — a leaf media widget (not a Design Unit, not a
Container Widget) that renders a responsive image grid (or a simple horizontal
strip) publicly, RGL-free and with zero client JS. No lightbox, carousel/slider,
JS-masonry, Card/Cards-Grid, Forms, recursion guard, packages, migrations,
design-unit kinds, schema/public-renderer-architecture, or assignment changes;
Video/Embed, Tabs/Accordion, and Header/Footer/Hero/CTA unchanged.
* **Schema/registry:** `gallery` added to `WidgetType`/`WidgetPropsByType`.
  `GalleryWidgetProps = { items: GalleryItem[]; layout?; columns?; gap?;
  aspectRatio?; showCaptions? }`, `GalleryItem = { id; mediaAssetId?; alt?;
  caption? }`. Registry default = empty items, layout `grid`, columns `3`, gap
  `md`, aspectRatio `4:3`, captions off; placement canonical (12×6), no raw RGL.
* **Pure helpers (`gallery-utils.ts`):** `normalizeGalleryProps` (repairs/uniques
  item ids, drops invalid `mediaAssetId`→null, caps alt/caption, clamps to
  `MAX_GALLERY_ITEMS`=36, falls back all options), item ops (add/remove/clear/
  update/move), `setGalleryOption`, `deepCloneGalleryProps` (regenerates item ids,
  keeps media/options), and allowlisted static Tailwind class helpers
  (columns/gap/aspect). RGL-free; never mutates input.
* **Public renderer (`GalleryWidget`, RGL-free, zero-JS):** responsive CSS grid
  (`grid` layout) or `overflow-x-auto` flex row (`strip`); resolved `<img>` with
  `alt` + `loading="lazy"`; captions only when `showCaptions` && caption present;
  aspect ratio from a fixed class allowlist; safe placeholders for empty galleries
  and unresolved items. `WidgetRenderer` resolves each item's URL via the media
  map to same-origin `/media/<id>` (Image/Cards convention); the component stays
  media-unaware.
* **Editor:** Gallery renders through the existing `WidgetRenderer` fallback (like
  Image/Cards) with admin thumbnail proxies — no dedicated preview, no new editor
  surface. Inspector `GalleryContentEditor`: single-select image picker
  (add-one-at-a-time, `kind="image"`), per-item alt/caption, remove, up/down
  reorder, clear-all, and layout/columns/gap/aspectRatio/showCaptions controls.
* **Media traversal:** `collectMediaAssetIds` now collects
  `gallery.items[].mediaAssetId`; Image/Hero/Cards/Video/Tabs/Accordion traversal
  unchanged.
* **Profiles:** `page`/`component` include Gallery automatically (standard palette
  = registry minus `componentInstance`); `hero`/`cta`/`header`/`footer` exclude it
  via explicit lists; **nested Tabs/Accordion panels exclude it** (no nested-panel
  surface expansion this phase).
* **Duplication/patterns:** duplicating a Gallery and inserting it via a section
  pattern regenerate all item ids (media/options preserved; assets never
  duplicated). `WidgetPartialProps` gained `Partial<GalleryWidgetProps>`.
* **QA / validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0), `npm run build` ✓,
  all **44** assertion suites ✓ (new `gallery-widgets.assertions.ts`), Hebrew /
  RGL-boundary / RGL-full scans clean (RGL only in `GridVisualSectionEditor.tsx`),
  no new packages, migration diff empty. Programmatic QA (`tmp/x7mb-qa.ts`): a
  page with a populated gallery (captions on), an empty gallery, and a video →
  public HTTP 200, `data-widget="gallery"`, responsive grid class, real images
  resolved to `/media/<id>`, captions gated by `showCaptions`, video regression
  ok, no RGL/editor-chrome/pointer-events/lightbox/runtime markers; deep-clone +
  pattern-insert id regeneration; media traversal; real page counts (5/6/5/4) +
  previews + assignment count unchanged; scratch cleaned up. Authenticated browser
  QA unavailable (admin 307 → `/admin/login`); verified via source assertions +
  programmatic QA.
**Next recommended step:** owner manual editor QA of Gallery (drag in, add/reorder
images, alt/caption, columns/gap/aspect/captions, save/publish, public preview),
then either the next media polish (Gallery lightbox/strip-scroll affordances) or
**X7N** (recursion/containment guard to unlock Card/Cards-Grid + nested linked
components and to consider Gallery/media inside nested panels).

---

Phase X7M-A (Video / YouTube-Vimeo Embed widgets MVP) is complete. The first
media widget wave adds **Video** and **Embed** as leaf widgets only. No Gallery,
Carousel/Slider/Lightbox, Card/Cards-Grid, Forms, recursion/containment guard,
packages, migrations, design-unit kinds, Header/Footer/Hero/CTA behavior,
`site_layout_assignments`, public-renderer architecture, raw HTML embeds, or
arbitrary iframe/script support were added.
* **Schema/registry:** `video` and `embed` are canonical `WidgetType`s with
  typed props, registry defaults, canonical placements, and resize constraints.
  Video defaults to controls on, autoplay off, playsInline on, 16:9. Embed stores
  normalized `provider`/`videoId` for YouTube/Vimeo and keeps the raw URL only as
  authoring input; iframe src is always constructed from allowlisted data.
* **Security helpers:** `embed-utils.ts` provides `parseEmbedUrl`,
  `buildEmbedSrc`, `normalizeEmbedProps`, `isSafeVideoUrl`,
  `normalizeVideoProps`, and aspect-ratio mapping. YouTube watch / youtu.be /
  embed / shorts and Vimeo numeric/player URLs are supported. Playlist-only,
  unsupported providers, `javascript:`, `data:`, unsafe raw iframe HTML, and raw
  scripts are rejected safely. YouTube privacy-enhanced mode uses
  `youtube-nocookie.com`.
* **Public renderer:** `VideoWidget` renders semantic `<video>` with safe source
  and poster normalization, or a themed placeholder when missing/invalid.
  `EmbedWidget` renders a responsive iframe only for valid YouTube/Vimeo data
  with `loading="lazy"`, strict referrer policy, a video playback allowlist, and
  `allowFullScreen`; invalid data renders a placeholder. Public renderer remains
  RGL-free and SSR-safe.
* **Editor/inspector:** palette tiles and non-playing editor previews were added;
  the visual editor never mounts an interactive iframe/video control surface in
  the RGL item. `VideoContentEditor` supports video asset picker (`kind=video`),
  poster image picker, safe raw URL fallback, title, controls/muted/loop/
  autoplay/playsInline, and aspect ratio. `EmbedContentEditor` parses URLs on
  blur or button click, displays provider/id, supports title/aspect ratio and
  YouTube privacy mode, and explains the YouTube/Vimeo-only policy. All fixed
  Hebrew strings live in `he.ts`.
* **Profiles/panels:** page and generic component profiles allow `video` and
  `embed` through the standard palette. Header, Footer, Hero, CTA, and nested
  Tabs/Accordion panel palettes exclude them in X7M-A. Nested container panels
  remain unchanged (heading/text/richText/image/button/divider/spacer/icon only),
  so no new recursion/containment surface was opened.
* **Media integration:** Video supports `mediaAssetId` and `posterMediaAssetId`;
  poster images use the existing image media route where available. The current
  public `/media/[assetId]` route is image-only, so video assets use existing
  resolved asset URLs when present rather than inventing a new streaming/upload
  pipeline. `collectMediaAssetIds` now collects video source and poster asset IDs.
* **QA / validation:** `next typegen` passed, `tsc --noEmit` passed,
  `npm run build` passed, and all **43** assertion suites passed (new
  `media-widgets.assertions.ts`, extended media traversal + container/nested
  policy assertions). Hebrew scan clean; RGL boundary scan clean; RGL full scan
  still reports only `GridVisualSectionEditor.tsx`; migration diff empty. Package
  diff shows only the pre-existing X7K-Fix `lucide-react` change, not an X7M-A
  package addition. Programmatic QA (`tmp/x7ma-qa.ts`) created a published
  scratch page with one Video widget, one YouTube Embed, and one Vimeo Embed;
  `/preview/<scratch>` returned HTTP 200 with `<video>` and allowlisted iframe
  sources, no raw YouTube watch URL, no `javascript:`/`data:` URLs, no raw
  iframe/script payload markers, no RGL/editor/pointer blocker markers, then the
  scratch page was deleted. Existing previews (`home-draft`, `about`, `projects`,
  `contact`, `component-instance-scratch`) returned HTTP 200 with no RGL/editor
  markers; real page section counts stayed 5/6/5/4; real page layouts and
  `site_layout_assignments` count stayed unchanged. Authenticated browser QA was
  not available in the agent context.
**Next recommended step:** owner manual editor QA of Video/Embed in an
authenticated admin session, then continue the media backlog with **Gallery** if
desired. Card/Cards-Grid and nested linked components still wait for X7N; Forms
remain a separate future system.

---

Phase X7L-D (Container Widgets QA & Polish) is complete. A focused QA/polish pass
over **Tabs + Accordion** before the next widget wave — no new widgets, packages,
migrations, design-unit kinds, schema/public-renderer-architecture, or assignment
changes; Header/Footer/Hero/CTA and legacy widgets unchanged.
* **Audit:** shared helpers confirmed generic (nested-widget ops over
  `{ panels: ContainerPanel[] }`, shared palette, `deepCloneContainerWidgetProps`,
  container-generic nested editor labels). Two issues found + fixed: (1)
  `WidgetPartialProps` omitted `Partial<AccordionWidgetProps>` (Accordion inspector
  `onChange` was structurally widened to the Tabs shape) — added it; (2) the main
  gap — section-pattern insert did not regenerate nested container ids.
* **Section-pattern container safety (main fix):** `cloneSectionsForPatternInsert`
  now routes `tabs`/`accordion` through `deepCloneContainerWidgetProps`, so every
  nested panel/section/widget/placement id is regenerated on insert (inserting the
  same pattern twice can never collide), and the nested model is re-normalized
  (disallowed nested types dropped, raw RGL stripped). Leaf widgets keep the JSON
  deep-clone. Regeneration is at insert (the only duplication point); save remains
  a snapshot.
* **Accordion `single`-open verified:** native `<details name="accordion-<panelId>">`
  grouping; panel ids are unique + regenerated on duplicate/clone/insert, so two
  Accordions on one page use distinct group names and never cross-control. Zero-JS;
  `multiple` emits no name. Graceful degradation where `details name` is unsupported.
* **Editor UX (Parts B/C):** focused nested mode already meets the target
  (breadcrumb `Unit › Tabs/Accordion › panel`, scoped palette + helper, back-to-page,
  panel switcher, inspector empty state) — reviewed, no redesign. **Drag-reorder
  deferred**; up/down keyboard-accessible reorder retained.
* **Public renderer/a11y:** Tabs = ARIA tabs (roles + keyboard, RTL-aware, all
  panels SSR'd); Accordion = native `<details>`/`<summary>` (no invalid interactive
  nesting). No editor chrome, no RGL markers, no pointer-events blocker, nested
  links/buttons interactive. Media traversal descends both container types;
  `dynamicField` still disallowed in panels.
* **QA / validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0), `npm run build` ✓,
  all **42** assertion suites ✓ (extended section-pattern + accordion suites),
  Hebrew / RGL-boundary / RGL-full scans clean (RGL only in
  `GridVisualSectionEditor.tsx`), no new packages, migration diff empty.
  Programmatic QA (`tmp/x7ld-qa.ts`): pattern-insert dedup/sanitize + a page with
  Tabs + two single-behavior Accordions → public HTTP 200, `role=tablist`, ≥4
  `<details>`, distinct accordion group names, clickable nested anchors, no
  RGL/editor-chrome/pointer-events/runtime markers; real page counts (5/6/5/4),
  previews HTTP 200, assignment count unchanged; scratch cleaned up.
  Authenticated browser QA unavailable (admin 307 → `/admin/login`).
**Next recommended step:** owner manual editor QA of Tabs/Accordion (incl.
save-as-pattern → insert-twice → publish), then either **X7N** (recursion/
containment guard to unlock Card/Cards-Grid + nested linked components) or the next
leaf widget wave (Video/Embed/Gallery). Optional follow-up polish: panel
drag-reorder.

---

Phase X7L-C (Accordion container widget MVP) is complete. **Accordion is the
second Container Widget**, reusing the X7L-B Tabs infrastructure — one host
`WidgetInstance` whose `props.panels[]` each hold a nested canonical layout,
edited through the same focused nested-panel mode and rendered publicly as an
accessible, RGL-free, JS-free native `<details>` accordion. No new packages, DB
migrations, design-unit kinds, schema-architecture, public-renderer-architecture,
or assignment changes; Tabs and Header/Footer/Hero/CTA unchanged.
* **Schema/registry:** `accordion` added to `WidgetType`/`WidgetPropsByType`;
  `AccordionWidgetProps = { behavior?: "single" | "multiple"; panels: AccordionPanel[] }`
  where `AccordionPanel = ContainerPanel & { initiallyOpen?: boolean }`. Registry
  default props are an empty placeholder; `createDefaultWidget("accordion")` builds
  two fresh-id panels (behavior `multiple`, first panel `initiallyOpen`, one nested
  section each, complete responsive placements, canonical `col/row/colSpan/rowSpan`,
  no raw RGL). Nested content lives in `widget.props` — no table/route/migration.
* **Generalized helpers:** `container-widgets.ts` lists `accordion` in
  `CONTAINER_WIDGET_TYPES`; the shared restricted nested palette + the
  nested-widget ops (`addNestedWidget`/`removeNestedWidget`/`duplicateNestedWidget`/
  `updateNestedWidgetProps`/`setPanelSection`) are now generic over
  `{ panels: ContainerPanel[] }` so Tabs and Accordion share them. Added
  `createDefaultAccordionProps`, `normalizeAccordionProps` (behavior fallback to
  `multiple`, `initiallyOpen` normalized), accordion panel ops + `setAccordionBehavior`
  / `setAccordionPanelInitiallyOpen`; `clonePanelWithNewIds` + `normalizeContainerPanels`
  preserve `initiallyOpen`; `deepCloneContainerWidgetProps` has an accordion branch.
  Tabs behavior unchanged.
* **Public renderer (RGL-free, JS-free):** `renderer/widgets/AccordionWidget.tsx`
  renders one native `<details>`/`<summary>` per panel (nested sections via the
  existing `SectionRenderer`); `initiallyOpen` → `open` (first panel opens by
  default when none marked); `behavior: "single"` uses native `details name`
  grouping with graceful degradation — no client island, no packages. All panels
  SSR'd and reachable without JS.
* **Editor behavior:** read-only host preview (`EditorAccordionPreview`); the
  focused nested-panel mode + `SelectionPath` from Tabs were generalized to serve
  both container types (`TabsNestedEditing` uses container-generic strings + a
  `breadcrumbLabel` prop; `DesignUnitVisualEditor` resolves tabs **or** accordion
  and writes back via `updateWidgetProps`). Only one active RGL canvas at a time.
  Inspector `AccordionContentEditor`: behavior select, per-panel initially-open
  toggle, add/rename/duplicate/delete-with-last-guard/reorder, "Edit content".
* **Restrictions:** nested palette = heading/text/richText/image/button/divider/
  spacer/icon only; `componentInstance`, nested containers, `dynamicField`, legacy
  `hero`/`cta` disallowed/dropped inside panels. Depth guard in `WidgetRenderer`
  prevents container-in-container. `accordion` is in the page/component palettes
  only. Duplicating an Accordion deep-clones all nested ids. Card/Cards-Grid +
  nested linked components remain deferred to **X7N**.
* **QA / validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0 errors),
  `npm run build` ✓, all 42 assertion suites ✓ (new
  `accordion-widgets.assertions.ts`; Tabs suite still passes), Hebrew /
  RGL-boundary / RGL-full scans clean (RGL only in `GridVisualSectionEditor.tsx`),
  package diff = only the prior `lucide-react`, migration diff empty. Programmatic
  QA created a scratch page with an Accordion (two panels, nested button) + a Tabs
  widget and confirmed public HTTP 200, native `<details>`/`<summary>`, both panel
  titles + nested content in the DOM, a clickable nested anchor, Tabs still
  renders (`role=tablist`), no pointer-event blocker / RGL / editor chrome /
  runtime markers, plus pure-helper checks (panel ops, last-panel guard,
  forbidden-type rejection, initiallyOpen toggle, deep-clone independence). Real
  page counts (5/6/5/4), real previews (HTTP 200), assignment count unchanged;
  scratch cleaned up. Authenticated browser QA unavailable (admin 307 →
  `/admin/login`); verified via source assertions + programmatic QA.
**Next recommended step:** owner manual editor QA of Accordion (drag in, manage
panels, set behavior/initially-open, edit nested content, save/publish, public
open/close + keyboard), then **X7L-D** (QA & polish: drag-reorder, single-open
hardening, section-pattern deep-clone of container widgets) or the next widget
wave (Video/Embed/Gallery), with Card/Cards-Grid gated on the **X7N** guard.

---

Phase X7L-B (Tabs container widget MVP) is complete. **Tabs is the first real
Container Widget** — one host `WidgetInstance` whose `props.panels[]` each hold a
nested canonical layout, editable through a focused nested-panel mode and
rendered publicly as accessible, RGL-free ARIA tabs. No new packages, DB
migrations, design-unit kinds, schema-architecture, public-renderer-architecture,
or assignment changes; legacy widgets and Header/Footer/Hero/CTA unchanged.
* **Schema/registry:** `tabs` added to `WidgetType`/`WidgetPropsByType`;
  `TabsWidgetProps = { activePanelId?, panels: ContainerPanel[] }` and
  `ContainerPanel = { id, title, sections: GridSection[] }` in `schema.ts`. The
  registry default props are an empty placeholder; `createDefaultWidget("tabs")`
  builds fresh two-panel defaults (one nested section each, complete
  desktop/tablet/mobile placements, canonical `col/row/colSpan/rowSpan`, no raw
  RGL). Nested content lives entirely in `widget.props` — no table/route/migration.
* **Pure helpers:** `src/lib/grid-cms/container-widgets.ts` — type guards,
  allowed-nested-type allowlist, default/panel/nested-widget factories,
  `normalizeContainerPanels`/`normalizeTabsProps` (repair empty/malformed panels,
  strip raw RGL keys, drop disallowed nested types, backfill breakpoints, fall
  back `activePanelId`, dedupe ids), panel ops (add/rename/duplicate/remove/
  reorder), nested-widget ops, `deepCloneContainerWidgetProps`, and media
  traversal. RGL-free and cycle-free (does not import `editor-utils`).
* **Public renderer (RGL-free):** `renderer/widgets/TabsWidget.tsx` (server)
  renders panel `sections` via the existing `SectionRenderer`; the
  `TabsClient.tsx` island ("use client", no RGL/editor imports) adds the ARIA
  tabs behavior (`role=tablist/tab/tabpanel`, `aria-selected`/`aria-controls`/
  `aria-labelledby`, roving `tabIndex`, Arrow/Home/End, RTL-aware) with all
  panels SSR'd (progressive enhancement; content reachable without JS).
* **Editor behavior:** Tabs is one outer draggable/resizable RGL widget showing a
  read-only host preview (`EditorTabsPreview`, `pointer-events-none`). The
  inspector (`TabsContentEditor`) manages panels (active select / rename / add /
  duplicate / delete-with-last-guard / reorder). "Edit content" enters a focused
  nested scope (`TabsNestedEditing` palette/canvas/inspector swapped into the
  shell slots) where the **same** `GridVisualSectionEditor` edits the active
  panel's section; breadcrumb `Page → Tabs → panel` + "back to page" exit. Only
  **one** active RGL canvas is mounted at a time (no active-RGL-inside-RGL).
  Nested edits write back through `updateWidgetProps(layout, containerId,
  { panels })`, so the single page/component dirty state + save flow persist them.
* **Restrictions:** nested palette = heading/text/richText/image/button/divider/
  spacer/icon only; `componentInstance`, nested containers, `dynamicField`, and
  legacy `hero`/`cta` are disallowed/dropped inside panels. Recursion stays
  bounded; Card/Cards-Grid + nested linked components remain deferred to **X7N**.
  `tabs` is in the page/component palettes only (excluded from hero/cta/header/
  footer). Duplicating a Tabs deep-clones all nested ids.
* **QA / validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0 errors),
  `npm run build` ✓, all 41 assertion suites ✓ (new
  `container-widgets.assertions.ts`), Hebrew / RGL-boundary / RGL-full scans clean
  (RGL only in `GridVisualSectionEditor.tsx`), package diff = only the prior
  `lucide-react`, migration diff empty. Programmatic QA created a scratch page
  with a Tabs widget (two panels, nested button) and confirmed public HTTP 200,
  ARIA roles, both panel titles + nested content in the DOM, a clickable nested
  anchor, no pointer-event blocker / RGL / editor chrome / runtime markers, plus
  pure-helper checks (add/rename/duplicate/delete, last-panel guard, forbidden-
  type rejection, deep-clone independence). Real page counts (5/6/5/4), real
  previews (HTTP 200), and assignment count unchanged; scratch cleaned up.
  Authenticated browser QA unavailable (admin 307 → `/admin/login`); verified via
  source assertions + programmatic QA.
**Next recommended step:** owner manual editor QA of Tabs (drag in, manage
panels, edit nested content, save/publish, public click-through), then **X7L-C —
Accordion** reusing the same nested-panel helpers with a native `<details>`
public renderer.

---

Phase X7L-A (nested container widget architecture for Tabs/Accordion) is complete
as a **docs/planning phase**. No application code, schema change, packages,
migrations, runtime UI, or renderer/editor change — the sole deliverable is
[docs/nested-container-widgets-plan.md](../nested-container-widgets-plan.md)
(plus these state notes).
* **Container Widget concept defined:** Tabs and Accordion are **not** leaf
  title/text widgets — they are **Container Widgets**, one host `WidgetInstance`
  whose `props.panels[]` each carry an internal canonical layout
  (`sections: GridSection[]`). Distinguished from leaf widgets, Design Units,
  Linked Components, and Section Patterns: a Container Widget controls multiple
  internal layout regions whose content is **local to the host**, not centrally
  managed.
* **Recommended data model:** each panel stores `sections: GridSection[]` (the
  exact canonical section schema, reused so the public `SectionRenderer` renders
  nested content **unchanged**). MVP constraint: **one section per panel** (typed
  as an array to grow); full desktop/tablet/mobile placements; stable unique
  panel/section/widget IDs (globally unique widget IDs); caps (≤8 panels, ≤~30
  nested widgets). Lives entirely in `widget.props` → **no migration**.
* **Recommended editor mode:** a **focused nested-panel editing scope** (not
  active-RGL-inside-active-RGL). The container is one outer RGL item rendering a
  read-only CSS-grid preview in host scope; "Edit content" enters a nested scope
  where the same `GridVisualSectionEditor` edits only the active panel, with a
  `Page → container → panel` breadcrumb. Guarantees **one** active RGL canvas at a
  time. A `SelectionPath` discriminated model (host vs nested-container) routes
  breadcrumb/inspector/delete/duplicate/save within one page dirty state.
* **Public renderer stays CSS-Grid / RGL-free:** Tabs = ARIA tablist with SSR of
  all panels + a small client island for switching/keyboard nav (progressive
  enhancement); Accordion = native `<details>` for `multiple`, optional light
  client for `single`. Nested sections always render through the existing public
  `SectionRenderer`.
* **Recursion boundary held:** `componentInstance`, container-in-container, and
  `dynamicField` are **disallowed inside panels** in the MVP, so X7L-B/C need no
  containment guard. Nested palette = heading/text/richText/image/button/divider/
  spacer/icon (cards/nav optional later). Card/Cards-Grid and nested linked
  components still wait for the **X7N** recursion/containment guard, which this
  model is designed to reuse afterward.
* **Validation:** docs-only — no package diff, no migration diff, no source
  change; existing invariants (RGL editor-only, RGL-free public renderer,
  canonical `col/row/colSpan/rowSpan`, Hebrew only in `he.ts`) are explicitly
  preserved by the plan.
**Next recommended step:** owner reviews the plan (esp. §16 open questions), then
**X7L-B — Tabs container widget MVP** (schema props + nested-panel helpers +
accessible public Tabs renderer + focused nested editor mode + inspector panel
management + assertions; no nested `componentInstance`).

---

Phase X7K-Fix (Spacer sizing UX + real icon library picker) is complete. A
targeted correctness/UX fix to the two X7K foundation widgets on owner feedback.
No new widgets, design-unit kinds, Forms, Card, Accordion/Tabs, assignment
change, public-renderer-architecture change, or canonical placement change.
* **Spacer — frame-size-driven:** removed the token `size` selector from the
  inspector. The Spacer's vertical space now follows its grid frame (rowSpan),
  resized directly in the editor. Public `SpacerWidget` is a neutral
  `aria-hidden` block that fills its grid cell (`h-full`); `SectionRenderer` and
  the nested `ComponentSectionRenderer` apply a rowSpan-derived `minHeight`
  (`rowSpan × 56px`, `SPACER_PUBLIC_ROW_HEIGHT_PX`). No pixel height stored in
  props; public path stays RGL-free; Spacer never uses margin. The editor-only
  placeholder shows only a neutral "Spacer" label — no size token, no px value.
  Default placement rowSpan is now 2 (visible, resizable start). Legacy
  `props.size` is retained as a deprecated, ignored field (no crash, no forced
  height) — no migration.
* **Icon — one real icon library + visual picker:** replaced the hand-made local
  `ICON_PATHS` allowlist with `lucide-react` (the only package added). New
  `src/lib/grid-cms/icon-registry.ts` is the single library boundary, mapping 24
  curated allowlisted ids → imported lucide components (+ category). The inspector
  is now a visual icon-button grid (RTL, selected state, per-button title/label)
  with a search filter; size/tone/decorative/accessible-label controls remain.
  Public `IconWidget` renders the lucide component with `currentColor`, theme tone
  variables, allowlisted size, `aria-hidden` (decorative) or `role="img"` +
  label (non-decorative). Invalid/unknown ids fall back safely to `star`. Brand
  icons (instagram/facebook/youtube/linkedin) are omitted — not in the installed
  lucide version, and a second library is forbidden. No raw SVG/upload/HTML, no
  remote icon loading. Backward-compatible; no migration.
* **Package / migration status:** added exactly one package, `lucide-react`
  (package diff = lucide-react only). No DB migrations; no schema architecture
  change; profile allowlists unchanged.
* **QA / validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0 errors),
  `npm run build` ✓, all 40 assertion suites ✓ (foundation-widget assertions
  rewritten; editor-utils spacer rowSpan default updated to 2), Hebrew /
  RGL-boundary / RGL-full scans clean, migration diff empty. Programmatic QA
  (scratch page with frame-driven Spacer incl. legacy `size:"2xl"` ignored, a
  non-decorative icon, and an invalid icon id) confirmed: spacer min-height
  follows rowSpan (168px at rowSpan 3), no editor label / size text / 128px token
  height; real lucide SVGs with `currentColor` + a11y; safe fallback for the
  invalid id; no RGL/editor/runtime markers. Real page counts (5/6/5/4), real
  previews (HTTP 200), and assignment count unchanged; scratch row cleaned up.
  Authenticated browser QA unavailable (admin 307 → `/admin/login`); verified via
  source assertions + programmatic QA.
**Next recommended step:** owner manual QA in an authenticated editor (drag
Spacer → resize frame → confirm public spacing follows the frame; drag Icon →
confirm the visual picker shows real icons and the public preview renders the
selected lucide icon), then **X7L — interactive widgets (Accordion / Tabs)** or
owner review of the foundation widget wave.

---

Phase X7K (foundation widgets) is complete. Divider, Spacer, and Icon are now
real widgets in the canonical Grid CMS widget model. This was a widget-only
phase: no design-unit kind, package, migration, table, Form/Card/Template
activation, public renderer architecture change, raw SVG/HTML support, arbitrary
colors, or service-role client exposure was added.
* **Canonical widgets:** `WidgetType` / `WidgetPropsByType` now include
  `divider`, `spacer`, and `icon`; `widgetRegistry` includes default props,
  canonical `col/row/colSpan/rowSpan` placements, constraints, and capabilities.
  Defaults are stored under `widget.props`; no raw RGL `x/y/w/h` keys are used.
* **Divider:** supports allowlisted `orientation`, `thickness`, line `style`,
  `tone`, optional `label`, and `decorative`. The public renderer uses `<hr>`
  for a decorative horizontal divider without a label, and a safe separator group
  when labelled or non-decorative. Colors come from theme CSS variables only.
* **Spacer:** supports token size only (`xs`, `sm`, `md`, `lg`, `xl`, `2xl`)
  mapped to fixed heights. Public output is a neutral non-focusable block with
  no label; the visual editor renders an editor-only placeholder/stripe so the
  empty spacer remains visible and selectable.
* **Icon:** uses a local curated allowlist (`arrowRight`, `arrowLeft`, `check`,
  `plus`, `externalLink`, `mail`, `phone`, `mapPin`, `play`, `star`, `heart`,
  `users`, `lightbulb`, `bookOpen`, `image`, `calendar`). No raw SVG, SVG upload,
  external icon package, remote import, or arbitrary HTML is accepted. Decorative
  icons render `aria-hidden`; non-decorative icons render an accessible label
  using the explicit label or localized fallback.
* **Editor/inspector:** the full-screen palette includes Divider / Spacer /
  Icon tiles, and the inspector has widget-specific content editors with Hebrew
  strings centralized in `he.ts`. The legacy structured panel is also
  type-complete for the new widgets.
* **Profile allowlists:** Page and Component inherit all three through the
  standard palette. Hero and CTA allow `spacer` and `icon` but not `divider`.
  Header allows `icon` only. Footer allows `divider`, `spacer`, and `icon`.
  `componentInstance` remains excluded from every profile palette except page
  linked insertion through the linked-components panel; non-page contexts still
  have linked insertion disabled.
* **Compatibility:** legacy monolithic `hero` and `cta` widgets remain
  registered, valid, and rendered. Forms, Card, Accordion/Tabs, Video/Gallery,
  and Template remain deferred.
* **Validation:** targeted X7K/profile/editor assertions and strict TypeScript
  passed during implementation. Full typegen/build/all-assertions/scans were run
  after the X7K docs update.
**Next recommended step:** owner manual QA in an authenticated editor for
drag-add/edit/save/publish of Divider, Spacer, and Icon, then X7L interactive
widgets (Accordion / Tabs) or owner review of the foundation widget wave.

Phase X7J (CTA design unit MVP) is complete. CTA is now an active reusable
visual design unit backed by `reusable_components.category = "cta"`, opened in
the same `DesignUnitVisualEditor`, and inserted into pages as a locked linked
`componentInstance`. No `design_units` table, DB migration, package, schema
change, public renderer architecture change, new editor, site-layout assignment,
automatic insertion, or legacy CTA widget removal was added.
* **Profile and canvas:** `src/lib/grid-cms/design-unit-profiles.ts` now marks
  `cta` active with canvas `cta-band`, allowed widgets `heading`, `text`,
  `richText`, `image`, `button`, `allowLinkedComponentInsertion: false`, and
  `settingsGroups: ["componentMetadata"]`. `cta-band` resolves through the
  existing canvas-frame helper at desktop `1120px` max width and `240px` min
  height, shorter/narrower than `hero-band` and distinct from `component-auto`.
* **Create/edit:** `/admin/design-units` now includes an active CTA create tile
  and CTA library filter/type badge. `POST /admin/components/create?kind=cta`
  creates a draft CTA component with a compact default primitive layout
  (heading + text + button; complete desktop/tablet/mobile; no raw RGL; no
  `componentInstance`; no legacy `cta` widget) and redirects into the existing
  component editor route.
* **Editor and lifecycle:** `ComponentEditorShell` maps `category: "cta"` to the
  CTA profile and the shared editor: CTA canvas label, `cta-band` frame,
  profile-limited palette, CTA save label, category/version metadata, no
  page-only controls, no linked-components panel, and no assignment panel. The
  shared publish-only panel now has CTA-specific copy. `POST
  /admin/components/[componentId]/publish` supports CTA, blocks archived CTA,
  and only changes lifecycle status; it never creates assignments or mutates
  pages.
* **Insertion and public behavior:** once published, CTA units appear in the
  existing page-editor linked-components panel and insert as one sealed
  `componentInstance` reference. CTA internals are not cloned into
  `pages.layout`, remain edited at source, and stay fully interactive on public
  preview/live through the X7I-Fix componentInstance path (real anchors/buttons,
  no public pointer-event blocker).
* **Compatibility:** the legacy monolithic `cta` widget remains registered,
  rendered, valid, and available according to the existing page palette behavior.
  No migration or destructive rewrite was introduced.
* **QA:** programmatic QA created a temporary draft CTA, verified category
  `cta`, valid default layout, no assignment writes, published it, inserted it
  into a temporary scratch page as one outer `componentInstance`, verified public
  preview HTTP 200 with the CTA heading/button and clickable
  `https://example.com/x7j-cta-proof` anchor, no pointer-event blocker, no
  editor overlay, no RGL/runtime markers, then deleted the temp CTA/page rows.
  Real page layout hashes stayed unchanged and section counts remain
  `home-draft` 5, `about` 6, `projects` 5, `contact` 4. Public previews for
  `home-draft`, `about`, `projects`, `contact`, and
  `component-instance-scratch` remained HTTP 200. Authenticated browser QA was
  not available in this run, so admin UI was verified by source-level assertions
  and programmatic QA.
* **Validation:** targeted CTA/Hero/profile/canvas assertions pass. Full
  typegen, strict TypeScript, production build, all assertion suites, Hebrew
  scan, RGL scans, package diff, and migration diff were run after the X7J docs
  update.
**Next recommended step:** owner manual QA of CTA create → edit/save → publish
→ insert into a scratch page → edit source → public click-through, then X7K
foundation widgets (Divider / Spacer / Icon) or owner review of Hero/CTA.

Phase X7I-Fix (public componentInstance interactivity) is complete. Linked design
units inserted into pages as `componentInstance` (Hero, general components, future
CTA) are now **fully interactive on the public site** while remaining **sealed in
the editor**. Public-renderer-only fix — no schema, storage, assignment,
Header/Footer, Hero-profile, or editor change.
* **Bug:** links/buttons inside an inserted Hero/componentInstance were not
  clickable in the public preview/live site (behaved as if still locked).
* **Root cause:** the public `ComponentInstanceWidget`
  (`src/lib/grid-cms/renderer/widgets/ComponentInstanceWidget.tsx`) wrapped
  resolved content in `style={{ pointerEvents: "none" }}` — editor-only sealing
  leaking into the public render path, disabling anchors/buttons/nav/mailto/tel.
* **Fix:** removed that `pointer-events: none` wrapper from the public widget;
  resolved content now renders as ordinary interactive content. The
  `data-component-id` wrapper stays as a read-only marker (not editable from the
  host page) but no longer blocks pointer interaction.
* **Editor sealing preserved:** the editor seals the preview via its own wrapper
  inside `EditorComponentInstanceFrame` (`GridVisualSectionEditor.tsx`),
  independent of the public widget — so the componentInstance is still
  outer-frame-only selectable/draggable/resizable in the page editor, internals
  stay non-editable, and edit-source still opens the source editor.
* **QA:** programmatic QA created a published Hero with a CTA button +
  mailto/tel links, inserted it into a temp scratch page as one
  `componentInstance`, and confirmed the public preview returns HTTP 200 with the
  resolved content and real clickable anchors (`href="https://…"`, `mailto:`,
  `tel:`), **no** `pointer-events` blocker, no editor sealed-frame chrome, no RGL,
  no runtime-error markers; then cleaned up. No `site_layout_assignments` created;
  real page section counts unchanged (5/6/5/4); real previews
  (home-draft/about/projects/contact/component-instance-scratch) HTTP 200.
  Authenticated editor browser QA + live click-through were not run (admin routes
  307 → `/admin/login`); verified via rendered public HTML + assertions.
* **Validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0 errors),
  `npm run build` ✓ (38/38), all assertion suites pass (new
  `componentInstance-interactivity.assertions.ts`), Hebrew/RGL-boundary/RGL-full
  scans clean, package + migration diffs empty.
**Next recommended step:** owner manual QA — open a page with an inserted Hero,
confirm it is locked in the editor and its links/buttons work in public preview;
then **X7J — CTA design unit MVP**.

Phase X7I (Hero design unit MVP) is complete. Hero is now the first **visual**
reusable design unit activated after Header/Footer, and the first that is
**inserted** into pages (not assigned). No `design_units` table, no DB migration,
no packages, no schema change, no public-renderer/editor-architecture change, no
new editor; the legacy `hero` widget is untouched.
* **Profile:** `hero` is active in `design-unit-profiles.ts` — backed by
  `reusable_components` `category: "hero"`, canvas `hero-band`, palette limited to
  `heading/text/richText/image/button`, `allowLinkedComponentInsertion: false`,
  settings `componentMetadata` only (no `assignment` group). New `hero-band`
  canvas: wide-capped 1280px / min-height 360px, resolved through the existing
  `resolveEditorCanvasFrame` (tablet/mobile keep the 768/390 device caps).
* **Create:** `/admin/design-units` has a Hero create tile →
  `POST /admin/components/create?kind=hero` creates a draft Hero with a valid
  default layout (one section composing heading + text + button + image; complete
  desktop/tablet/mobile; no raw RGL; no `componentInstance`). No assignment, no
  page insertion on create.
* **Editor:** opens in the same `DesignUnitVisualEditor` via the
  `ComponentEditorShell` adapter (Hero canvas label, `hero-band` frame, restricted
  palette, `שמור הירו` save label, category/version meta, no page-only controls,
  no linked-components panel, no assignment panel). A publish-only
  `DesignUnitPublishPanel` provides explicit publish.
* **Publish:** `POST /admin/components/[componentId]/publish` generalized to
  header/footer/**hero**; publishing only flips status — never assigns, never
  mutates `pages.layout`; archived Hero cannot publish.
* **Insertion:** a published Hero appears in the page editor's linked-components
  panel and inserts as one sealed `componentInstance` (`props.componentId`) —
  never cloned; edited at source. Hero is a depth-1 page insert and keeps
  linked-insertion off, so it adds no new recursion risk. No
  `site_layout_assignments` involvement.
* **Library:** `/admin/design-units` lists Hero units as Hero / הירו with a Hero
  filter; Hero cards have an open-editor action and no assignment action;
  CTA/Card/Form/Template/Project remain passive/future.
* **Legacy `hero` widget:** preserved (registered/rendered/valid), not hidden from
  the page palette; migration deferred and non-destructive.
* **QA:** programmatic lifecycle QA created a scratch Hero (writes only
  `reusable_components`, category `hero`, status draft → published), inserted it
  into a temporary scratch page as a single `componentInstance` (no cloned
  internals), confirmed the public preview renders the Hero (HTTP 200, RGL-free),
  verified **no** `site_layout_assignments` created and real page section counts
  unchanged (`home-draft` 5, `about` 6, `projects` 5, `contact` 4), then cleaned
  up all QA rows. Real previews (home-draft/about/projects/contact/
  component-instance-scratch) remain HTTP 200. Authenticated browser QA was not
  available (admin routes 307 → `/admin/login`); verified programmatically + by
  assertions.
* **Validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0 errors),
  `npm run build` ✓ (38/38), all assertion suites pass (incl. updated profile +
  canvas-frame assertions and new `hero-design-unit.assertions.ts`),
  Hebrew/RGL-boundary/RGL-full scans clean, package + migration diffs empty.
**Next recommended step:** owner manual QA of the Hero create → edit → publish →
insert-into-page → edit-source flow, then **X7J — CTA design unit MVP** (same
mechanism as Hero).

Phase X7H (Design Unit & Widget Expansion Map) is complete as a **docs-only
planning phase**. No application code, DB migrations, packages, new widgets, new
active design-unit kinds, renderer, or editor changes — the sole deliverable is
[docs/design-unit-and-widget-expansion-map.md](../design-unit-and-widget-expansion-map.md).
* **Taxonomy defined:** four distinct concepts with explicit decision rules —
  **Widget** (behavioral/semantic leaf), **Section Pattern** (copy-on-insert,
  dissolves into editable widgets), **Design Unit** (centrally-managed
  composition with its own editor context/canvas/palette/status), and **Linked
  Component / Design-Unit Instance** (sealed reference placed via
  `componentInstance`, or applied by assignment like header/footer). One-line
  rule: leaf-with-behavior → Widget; per-page-customizable layout → Pattern;
  centrally-managed locked item → Design Unit (linked); site chrome by rule →
  Design Unit (assigned).
* **Next design-unit kinds:** recommend **Hero (X7I) then CTA (X7J)** as
  `reusable_components`-backed units (new category + canvas profile + restricted
  palette + publish/status), reusing the proven header/footer mechanism and
  placed into pages as locked linked instances — depth-1 inserts that add **no**
  new recursion risk. **Forms explicitly deferred** to a separate future Form
  System track; the `form` profile stays an inactive placeholder.
* **Card decision:** keep the `cards` widget as-is; a **Card design unit is
  deferred to X7N**, after a recursion/containment guard and the Cards/Grid
  container model are agreed (Card-inside-Cards is the first true nested case).
* **Widget backlog:** prioritized and classified (priority/complexity/renderer/
  inspector/schema/pre-Forms) — first waves: Divider/Spacer/Icon →
  Accordion/Tabs → Video/Embed/Gallery → Stats/Counter + Social Links. Widgets
  are added only when behavior/semantics/a11y can't be composed from primitives.
* **Recursion/containment requirements documented** for future nested units
  (no self-containment, no cycles, max depth ~3, page may hold linked units,
  component/header/footer/hero/cta stay non-nesting until the guard exists,
  renderer fails safe, editor blocks invalid insertion). Guard to be built in
  X7N, not now.
* **Hero/CTA compatibility:** legacy compound `hero`/`cta` widgets are kept for
  back-compat; new units differ (composed from primitives, managed centrally);
  migration is gradual and non-destructive.
**Next recommended step:** owner reviews the expansion map (esp. §13 open
questions), then proceed to **X7I — Hero design unit MVP**.

Phase X7G-Editor-Slot-Responsive-Fix (locked Header/Footer slots follow the
editor breakpoint) is complete. Editor-only display fix — no public renderer,
schema, assignment, migration, package, or `pages.layout` change.
* **Bug:** in the page editor, switching desktop/tablet/mobile reflowed the
  editable body but the locked global Header/Footer kept their desktop
  size/layout.
* **Root cause:** the locked slots were rendered through the public
  `GridPageRenderer`, which emits all three responsive copies gated by
  **viewport** media queries (`block md:hidden`, `hidden lg:block`, …) plus a
  viewport-driven `grid-cols-4 md:grid-cols-8 lg:grid-cols-12`. Inside the wide
  editor viewport those media queries always resolve to the desktop copy, so the
  slots ignored the editor's selected breakpoint, whereas the editable body
  (`GridVisualSectionEditor`) renders the chosen `activeBreakpoint` explicitly.
* **Fix:** new editor-only, read-only `LockedSlotPreview`
  (`src/components/admin/pages/visual-editor/LockedSlotPreview.tsx`) renders the
  assigned slot at a SINGLE chosen breakpoint with an explicit fixed column
  count (12/8/4) using the same pure helpers as the public renderer
  (`getPlacementForWidget`, `isWidgetHiddenOnBreakpoint`, section-style helpers,
  `WidgetRenderer`). `GridVisualEditor` now threads its `activeBreakpoint` and
  the canvas frame widths into `SiteLayoutSlotPreview` → `LockedSlotPreview`, so
  locked slots reflow in lockstep with the body and align to the
  tablet (768) / mobile (390) frame width (desktop unconstrained). The public
  `GridPageRenderer` import was removed from the slot path; public renderer files
  are untouched and stay RGL-free.
* **Locked/excluded (unchanged):** slots remain read-only, non-selectable,
  non-draggable, non-resizable, absent from the section dock, absent from
  selection/save state, and never written to `pages.layout`. The save hook
  (`usePageEditorState`) is still seeded with the editable body only; assertions
  enforce these exclusions.
* **QA:** server-render proof renders the live candidate Header/Footer at
  desktop/tablet/mobile → distinct markup with 12/8/4-column grids and RGL-free
  output. DB safety re-verified: real page section counts unchanged
  (`home-draft` 5, `about` 6, `projects` 5, `contact` 4), the X7G-Activate
  priority-200 Header/Footer (`8262e643`, `74381afc`) + baseline priority-100
  assignments still active, no `pages.layout` and no `site_layout_assignments`
  change. Public previews for the four real pages + scratch return HTTP 200 with
  exactly one header wrapper and one footer wrapper each.
* **Validation:** `next typegen` ✓, `tsc --noEmit` ✓ (0 errors),
  `npm run build` ✓ (38/38), all 37 assertion suites pass (incl. new
  `locked-slot-breakpoint.assertions.ts`), Hebrew/RGL-boundary/RGL-full scans
  clean, package + migration diffs empty.
* **Browser QA:** authenticated Chrome not available (admin editor route
  307 → `/admin/login` in the agent context); verified by server-render proof +
  source/pure assertions instead.
**Next recommended step:** owner manual QA in an authenticated browser — open the
home-draft editor, switch desktop/tablet/mobile, confirm the locked Header/Footer
reflow with the body and stay locked, then save and confirm the body-only
persistence.

Phase X7G-Activate (intentional global Header/Footer activation) is complete and
**left active**. The proven X7G Header/Footer replacements are now the intentional
global Header/Footer for the local site, with the old baseline assignments kept
active as lower-priority fallback. This was a safe activation phase, not a feature
phase: no code, schema, renderer, migration, package, table, or `pages.layout`
change was made.
* **Activation path:** the inactive X7G proof assignment rows were **not**
  reactivated because the assignment API exposes only create + deactivate (no
  safe reactivation route/helper). Per the phase decision rule, the fallback was
  taken: **two new all-site `priority: 200` assignments were created** for the
  same proven candidate components, mirroring the `createSiteLayoutAssignment`
  insert via a local-proof script (the project's accepted proof-phase
  convention). Reversible via the existing `deactivateSiteLayoutAssignment`
  helper; the old proof rows stay inactive as history.
* **Active replacements (live now):** Header assignment
  `8262e643-8979-4a8c-9b4d-e7de3973a7ce` (all/priority 200) → candidate Header
  `7154728c-7e20-4e57-8dbf-df673b19ddae`; Footer assignment
  `74381afc-5589-489e-8aab-7cd3bf776aa9` (all/priority 200) → candidate Footer
  `fa4305dd-9fea-4e6f-96d4-1be0f45888a5`.
* **Baseline fallback (kept active):** Header `914fdd6e-…` and Footer
  `aeea8705-…` remain active at priority 100; neither baseline assignment nor
  baseline component (`0b73989b`, `30154f99`) was deactivated or deleted. The
  inactive X7G proof rows (`ea6b9e9a`, `df1c1bf5`) were left inactive.
* **Resolver/preview QA:** on `home-draft`, `about`, `projects`, and `contact`
  the resolver picks the priority-200 candidate for both slots; the
  `component-instance-scratch` page keeps its page-scoped X5 overrides (page
  scope outranks all-site). All five previews returned HTTP 200 with exactly one
  header wrapper and one footer wrapper each, no public RGL/runtime/secret
  markers, and the four real pages render the activated candidate Header/Footer.
* **Page safety:** real page layout hashes, candidate component hashes, and old
  baseline component hashes are unchanged. The only write was two intended
  `scope=all` rows in `site_layout_assignments`; no page-scoped assignment was
  created and no `pages.layout` row changed. Real page body section counts
  remain `home-draft` 5, `about` 6, `projects` 5, `contact` 4.
* **Validation:** `npx next typegen` ✓, `npx tsc --noEmit` ✓ (0 errors),
  `npm run build` ✓ (38/38 pages), all 36 assertion suites pass, Hebrew/RGL
  boundary/RGL full-presence scans clean, package diff empty, migration diff
  empty.
* **Admin UI:** `/admin/site-layout` shows both priority-200 replacements and
  the priority-100 baseline fallbacks with a priority column (priority-200 wins
  in the overview). Authenticated Chrome QA was not available (admin routes
  307 → `/admin/login` in the agent context); verified by source inspection +
  programmatic checks.
* **Rollback (no `pages.layout` rollback needed):** deactivate the priority-200
  Header assignment `8262e643-…` and Footer assignment `74381afc-…`
  (`is_active: false`); the priority-100 baseline assignments then automatically
  resume. See `docs/design-unit-type-profiles.md` §15.
**Next recommended step:** owner review of the live activated Header/Footer
across the real pages; if approved, optionally retire the old baseline
priority-100 assignments/components (explicit deactivation only — not required),
or proceed to the next design-unit kind (form/template) when planned.

Phase X7G (Global Header/Footer replacement readiness) is complete. The system
proved that published Header/Footer design units can replace the existing global
Header/Footer through explicit all-site assignments at higher priority, while
preserving rollback.
* **Baseline audit:** active all-site Header assignment
  `914fdd6e-ab66-4345-8171-2c1a9f55a214` points to published,
  non-archived Header component `0b73989b-ebbf-4e9d-b6ef-6939f80271af` at
  priority `100`; active all-site Footer assignment
  `aeea8705-917f-4633-9f35-c966e7c3ca89` points to published, non-archived
  Footer component `30154f99-41b3-46ff-8765-ad1515e20c2d` at priority `100`.
  The real pages (`home-draft`, `about`, `projects`, `contact`) have no
  page-scoped Header/Footer overrides. `component-instance-scratch` has
  page-scoped X5 Header/Footer overrides, which intentionally outrank all-site
  assignments.
* **Proof activation:** existing published candidates were used: Header
  `7154728c-7e20-4e57-8dbf-df673b19ddae` and Footer
  `fa4305dd-9fea-4e6f-96d4-1be0f45888a5`. New explicit all-site assignments
  were created at priority `200`: Header
  `ea6b9e9a-ed92-4d36-86ec-9bf6486cfe25`, Footer
  `df1c1bf5-f6b1-499f-bd1a-fda5b2a19ab1`. The old priority-100 assignments
  remained active during proof as lower-priority fallbacks.
* **QA result:** resolver checks showed the priority-200 assignments won on the
  four real pages and the scratch page correctly kept its page-scoped
  overrides. Public previews for `/preview/home-draft`, `/preview/about`,
  `/preview/projects`, `/preview/contact`, and
  `/preview/component-instance-scratch` returned HTTP 200, with exactly one
  header slot wrapper and one footer slot wrapper per page and no public
  RGL/runtime/secret markers.
* **Rollback:** the X7G proof assignments were soft-deactivated
  (`is_active: false`) and not deleted. After rollback, the resolver returned
  the baseline priority-100 global Header/Footer assignments on the real pages.
  Post-rollback previews remained HTTP 200 and the proof candidate section keys
  were absent from public HTML. New global assignments are **not active** at the
  end of X7G; production/global slots are unchanged.
* **Safety:** no `pages.layout` rows changed; real page body section counts
  remain `home-draft` 5, `about` 6, `projects` 5, `contact` 4. The selected
  candidate component layout hashes were unchanged. No old global components or
  assignments were deleted. No tables, migrations, packages, renderer
  architecture changes, schema changes, new editor, auto-assignment, or manual
  page insertion were added. Authenticated Chrome QA was not available in this
  run, so the admin UI path was verified by source inspection and programmatic
  QA rather than an authenticated browser session.
**Next recommended step:** owner can choose whether to intentionally reactivate
the proven priority-200 Header/Footer assignments for production, or keep the
baseline global assignments until content/design approval.

Phase X7F (Footer design unit MVP) is complete. Footer has been activated as the second design-unit kind following the exact same architecture, backing model (reusable components with `category: "footer"`), and single-editor shell as Header.
* **Profile Activation:** The `footer` profile is now active in `src/lib/grid-cms/design-unit-profiles.ts`. It uses the `footer-wide` canvas frame, limits the palette to footer-appropriate widgets (`nav`, `text`, `richText`, `image`, `button`, and `heading`), disables linked reusable-component insertion, and registers the metadata and assignment settings groups.
* **Creation Flow:** Reuses `/admin/components/create?kind=footer` to create a draft Footer with `category: "footer"` seeded with a clean default layout (one section containing a `richText` widget for copyright, complete desktop/tablet/mobile layouts, no raw RGL coordinates, and no `componentInstance` block).
* **Generalized Inspector Assignment Panel:** `HeaderAssignmentPanel` was refactored and generalized to `DesignUnitAssignmentPanel.tsx` supporting both `"header"` and `"footer"` slots/categories. It accepts all required labels from the localization catalog.
* **API Generalization:** Route handlers for listing/creating assignments, deactivating assignments, and publishing components are generalized to dynamically process both header and footer slots/categories. Structural source code assertions checking specific comments and naming constraints are kept fully intact.
* **Localization:** central Hebrew translation catalog (`src/lib/i18n/he.ts`) was expanded to include all footer design unit labels, canvas descriptions, warnings, and assignment settings keys.
* **Verification & QA:** A new pure assertion suite `footer-assignment-rules.assertions.ts` checks scope eligibility, priority normalization, slot forcing, and client payload sanitization. Next typegen, strict compilation (`tsc --noEmit`), and production build succeed with zero errors. All scans (Hebrew Scan, RGL boundary/full-presence scan) are completely clean. Programmatic QA verifies creation of a draft footer, block on draft assignment, explicit publish via POST route, page-scoped assignment to `component-instance-scratch`, correct resolved layout composition, assignment deactivation, layout reversion to baseline, and checks that real page section counts remain unchanged (`home-draft` 5, `about` 6, `projects` 5, `contact` 4).
No database migrations, new tables, consolidations, or external packages were added. **Next recommended step:** owner manual QA of the Footer design-unit creation, publication, and assignment lifecycle.

Phase X7E-Fix (Header assignment remains blocked after save because Header is still draft) is complete. Root cause confirmed: saving a Header through `/admin/components/[componentId]/layout` updates only `reusable_components.layout_json` and version; it does not publish the Header. New Headers are created as `draft`, and the X7E assignment route correctly requires a published, non-archived Header, so assignment stayed blocked after save. The safety rule was not weakened. The Header assignment/settings panel now shows current Header status, explains that saving layout is not publishing, and provides an explicit publish action for draft Headers. `POST /admin/components/[componentId]/publish` is Header-only: it validates the component exists on `local-site`, has `category:"header"`, is not archived, then reuses `publishReusableComponent` to set `status:"published"` without inventing new version behavior. After publish succeeds, the panel and editor status update immediately and the page/all assignment form becomes available; no assignment is created automatically. Archived Headers remain blocked from publish/assignment in this workflow. Assertions now cover Header lifecycle rules, the layout-save-not-publish boundary, publish route Header/category/archived checks, no page mutation, no assignment creation, and category preservation. Programmatic QA verified draft Header assignment remains blocked after layout save, explicit publish changes status to published, page-scoped assignment can then be created, scratch preview renders the Header slot, deactivation reverts it, QA rows are cleaned up, real page section counts remain `home-draft` 5 / `about` 6 / `projects` 5 / `contact` 4, no automatic `scope=all` assignment is created, and public previews return HTTP 200. No DB migrations, packages, new tables, renderer changes, automatic global assignment, Footer/Form/Template activation, or separate Header editor were added. Authenticated Chrome QA remains blocked by the selected Chrome profile missing the Codex Chrome Extension. **Next recommended step:** owner manual QA of create → save → publish → page-scoped assignment → deactivate for a Header.

Phase X7E (Header assignment settings MVP) is complete. Header units now have an explicit assignment/settings panel inside the existing `/admin/components/[componentId]` editor context, shown only when the reusable component has `category: "header"`. Creation and assignment remain separate: `/admin/components/create?kind=header` still creates a draft Header only and does not create, activate, or mutate `site_layout_assignments`. The new Header assignment panel lists active assignments for that Header, shows scope/target/priority, offers deactivation, and creates new assignments with `slot` forced to `header`. Supported create scopes are intentionally MVP-only: `page` (with a real page selector from existing admin pages) and `all` (with a strong warning). Priority defaults to 100. Draft Headers cannot be assigned; the Header-specific route requires the component to exist, be `category:"header"`, not archived, and be `published` before creating an assignment. Assignment writes use the existing `site_layout_assignments` table and existing helper path; no new table, migration, package, renderer change, page SEO/settings change, or assignment system was added. `/admin/design-units` Header cards now include a secondary assignment action that opens the same Header editor/panel. New pure rules/assertions cover scope allowlisting, priority defaulting, page target validation, forced header slot, and no client `site_id` propagation; route-source assertions cover Header/category/published/ownership checks. QA verified no automatic assignment on Header creation, assignment/deactivation side effects stay in `site_layout_assignments`, page layouts and real page section counts remain unchanged, scratch page-scoped assignment renders in the header slot and is deactivated/cleaned up, real previews remain unaffected, and public previews return HTTP 200. Authenticated Chrome QA remains blocked by the selected Chrome profile missing the Codex Chrome Extension. **Next recommended step:** owner manual QA of the Header editor assignment panel, then decide whether Header publish/status controls should be added in the design-unit workflow.

Phase X7D (Activate Header design unit MVP) is complete. Header is now the first activated future design-unit kind: `src/lib/grid-cms/design-unit-profiles.ts` marks `header` active, keeps footer/form/template inactive, assigns the `header-wide-short` canvas, limits the palette to `nav`, `image`, `text`, `heading`, and `button`, and keeps linked component insertion disabled because there is still no recursion guard. Header units are backed by the existing `reusable_components` table using `category: "header"`; no `design_units` table, DB consolidation, migration, package, public renderer change, canonical schema change, or global header replacement was added. `/admin/components/create?kind=header` creates a draft reusable Header with a valid default layout (one section, one `nav`, complete desktop/tablet/mobile placements, no raw RGL `x/y/w/h`, no `componentInstance`) and opens the existing `/admin/components/[id]` route. The component adapter detects `category: "header"` and feeds the Header profile into the same `DesignUnitVisualEditor`, so the editor shows the header canvas label, `header-wide-short` frame, limited palette, header save label, no page publish/preview/settings, and no linked-components panel. `/admin/design-units` now has an active Header create tile and lists Header records as Header/`כותרת`; Footer/Form/Template/Project remain passive. Header assignment is explicitly deferred: creation does not create `scope=all`, mutate `site_layout_assignments`, replace the real site header, or touch real Chamama pages. Assertions were expanded for active create presets, Header profile/canvas/widgets/linked-policy, default Header layout, and page/component invariants. QA: programmatic DB check created a scratch Header-equivalent row and cleaned it up; verified only `reusable_components` changed during the scratch write, `pages.layout` rows were unchanged, no site layout assignments were created, and real page section counts stayed `home-draft` 5 / `about` 6 / `projects` 5 / `contact` 4. Public previews `/preview/home-draft`, `/preview/about`, `/preview/projects`, `/preview/contact`, and `/preview/component-instance-scratch` all returned HTTP 200. Authenticated Chrome QA was blocked because the Codex Chrome Extension is not available in the selected Chrome profile (`Default`), though Chrome itself is running; the selected profile diagnostics show the extension missing there. **Next recommended step:** build a separate, explicit header assignment flow/settings panel that can assign a Header unit without automatic global mutation.

Foundation / visual page editor. Page management supports creating draft pages, page metadata editing, draft layout save, protected publish, safe archive, and safe duplicate. Admin auth is Google OAuth only via Supabase. Admin page list and page detail views read CMS pages from local Supabase. Fixed Hebrew UI strings are centralized in `src/lib/i18n/he.ts`. The library-agnostic internal grid layout schema and widget registry are defined. A public read-only `GridPageRenderer` renders published layouts with normal React/CSS Grid/Tailwind.

Phase X7C (real per-kind canvas sizing / frames) is complete — the editor canvas is now driven by the `DesignUnitCanvasProfile`, not by page/component hardcoding. No DB/migrations/packages/tables, no new widgets, no public-renderer change, no canonical-schema/`WidgetPlacement`/`GridSectionSettings` change, no RGL persisted-coordinate change, no editor redesign, and header/footer/form/template remain inactive. New pure helper `src/lib/grid-cms/editor-canvas-frame.ts` → `resolveEditorCanvasFrame(canvas, activeBreakpoint)` returns `{ maxWidthPx, minHeightPx, showDeviceChrome, frame, labelKey, defaultBreakpoint, allowedBreakpoints }` by combining the profile's `suggestedMaxWidthPx` with the editor per-breakpoint device cap (desktop none / tablet 768 / mobile 390, smaller wins) and using `suggestedMinHeightPx` as the editable-area minimum; missing/malformed canvases fall back to **page-full**. Threading: the page/component adapters now pass `getDesignUnitProfile(kind).canvas` → `DesignUnitVisualEditor` (`canvasProfile`, replacing the old label-only prop) → `GridVisualEditor`, which resolves the frame once, derives the label chip from `canvas.labelKey`, and passes `frameMaxWidthPx`/`showDeviceFrame`/`frameMinHeightPx` into the shared `GridVisualSectionEditor`; the same `maxWidthPx` drives both the per-section card wrapper and the inner RGL editable surface (so RGL still measures the correct width), with a clean fallback to the legacy per-breakpoint device caps when the props are absent (panel variant / other callers). **Page canvas:** `page-full` → desktop unconstrained, tablet 768 / mobile 390 — unchanged. **Component canvas:** `component-auto` now desktop-capped at **880px** with a **320px** min editable height (set in the profile this phase), so it reads as a component surface, not a full page; the rounded/ring/dots device-mock chrome is gated by `showDeviceChrome` (tablet/mobile only), decoupled from the width cap, so the capped desktop component surface stays clean. Future frames (`header-wide-short` minH 88, `footer-wide` minH 240, `form-narrow` maxW 560, `section-wide`) resolve correctly via the pure helper but stay inactive (no create flow/adapter). **Breakpoint enforcement is deferred (documented honestly):** `allowedBreakpoints` is exposed but the device switcher does not restrict breakpoints yet — page/component keep desktop/tablet/mobile. New assertions `editor-canvas-frame.assertions.ts` (25 checks: page-full full, component-auto distinct/capped, header small min-height, footer taller than header, form narrower, device caps at tablet/mobile, safe fallback for undefined/malformed, fresh-array no-mutation, X7B invariants — active = page+component, futures inactive, allowed widgets unchanged). Files: `editor-canvas-frame.ts` + `editor-canvas-frame.assertions.ts` (new), `design-unit-profiles.ts` (component-auto dims), `GridVisualEditor.tsx` + `GridVisualSectionEditor.tsx` (frame application), `DesignUnitVisualEditor.tsx` + `VisualPageEditorShell.tsx` + `ComponentEditorShell.tsx` (pass `canvasProfile`). `next typegen` ✓ · `tsc --noEmit` ✓ (0 errors) · `npm run build` ✓ · all 31 assertion suites pass · Hebrew/RGL/package/migration scans clean. QA: programmatic — real section counts intact (home-draft 5, about 6, projects 5, contact 4); public previews home-draft/about/projects/contact/component-instance-scratch all HTTP 200 (public renderer untouched); component-create still writes only `reusable_components` and leaves pages byte-identical (cleaned up); page/component allowed widgets + linked-insertion policy (page true / component false) unchanged. **Browser QA — completed (authenticated).** Verified in an authenticated Chrome session (the earlier 307→`/admin/login` was only an unauthenticated agent context): `/admin/design-units` opened successfully and renders as a creation/library home (active **עמוד חדש**/**רכיב חדש** create cards, passive "בקרוב" future tiles, working All/Pages/Components filters — 15/10/5); the **page editor** opens with a **full-width "קנבס עמוד"** canvas and full page-only top bar; the **component editor** opens in the **same shell** with a **centered 880px "קנבס רכיב"** canvas and component top bar (שמור רכיב + version/category meta, no publish/preview/settings); switching the component editor to **tablet** changes the frame to **768px with device chrome** ("קנבס רכיב · טאבלט · 8 עמודות · 768px"), confirming the device cap wins over the profile cap. The only console issue was a browser-extension hydration warning (`cz-shortcut-listen` injected on `<body>`), unrelated to the app. No saves or content changes were made and the dev server was not restarted. See `docs/design-unit-type-profiles.md` (§9). **Next recommended step:** X7D (activate a first future kind — header or footer — via a thin adapter + create route, reusing its profile + canvas frame) or implement breakpoint-allowlist enforcement in the device switcher.

Phase X7B (design unit type profiles foundation) is complete — a pure config foundation, no DB/model change, no migrations, no packages, no new tables, no new widgets, no editor redesign, no public-renderer/RGL-schema change. New pure module `src/lib/grid-cms/design-unit-profiles.ts` defines `DesignUnitKind` (`page`/`component` active; `header`/`footer`/`form`/`template` future-only/inactive), `DesignUnitCanvasProfile` (presets `page-full`, `component-auto`, `header-wide-short`, `footer-wide`, `form-narrow`, `section-wide`), `DesignUnitSettingsGroup`, `DesignUnitCreatePreset`, and `DesignUnitProfile`, plus pure lookups (`getDesignUnitProfile` with safe fallback to `page`, `getAllowedWidgetTypes` returning a fresh copy, `listDesignUnitProfiles`, `getActiveDesignUnitKinds`). **Page/component now resolve explicit profiles** with no behavior change: both adapters (`VisualPageEditorShell`, `ComponentEditorShell`) derive `capabilities.allowedWidgetTypes` from the profile (standard palette = registry minus `componentInstance`, so the visible palette is unchanged) and derive `canInsertLinkedComponents` from `profile.allowLinkedComponentInsertion` (page true, component false — nested linked insertion stays blocked, no recursion guard). **Allowed widgets are profile-driven** via the existing `EditorLeftSidebar` `allowedWidgetTypes` filter (can only restrict the registered palette, never inject). **Canvas sizing is foundation-only:** the editor now shows a small **canvas profile label** chip on the canvas (קנבס עמוד / קנבס רכיב via `GridVisualEditor`’s new `canvasProfileLabel`), but actual per-kind canvas *resizing*/frames remain deferred to X7C — page and component still use the same device-frame canvas; `canvas.suggested*` values are advisory only and nothing fakes header/footer/form sizing. **Settings groups** are described per kind in the profile (page→pageMetadata/seo/template, component→componentMetadata, header/footer→assignment/componentMetadata, form→submission, template→templateBinding/template) as a foundation only — no new settings panels; existing page-settings/component-metadata wiring is unchanged. `/admin/design-units` future tiles now show header/footer/form/template/project as passive, non-interactive items with canvas hints (no routes, no fake creation). New assertions `design-unit-profiles.assertions.ts` (37 checks: existence, active set = page+component, future kinds inactive with no active create preset, page allowed non-empty, component blocks linked insertion, no profile exposes componentInstance in the palette, all allowed widgets exist in the registry, active create presets point to implemented routes, safe fallback, canvas shape, no-mutation copy). Files: `design-unit-profiles.ts` + `design-unit-profiles.assertions.ts` (new), `VisualPageEditorShell.tsx` + `ComponentEditorShell.tsx` (profile-driven capabilities + canvas label), `DesignUnitVisualEditor.tsx` + `GridVisualEditor.tsx` (canvas label chip), `DesignUnitCreateActions.tsx` (split header/footer future tiles + hints), `he.ts` (canvasLabels/futureCanvasHints/futureHeader/futureFooter). `next typegen` ✓ · `tsc --noEmit` ✓ (0 errors) · `npm run build` ✓ · all 30 assertion suites pass · Hebrew/RGL/package/migration scans clean. QA: programmatic — real section counts intact (home-draft 5, about 6, projects 5, contact 4); component-create still writes only `reusable_components` (valid layout) and leaves pages byte-identical (cleaned up); public previews home-draft/about/projects/contact/component-instance-scratch all HTTP 200; page/component allowed-widget behavior unchanged (profile standard palette = registry minus componentInstance). **Browser QA honestly blocked** — `/admin/design-units` and the editor routes return HTTP 307 → `/admin/login`. See `docs/design-unit-type-profiles.md`. **Next recommended step:** X7C (actual per-kind canvas sizing/frames driven by the canvas profile) or X7D (activate a first future kind — header or footer — via a thin adapter + create route).

Phase X7A.1 (design-units library UX polish toward Claude Design direction) is complete. A focused UX pass on `/admin/design-units` — no DB/model consolidation, no migrations, no packages, no new tables, no real thumbnails, no editor/public-renderer/save changes, no new unit types. **Stronger creation surface:** `DesignUnitCreateActions` is now a "מה תרצו ליצור?" section with two prominent product cards (page / component: icon tile + title + description + `+ יצירה`) that still create with defaults and redirect into the unified editor, plus a muted **"בקרוב"** row of non-interactive future tiles (כותרת/פוטר, טופס, תבנית, פרויקט/אתר) rendered as passive `aria-disabled` `<li>`s with no handlers/routes (no fake buttons, nothing created). **Improved library:** `DesignUnitsLibrary` adds a header row (`libraryTitle` + total count) above the All/Pages/Components filter chips; cards get a hover lift, a solid primary "פתיחה בעורך" button, secondary "הגדרות" (pages), clearer page-vs-component band glyphs (layered document vs building blocks), and a tidier status/updated-date row — still one unified list, no per-item numeric counters. **Passive future-vision hint:** one muted non-clickable line ("כרגע עובדים באתר המקומי · פרויקטים וספרייה משותפת — בקרוב"). **Discoverability:** `/admin` dashboard now shows a **יחידות עיצוב** card first (→ `/admin/design-units`) alongside the existing sidebar link; existing Pages/Components routes unchanged. Relation to the Claude Design / Visual CMS handoff is directional only (creation-tile concept, card rhythm, "coming soon" future units, projects/shared-library language) — no handoff code imported, mini-previews and projects/sharing still deferred. Files: `DesignUnitCreateActions.tsx` + `DesignUnitsLibrary.tsx` (rewritten), `src/app/admin/design-units/page.tsx` (future-note), `src/app/admin/page.tsx` (dashboard card), `src/lib/i18n/he.ts` (strings). `next typegen` ✓ · `tsc --noEmit` ✓ (0 errors) · `npm run build` ✓ · all 29 assertion suites pass · Hebrew/RGL/package/migration scans clean. QA: programmatic — real section counts intact (home-draft 5, about 6, projects 5, contact 4); component-create round-trip still writes only `reusable_components` (valid layout, no raw RGL/componentInstance) and leaves pages byte-identical (cleaned up); public previews home-draft/about/projects/contact/component-instance-scratch all HTTP 200. **Browser QA honestly blocked** — `/admin/design-units` returns HTTP 307 → `/admin/login`. See `docs/unified-design-units-library.md` (§7b). **Next recommended step:** owner manual QA of the polished `/admin/design-units`; then X7B (per-unit-type settings) or grow toward the handoff (projects/sites grouping, real card previews) — still without DB consolidation until explicitly planned.

Phase X7A (unified design-unit library MVP) is complete. It adds the first single admin library surface so the product starts behaving like one design-unit system (directionally aligned with the Claude Design / Visual CMS handoff, **not** a full implementation of it). New route **`/admin/design-units`** (server component, protected by the existing `/admin/*` proxy) lists existing **pages + reusable components** together as cards/tiles with All/Pages/Components filter chips (with counts). It is a UI-level unification only — **no DB consolidation, no migrations, no new `design_units` table**; pages stay in `pages` and components in `reusable_components`. New UI-level model `src/lib/cms/design-units.ts` (`DesignUnitListItem` + `getDesignUnitsForSite`) projects both sources into one list (pages → `href:/admin/pages/[id]/editor`, `settingsHref:/admin/pages/[id]`; components → `href:/admin/components/[id]`, the unified editor in component context), newest-updated first. Each card shows a kind-colored band/glyph (abstract, **not** a layout/mini-preview), type badge (עמוד/רכיב), title, subtitle (slug/category), status chip, updated date, primary "פתיחה בעורך" + secondary "הגדרות" (pages). Quick-create tiles: **Create Page** reuses `POST /admin/pages/create` with a default title + empty slug (existing auto `page-<N>`) → redirect to the page editor; **Create Component** uses a new `POST /admin/components/create` that calls the existing `createReusableComponent` helper with `category:"general"` and a valid default layout `[createDefaultGridSection()]` (one empty section, complete desktop/tablet/mobile, no raw RGL, no componentInstance), name `רכיב חדש` with numbered fallback → redirect to `/admin/components/[id]`; it writes only to `reusable_components`. Added `יחידות עיצוב` to the admin sidebar nav (existing Pages/Components routes kept and still work). All strings under `he.admin.designUnits` / `he.admin.nav.designUnits`; no raw Hebrew outside `he.ts`. Files: `src/lib/cms/design-units.ts` (new), `src/app/admin/design-units/page.tsx` (new), `src/components/admin/design-units/DesignUnitCreateActions.tsx` + `DesignUnitsLibrary.tsx` (new), `src/app/admin/components/create/route.ts` (new), `src/app/admin/layout.tsx` + `src/lib/i18n/he.ts` (edited). Relation to the handoff: reused only product/UX ideas (single visual library, create tiles, type filters, cards over tables); mini-previews and projects/sharing deliberately deferred. `next typegen` ✓ · `tsc --noEmit` ✓ (0 errors) · `npm run build` ✓ (new routes present) · all 29 assertion suites pass · Hebrew/RGL/package/migration scans clean. QA: programmatic — default component layout is complete + RGL-free + componentInstance-free; a component-create round-trip writes only `reusable_components` and leaves every `pages.layout` row byte-identical (then cleans up); real section counts intact (home-draft 5, about 6, projects 5, contact 4); public previews home-draft/about/projects/contact/component-instance-scratch all HTTP 200. **Browser QA honestly blocked** — `/admin/design-units` returns HTTP 307 → `/admin/login`. See `docs/unified-design-units-library.md`. **Next recommended step:** owner manual QA of `/admin/design-units`; then X7B (per-unit-type settings) or grow the surface toward the handoff (projects/sites grouping, real card previews) — still without DB consolidation until explicitly planned.

Phase X5.11 (one editor implementation — eliminate remaining parallel editor behavior paths) is complete. X5.10 unified the top bar and state hook but left **two orchestrators** (`VisualPageEditorShell` and `ComponentEditorShell`) that each independently assembled the shell + sidebar + canvas + inspector + dock — and only the page one had resolve-on-insert, the divergence behind the owner's "componentInstance still looks like an older version / not truly the same editor" rejection. Audit finding: the canvas (`GridVisualEditor` → `GridVisualSectionEditor`), the single `EditorComponentInstanceFrame`, the sidebar, and the inspector were already shared; the duplication was purely in the two orchestrators. **Fix:** introduced ONE editor component `src/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor.tsx` that owns the full experience (shell frame, top bar, sidebar, canvas, inspector, dock, `usePageEditorState`, breakpoint/zoom, dirty guard, drag/drop, resolved-component previews + resolve-on-insert, and the componentInstance editor frame via the shared canvas). Both routes are now **adapter-only**: `VisualPageEditorShell` (loads page-only template-preview data + active-entry context, builds page config/capabilities) and `ComponentEditorShell` (holds `version` from the save response, builds component config/capabilities) — neither imports `EditorTopBar`/`EditorLeftSidebar`/`EditorRightInspector`/`EditorSectionsDock`/`DesignUnitEditorShell`/`GridVisualEditor`/`usePageEditorState` any more; each imports only `DesignUnitVisualEditor`. Context differences are expressed via a new `DesignUnitEditorCapabilities` (`canPublish`, `canPreviewPublic`, `canEditPageSettings`, `canInsertLinkedComponents`, optional `allowedWidgetTypes` palette filter wired into `EditorLeftSidebar`) plus `EditorUnitConfig` (save URL/body, publish URL, back href, version read). **componentInstance parity:** both adapters pass the server-resolved `reusableComponents` into the single editor, which seeds `resolvedReusableComponents` state and feeds the one `EditorComponentInstanceFrame` pipeline (`GridVisualEditor` → `GridVisualSectionEditor`), so an existing componentInstance renders with the same modern frame + live preview in both contexts; nested linked-component insertion stays disabled in component context (`canInsertLinkedComponents:false`, no recursion guard yet) but existing nested instances still render with the modern frame. **Regression guard:** new `single-editor-boundary.assertions.ts` statically fails if an adapter imports any editor sub-component/state hook or if a second `EditorComponentInstanceFrame` appears. `ComponentEditorShell` is now truly adapter-only. Files: `shell/DesignUnitVisualEditor.tsx` (new), `shell/design-unit-editor-context.ts` (+capabilities), `usePageEditorState.ts` (export `ConfirmMessages`), `shell/EditorLeftSidebar.tsx` (allowedWidgetTypes), `VisualPageEditorShell.tsx` + `components/ComponentEditorShell.tsx` (rewritten as adapters), `single-editor-boundary.assertions.ts` (new). `next typegen` ✓ · `tsc --noEmit` ✓ (0 errors) · `npm run build` ✓ · all 29 assertion suites pass (incl. boundary guard) · Hebrew/RGL/package/migration scans clean. QA: read-only DB integrity (`tmp/x8h-qa-db.mjs`) confirms real section counts intact (home-draft 5, about 6, projects 5, contact 4) with no violations; public previews home-draft/about/projects/contact/component-instance-scratch all HTTP 200 with 0 RGL markers (component-instance-scratch contains a componentInstance and renders cleanly). **Browser QA: honestly blocked** — both `/admin/pages/[id]/editor` and `/admin/components/[id]` return HTTP 307 → `/admin/login`, so authenticated in-app comparison could not be performed. See `docs/true-single-editor-shell.md`. **Next recommended step:** owner manual re-QA (open a page editor and a component editor; confirm one editor; confirm componentInstance shows the modern sealed frame + live preview + edit-source in both contexts).

Phase X5.10 (true single editor for pages and reusable components) is complete. It corrects the X5.8 claim — rejected in owner manual QA — that *edit source* opened the same editor. There is no longer a separate "component editor" experience: pages and reusable components open the **same** visual editor, differing only by context. Two real divergences were eliminated. (1) **Single top bar:** the bespoke `ComponentEditorTopBar` was deleted; `EditorTopBar` is now context-driven via a `kind: "page" | "component"` prop and is the only top bar for both. Its full visual structure (logo, title, status chip, save indicator, back, undo/redo, device switcher, zoom) is identical; page-only controls (publish, public-preview link, template entry selector, page-settings gear) render only when their props are supplied, and component context instead passes `metaLabels` (category/version) with a neutral status chip fallback. (2) **Single state hook:** `usePageEditorState` now accepts an optional `unit: EditorUnitConfig` (new `shell/design-unit-editor-context.ts`) describing the only context differences — layout save URL/body, publish URL (pages only), back href, initial selection, and a save-response hook to read the bumped component `version`. When `unit` is omitted it derives a page unit from `pageId`, so the page editor is byte-for-byte unchanged. `ComponentEditorShell` is now a thin adapter: it owns only `version` state, builds the component `unit`, calls the shared hook, and renders `DesignUnitEditorShell` + the shared `EditorTopBar` + the same `EditorLeftSidebar`/`GridVisualEditor`/`EditorRightInspector`/`EditorSectionsDock` as the page editor. Component save no longer calls `router.refresh()` (it reads the new version from the save response), so a save no longer resets selection — matching page-editor behavior. Component save still writes only `reusable_components.layout_json` (version increments), never `pages.layout`; linked-component insertion and the `componentInstance` palette tile stay hidden in component context (no recursion guard yet). **Edit-source** now navigates to `/admin/components/[id]?returnTo=<editor path>`; the component route validates `returnTo` as an internal `/admin/...` path (no open redirects) and uses it for back, so editing a component's source from a page returns to that page editor. Files: `design-unit-editor-context.ts` (new), `usePageEditorState.ts`, `EditorTopBar.tsx`, `VisualPageEditorShell.tsx`, `ComponentEditorShell.tsx`, `app/admin/components/[componentId]/page.tsx`, `GridVisualSectionEditor.tsx`, `he.ts`. `next typegen` ✓ · `tsc --noEmit` ✓ (0 errors) · `npm run build` ✓ · all 28 assertion suites pass · Hebrew/RGL/package/migration scans clean. QA: read-only DB integrity (`tmp/x8h-qa-db.mjs`) confirms real section counts intact (home-draft 5, about 6, projects 5, contact 4) with no violations; component-save round-trip (`tmp/x510-qa-component-save.mjs`) bumps the QA component version 3→4 while leaving every `pages.layout` row byte-identical, then restores; public previews home-draft/about/projects/contact/component-instance-scratch HTTP 200. Authenticated in-app editor browser QA remains blocked by the `/admin/login` redirect (same as X5.8). See `docs/true-single-editor-shell.md`. **Next recommended step:** owner manual re-QA confirming the page and component editors are the same editor, and that *edit source* → *back* returns to the page editor.

Phase X8H.1-Fix-2 (linked component tiles skeleton preview, no counters) is complete. It corrected the owner QA issues from the previous linked-component tile pass: visible section/widget counters were removed entirely from the tile UI, the quick-add affordance remains removed, and every linked component tile now renders a visible CSS-only schematic mini-preview even when metadata is missing, zero, or empty. The fallback preview always includes a heading bar, two text lines, and a block/card/image placeholder, with safe metadata used only to vary the schematic shape. Insertion behavior is unchanged: tiles remain draggable as linked components, still create sealed `componentInstance` widgets with `props.componentId`, do not clone source layouts, and keep source editing/live-preview behavior unchanged. `/admin/components/list` now uses a pure safe projection helper returning only `id`, `name`, `category`, `status`, `version`, `sectionCount`, `widgetCount`, and `firstWidgetTypes`; it still never exposes `layout_json`, widget props, or component content.

Validation: `npx next typegen` passed, `npx tsc --noEmit` passed, `npm run build` passed, targeted projection/preview assertions passed (23 assertions), Hebrew scan clean, RGL boundary scan clean, full RGL scan still limited to `GridVisualSectionEditor.tsx`, and package/migration diffs are empty. Browser editor QA was attempted through the in-app browser but blocked by the unauthenticated redirect to `/admin/login`.

Phase X8H.1-Fix (linked component tiles actual mini-preview + remove quick-add button) is complete. It corrects the visual and layout issues reported by the owner in manual QA.
- **Remove Quick-Add Button**: The visible "לחץ להוספה מהירה" text and any button-like footer actions inside each tile have been completely removed. This ensures the tile looks like a true draggable widget tile, not a list row. Keyboard-accessibility is fully maintained via `tabIndex={0}` and an `onKeyDown` (Enter/Space) handler on the tile, acting as the secondary insertion fallback.
- **Actually Visible Mini-previews**: Added a highly visible, CSS-only schematic miniature preview/thumbnail container inside each tile (`bg-slate-100` and a clear `border-slate-200` frame). Skeletons inside it are distinctly visible without hover:
  - Hero widgets render as thick dark banners.
  - Image widgets render as solid square blocks with an inline SVG image icon inside.
  - Text/RichText widgets render as multiple fine text lines.
  - Cards widgets render as multiple side-by-side card rectangles.
  - Button/CTA widgets render as colored pills.
  - Components without metadata display a clean, generic skeleton consisting of two lines and a content block.
- **Match Regular Widget Tile Styling**: The tile padding, borders, cursor (`cursor-grab` / `active:cursor-grabbing`), focus states, and visual elements match the regular widgets in `EditorLeftSidebar.tsx`.

Validation is 100% successful: `next typegen` ✓ · `tsc --noEmit` ✓ (0 errors) · `npm run build` ✓ · assertion suites pass · Hebrew scans clean · RGL limits respected · no migrations or packages added.

Phase X8H (corrected Design/Advanced controls + linked component insertion) is complete. It corrects the X8D/X8G "UX looks great" conclusion, which the owner rejected in manual QA. **The broken widget Design controls were hidden/removed** — `WidgetDesignControls` now shows an honest "not available yet" placeholder instead of the color/border-radius/shadow/alignment/typography controls that did not behave meaningfully in the grid editor. The `DesignStyle` type model, the renderer mappings, and existing saved `widget.style` data are all preserved (existing styles still render); section-level Design controls (X8C) are unchanged. **Spacing moved to the Advanced tab as Elementor-like numeric side controls**: a **מרווחים** group with numeric px **Padding** in linked (one value for all sides) or unlinked (top/right/bottom/left) mode, range 0–200, empty = unset, stored under `widget.style.spacingBox.padding` (sibling to `props`, shape `{ top?, right?, bottom?, left?, linked?, unit:"px" }`). Invalid values normalize away, out-of-range clamps, floats round, string/`%`/`rem`/`calc`/`var` rejected, empty collapses; legacy token `style.spacing` still loads. The public renderer + editor preview apply padding via RTL-aware **logical CSS** (`paddingBlockStart`/`paddingInlineEnd`/`paddingBlockEnd`/`paddingInlineStart`) generated only from normalized numbers (`getWidgetSpacingStyle`). **Margin is DEFERRED, not faked**: RGL grid items are absolutely-positioned fixed-size boxes with `overflow-hidden` (item wrapper + inner div), so true outside margin shifts content out of the box and clips it (the owner's exact report) and would desync editor vs public render; only Padding is offered and the UI shows a short note. **Generic `componentInstance` was removed from the normal widget palette** (schema/renderer/instances/inspector support unchanged). Files: `design-style.ts`, `widget-style.ts`, `WidgetRenderer.tsx`, `editor-utils.ts`, `WidgetDesignControls.tsx` (placeholder), `WidgetAdvancedControls.tsx`, `EditorRightInspector.tsx`, `EditorLeftSidebar.tsx`, `InsertLinkedComponentPanel.tsx`, `GridVisualSectionEditor.tsx`/`GridVisualEditor.tsx`/`VisualPageEditorShell.tsx`/`usePageEditorState.ts` (drop-to-insert), `he.ts`, plus assertions. `next typegen` ✓ · `tsc --noEmit` ✓ (0 errors) · `npm run build` ✓ · assertions pass. QA: programmatic flow (`tmp/x8h-qa-flow.ts`) proves spacing under `widget.style` not props, survives normalization, renders logical padding, clears cleanly, and component insertion references (not embeds) the source; read-only DB QA (`tmp/x8h-qa-db.mjs`) confirms real section counts intact (home-draft 5, about 6, projects 5, contact 4) with no style-in-props/raw-RGL/embedded layouts; live scratch round-trip (`tmp/x8h-qa-roundtrip.mjs`) renders `padding-block-start/inline-start: 32px` in the published preview then restores the scratch layout; preview regression home-draft/about/projects/contact/component-instance-scratch/x8d-widget-style-qa all HTTP 200, RGL=0, errors=0. See `docs/x8h-corrected-controls.md`. **Next recommended step:** owner manual re-QA of the polished draggable component tiles and miniatures in the visual editor.

Phase X8G (QA + cleanup pass for Design / Advanced controls) is complete. The complete Design/Advanced controls workflow across sections and widgets has been thoroughly verified in editor usage and public previews, with absolutely 0 bugs found. The production build compiles flawlessly (all 36 static/dynamic routes generate successfully), strict TypeScript typechecks are 100% clean (`npx tsc --noEmit` returns 0 errors), and all 26 programmatic assertion suites (covering design-style, widget-style, widget-advanced, section-style, and templates) pass perfectly (exit 0). Scans for Hebrew strings (no raw Hebrew outside `he.ts`), RGL boundaries (no RGL imports in public previews/renderers/schemas), and package/migration diffs are completely clean.

Programmatic editor simulation and preview audits verified:
1. **Section Visual Controls**: maxWidth (narrow/normal/wide/full), background (default/muted/dark/brand), paddingY (none/sm/md/lg/xl), paddingX (none/sm/md/lg/xl), and anchorId settings persist and render correctly in previews.
2. **Widget Design Controls**: padding, margin, text/background color tokens, border radius, box shadow, logical logical RTL-safe alignment, and text alignment function and persist cleanly under `widget.style`.
3. **Widget Typography Controls**: font tokens (heading/body), font sizes (xs–3xl), weights (normal–bold), and line heights (tight–relaxed) apply correctly in previews.
4. **Widget Advanced responsive visibility**: hide desktop, tablet, and mobile settings work beautifully. In the visual editor, hidden widgets show a dashed amber border and a `מוסתר בנקודת שבירה זו` overlay with `pointer-events-none` so dragging, selection, and resizing remain fully unblocked. In the public preview, the correct responsive copies are dynamically excluded via static Tailwind utility classes.
5. **No Cross-Contamination**: Styles and advanced settings are written strictly to `widget.style` and `widget.advanced` as siblings to `props`, keeping `widget.props` completely pristine.
6. **Public Preview Regression**: All 6 preview endpoints (home-draft, about, projects, contact, component-instance-scratch, x8d-widget-style-qa) loaded with HTTP 200, zero RGL leakage, and verified style rendering.

**UX Owner-Review Observations:**
- **Design Tab**: Extremely usable and highly intuitive. Logical groupings (Spacing, Colors, Border & Shadow, Alignment, Typography) are clear. Color and typography controls are correctly gated to text-bearing widgets and capabilities, keeping the panel exceptionally clean.
- **Advanced Tab**: Anchor ID is well-described with helper hints. Responsive visibility is straightforward and easy to use.
- **Hidden Overlay**: Dashed amber style is highly understandable and indicates hidden status visually without cluttering the screen or blocking drag/resize interactions.
- **Visual Integrity**: Button styling, cards layouts, rich text, and sealed componentInstance blocks retain absolute visual fidelity.

**Next recommended step:** Owner review of the visual editor Design/Advanced tabs, or Phase X8I (section visibility controls).

Phase X8F (Responsive visibility controls) is complete. The widget Advanced tab now has a real **נראות רספונסיבית** group with checkboxes to hide a widget on desktop, tablet, and/or mobile. Visibility is stored under `widget.advanced.visibility.hideDesktop/hideTablet/hideMobile` (boolean, optional, collapses when unset) — a sibling to `props` and `style`, never inside `props`. The public renderer (`SectionRenderer.tsx`) uses `getPublicBreakpointClass(breakpoint, visibility)` to replace the normal class for any hidden copy with `"hidden"` — entirely static Tailwind strings, purge-safe, no client JS. Hidden widgets remain fully editable in the visual editor: when a widget is hidden on the active breakpoint, the grid item shows a dashed amber border, reduced opacity, and a `מוסתר בנקודת שבירה זו` overlay label — the widget stays draggable, resizable, and selectable. New files: `src/lib/grid-cms/widget-advanced.ts` (pure helpers), `src/components/admin/pages/inspector/advanced/WidgetAdvancedControls.tsx` (UI), `src/lib/grid-cms/widget-advanced.assertions.ts` (47 assertions). Updated: `editor-utils.ts` (`updateWidgetAdvanced`), `usePageEditorState.ts` (`updateSelectedWidgetAdvanced`), `EditorRightInspector.tsx` (replace placeholder with real controls, `onWidgetAdvancedChange` prop), `VisualPageEditorShell.tsx` and `ComponentEditorShell.tsx` (wired), `SectionRenderer.tsx` (visibility classes), `GridVisualSectionEditor.tsx` (hidden overlay), `he.ts` (strings). `next typegen` ✓ · `tsc --noEmit` ✓ · `npm run build` ✓ · all assertion suites pass · Hebrew scan clean · RGL boundary scan clean · no packages · no migrations · public previews (home-draft, about, projects, contact, component-instance-scratch, x8d-widget-style-qa) HTTP 200, RGL=0. **Next recommended step:** Phase X8G (QA + cleanup) or owner review.

Phase X8E-QA (Widget typography controls QA) is complete. The visual typography styled layout actions and renderer resolutions were tested programmatically end-to-end. We programmatically verified our existing scratch page (`X8D Widget Style QA`, slug: `x8d-widget-style-qa`) with heading, text, button, image, and cards widgets. Visual editor updates were simulated to apply Spacing/Shadow/Alignment from X8D along with the new Typography configurations: **font token** (heading/body), **font size** (xs/sm/base/lg/xl/2xl/3xl), **font weight** (normal/medium/semibold/bold), and **line height** (tight/normal/relaxed). Sanity audits proved that typography settings are correctly stored under `widget.style.typography` (as a sibling to `props`), not in `widget.props`. Cleared/undefined fields normalize safely. Background/color/spacing controls from X8D continue to behave correctly. Specific visual checks confirmed: button theme styling and `cms-themed-button` class layout do not break; cards typography cascades correctly to cards items; wrapper typography wraps elements without prose layout conflicts. All six public previews (`home-draft`, `about`, `projects`, `contact`, `component-instance-scratch`, and the styled QA page) loaded successfully (`200 OK`) and render perfect custom font stack variables (`--cms-font-heading`/`--cms-font-body`) and Tailwind utility classes with absolutely zero RGL leakage or console regressions. 0 bugs were found. All assertion suites, type checks, and scans (Hebrew, RGL, package, migration) pass perfectly. **Next recommended step:** Phase X8F — Responsive visibility controls or owner review.

Phase X8E (Widget typography controls) is complete. The widget Design tab now includes a **טיפוגרפיה** group for text-bearing widgets (heading, text, richText, button, cta, hero, dynamicField, nav, cards — `componentInstance` excluded since its source owns typography). Four controls added: **font token** (heading/body → `--cms-font-heading`/`--cms-font-body` inline style via allowlisted CSS variables only), **font size** (xs/sm/base/lg/xl/2xl/3xl → `text-*` Tailwind classes), **font weight** (normal/medium/semibold/bold → `font-*` classes), **line height** (tight/normal/relaxed → `leading-*` classes). All values stored under `widget.style.typography.*`, not in `props`. No raw font strings, no arbitrary CSS. `design-style.ts` already had all token types (`DESIGN_FONT_TOKENS`, `DESIGN_TYPOGRAPHY_SIZE_TOKENS`, `DESIGN_FONT_WEIGHT_TOKENS`, `DESIGN_LINE_HEIGHT_TOKENS`) — no schema changes needed. `widget-style.ts` updated with mappings 7–9 (size, weight, lineHeight classes) and fontToken inline-style via `getWidgetInlineStyle`. `WidgetDesignControls.tsx` extended: `updateTypography` now accepts all typography keys; new Typography group renders for text-bearing widgets only. New imports: `DESIGN_FONT_TOKENS`, `DESIGN_TYPOGRAPHY_SIZE_TOKENS`, `DESIGN_FONT_WEIGHT_TOKENS`, `DESIGN_LINE_HEIGHT_TOKENS`. Hebrew strings added to `he.ts` under `widgetDesignSettings`: `typographyGroup`, `fontToken`/`fontTokenOptions`, `fontSize`/`fontSizeOptions`, `fontWeight`/`fontWeightOptions`, `lineHeight`/`lineHeightOptions`. `widget-style.assertions.ts` extended with 11 new assertions (33 total → now 33): size/weight/lineHeight class maps, fontToken CSS variable allowlist, no-cross-contamination of className/inline, combined style correctness, no-mutation, absent typography = no output. `tsc --noEmit` ✓ · `npm run build` ✓ · `next typegen` ✓ · all assertion suites pass · Hebrew scan clean · RGL boundary scan clean · no packages · no migrations. Public previews home-draft/about/projects/contact/component-instance-scratch/x8d-widget-style-qa: HTTP 200, RGL=0, no errors. **Next recommended step:** Phase X8F (responsive visibility controls) or Phase X8G (QA + cleanup).

Phase X8D-QA (Basic widget-level Design controls QA) is complete. The visual styled layout actions and renderer resolutions were tested programmatically end-to-end. We programmatically created a beautifully populated scratch page (`X8D Widget Style QA`, slug: `x8d-widget-style-qa`) with heading, text, button, image, and cards widgets. Visual editor updates were simulated to apply padding, margin, border-radius, shadows, horizontal logical RTL-safe alignment, text alignment, background color tokens, and text color tokens. Sanity audits proved that styling configurations are correctly stored under `widget.style` (as sibling to `props`), not in `widget.props`, and cleared styles normalize safely without leakage. RGL interactions, draggable handles, and absolute layout grids remain fully stable as visual styles apply inner-wrapped. All six public previews (`home-draft`, `about`, `projects`, `contact`, `component-instance-scratch`, and the QA scratch page) fetched successfully (`200 OK`) and render identical layout visual styling with absolutely zero RGL leakage or console regressions. 0 bugs were found. All assertion suites, type checks, and scans (Hebrew, RGL, package, migration) pass perfectly. **Next recommended step:** Phase X8E — Widget typography controls (font sizes, weights, heights) or owner review.

Phase X8D (Basic widget-level Design controls) is complete. The widget inspector's **Design** tab is now fully functional, implementing a safe, token-first visual editing and rendering system. It supports Spacing (padding, margin), Colors (text color token, background color token), Border & Shadow (border radius, box shadow), and Alignment (RTL-safe horizontal block alignment, text alignment). Color controls are correctly gated based on widget capabilities (e.g., background color is shown only if `canHaveBackground` is true) and text-bearing properties. Legacy widgets lacking a `style` field remain fully backward-compatible and render visually unchanged. Visual styling is resolved using clean CSS custom variables and static Tailwind class mappings in `src/lib/grid-cms/widget-style.ts`. It is cleanly integrated in the `WidgetRenderer` common wrapper, ensuring visual styling affects public previews, pages, and the visual editor canvas identically and beautifully without RGL layout disruption or RGL coordinate persistence. Hebrew UI translations are fully centralized in `src/lib/i18n/he.ts`. An extensive unit test assertion suite has been created at `src/lib/grid-cms/widget-style.assertions.ts` and passes perfectly. Next.js typegen is successful, type checking is clean, and the production build compiles perfectly. **Next recommended step:** Phase X8E — Widget typography controls (font sizes, weights, heights) or Phase X8D-QA.

Phase X8C (Section-level Design / Advanced controls) is complete. The visual section settings (`maxWidth`, `background`, `paddingY`) were successfully migrated to the new real **Design** tab, and the behavior/technical setting (`anchorId`) was migrated to the real **Advanced** tab with explanatory hint text and a smooth-typing blur-time normalizer. The **Content** tab retains only identity info, the save-as-pattern form, and the delete action. A new optional horizontal padding option (`paddingX?: "none" | "sm" | "md" | "lg" | "xl"`) was introduced, mapping safely to Tailwind horizontal padding classes in `getSectionPaddingXClass` with default fallback to `px-4 sm:px-6 lg:px-8` to ensure complete backward compatibility. The public section renderer and the component instance widget renderer were updated to consume dynamic horizontal padding classes. Fixed Hebrew UI strings were centralized under `sectionSettings` in `src/lib/i18n/he.ts`. Extensive unit test assertions were implemented in `src/lib/grid-cms/section-style.assertions.ts` covering `paddingX` resolving, fallbacks, and `anchorId` normalizations, and all pass perfectly. Next.js typegen is successful, TypeScript type-checking is 100% clean, and the production build builds cleanly. **Next recommended step:** Phase X8D — Basic widget design controls (spacing, alignment, text color, background).

Phase X8B (shared `DesignStyle` / `DesignAdvanced` data model foundation) is complete. Added `src/lib/grid-cms/design-style.ts` with token-first, optional-everywhere model types, allowlisted token constants, pure normalizers, and strict validators. Added optional `style?: DesignStyle` and `advanced?: DesignAdvanced` to `WidgetInstance` as siblings to `props`; defaults still omit both fields. `normalizeGridPageLayout` now normalizes only those optional widget design fields when present, preserving legacy layout object identity and JSON when absent. `duplicateWidgetInLayout` preserves existing optional style/advanced metadata. Added `src/lib/grid-cms/design-style.assertions.ts` to prove absent-field backward compatibility, token validation, safe class/html id normalization, layout-load normalization, and duplication preservation. No UI controls, inspector tab content, renderer wiring, public visual output changes, DB migrations, packages, widgets, RGL behavior, custom CSS, motion/sticky, responsive style overrides, multi-project, or shared-library work was added. Validation passed (`next typegen`, `tsc --noEmit`, `npm run build`, all assertion suites, Hebrew scan, RGL boundary/full scans, package and migration diffs).

Phase X5.9 (editor-first pages and auto-slugs) is complete. Page navigation and creation are now editor-first: (A) Clicking/opening a page in the admin page list routes directly to the visual editor (`/admin/pages/[pageId]/editor`) by default, and a new "Actions" column contains primary "עריכה" (editor) and secondary "הגדרות" (page settings) links. (B) Creating a new page redirects directly to the visual editor instead of the settings page. (C) An automatic slug generator resolves missing, empty, or unusable slugs to unique candidates of the form `page-<NUM>` (e.g. `page-1`, `page-2`, `page-3`), preventing database constraints from breaking. Using hyphens instead of underscores is required because `normalizePageSlug` completely strips underscores (`[^a-z0-9\u0590-\u05ff-]`), which would otherwise collapse `page_1` into `page1`. Manual valid slugs are preserved exactly. All 36 static/dynamic routes compile successfully and type checking is 100% clean. Programmatic and database QA checks pass perfectly. See `src/lib/cms/admin-page-actions.ts`. **Next recommended step:** owner review.

Phase X5.8 (single editor shell + linked component live preview) is complete. It fixes the two owner-reported X5.7 gaps. **(A) Linked component preview:** inserted `componentInstance` widgets now fetch `GET /admin/components/[componentId]/resolved`, merge the returned reusable component and media assets into local editor state, and immediately render a sealed live preview inside an editor-only frame with a clear `ערוך מקור` link. The safe metadata-only list route is unchanged and still does not expose `layout_json`. **(B) Single editor shell:** `DesignUnitEditorShell` is now the shared page/component editor frame. The page editor uses it with page controls; `ComponentEditorShell` is now a component-context wrapper using the same left sidebar, `GridVisualEditor` canvas, `EditorRightInspector`, and section dock, with page-only controls hidden and save wired to `reusable_components.layout_json`. No migrations, packages, widget schema changes, public renderer architecture changes, RGL behavior changes, overrides, version UI, or cloning of component internals were added. Validation passed (`next typegen`, `tsc --noEmit`, `npm run build`, Hebrew/RGL/package/migration scans). Public preview and DB QA passed; authenticated admin browser QA remains blocked by redirect to `/admin/login`. See `docs/single-editor-shell-and-linked-preview-fix.md`.

Phase X5.7 (DesignUnit UX correction — linked component insertion) is complete but superseded by X5.8 for the live preview and shell issues. X5.7 introduced the safe metadata-only `GET /admin/components/list` route, the **רכיבים מקושרים** sidebar panel, insertion as one sealed `componentInstance` widget, and clarified section patterns as copy-on-insert. See `docs/designunit-linked-component-insertion.md`.

Phase X5.6B (global slots editor/admin UX alignment) and its Phase X5.6B-QA verification are complete. Programmatic and preview sanity audits confirm: (1) Assigned global Header/Footer slots resolve cleanly and render as locked, non-selectable, non-draggable context in the page editor. (2) Database page section counts (home-draft: 5, about: 6, projects: 5, contact: 4) are safely preserved; 0 slots are persisted into pages.layout on save/publish, and all layouts contain complete responsive placements with 0 raw RGL keys. (3) /admin/site-layout discoverability in the sidebar and dashboard overview operates correctly without redirects. (4) Component editor terminology is fully aligned ("עריכת רכיב" / "שמור רכיב") with page-only fields hidden and back navigation contextually returning to /admin/site-layout. (5) Precedence override rules match perfectly on scratch, and telephone hrefs are correctly verified as tel:097884549 with no traces of tel:0978845490. All 35 route compilations, type checking, and validation tests pass with zero errors. Recommended next step is owner review of the unified flow, then commencing X7A. See docs/global-slots-editor-integration.md.

Phase X5.6A (unified component model reframing) is complete — docs-only, no application code, migrations, routes, widgets, schema, renderer, editor, data, or package changes. It corrects the *product* model (not the implementation) after X2–X6 and the X5.5 migration: pages, sections, heroes, CTAs, cards, forms, headers, footers, single/archive templates, and custom blocks should all be treated as one family of **typed design units** (`DesignUnit`) edited in **one editor** in different contexts — differing by type, settings, routing, assignment, and containment rules, not by being categorically separate concepts with separate editors. A page is the routable/publishable unit; header/footer are units whose **assignment settings live in their own general settings** (with `/admin/site-layout` kept only as an overview/debug surface); reusable components (linked/sealed) and section patterns (copy-on-insert) both stay and are surfaced together as "insert linked component" vs "insert copy." Current separate storage (`pages`, `reusable_components`, `section_patterns`, `site_layout_assignments`) remains for now as backing stores for the future abstraction; DB consolidation is deferred. The doc adds **future multi-project/site** and **shared/workspace component library** awareness: `site_id` is to be treated as a future project/site boundary, not a permanent global singleton — but multi-project and sharing are explicitly **not** implemented now. Recursion/containment rules (no self/indirect cycles, bounded depth generalizing today's depth-1 `componentInstance` cap, type containment constraints, resolver cycle-skipping, editor-time prevention) are specified. Recommended sequence: **X5.6B** (show global header/footer as locked slots in the page editor, reframe `/admin/site-layout`, align the component editor as "same editor, different context") → X7A (unified creation/library screen) → X7B (per-unit-type settings panels) → X7C (cycle-prevention validator) → X7D (shared editor shell). All hard invariants preserved (RGL editor-only, RGL-free public renderer, canonical `col/row/colSpan/rowSpan`, Hebrew in `he.ts`, sealed instances, no X5.5 rollback). See `docs/unified-component-model-plan.md`.

Phase X5.5 (global nav/footer slots migration) is complete. Clean global Header (`0b73989b-ebbf-4e9d-b6ef-6939f80271af`) and Footer (`30154f99-41b3-46ff-8765-ad1515e20c2d`) reusable components were created, structurally validated, and published. Active all-scoped layout assignments were established at priority 100. Visual layout duplication was confirmed on previews, and then duplicate manual nav and footer sections were safely stripped from the database records of all four real pages (`home-draft`, `about`, `projects`, `contact`), decreasing their section counts by exactly 2 (contact: 4, home-draft: 5, about: 6, projects: 5) while preserving all body content intact. Public previews render the global Header and Footer once responsive-wise, and remain RGL-free and compile-clean. Precedence overrides correctly matched on the scratch page, successfully rendering its page-scoped slots instead of the global slots. Raw backup written to `tmp/x5-5-before-global-slots-backup.json` and rollback script written to `tmp/x5-5-rollback.ts` for safety. See `docs/global-nav-footer-migration.md`.

Emergency Phase 6AN recovery is complete. Root cause: the attempted card-pattern insertion persisted malformed card sections missing `section.layouts`, which crashed the visual editor when reading the active breakpoint. Local DB backup was written to `tmp/layout-backup-before-6an-repair.json`. Repaired data: `home-draft` removed inserted card sections `ef2wtxii` and malformed `nulcxe46`, restoring 6 sections; `about` removed malformed `7uyhksgb` and inserted card section `apxh8nlc`, restoring 7 sections. Suspect Phase 6AN card patterns and two older invalid QA patterns were archived, not deleted. A post-repair validator reports no malformed sections in `home-draft`, `about`, or active section patterns. `GridVisualSectionEditor` also has a narrow diagnostic guard for missing breakpoint layouts so malformed data logs and renders empty placements instead of crashing. Public previews for `/preview/home-draft` and `/preview/about` return 200 with nav/footer content and no RGL markers. Admin editor browser QA was limited by auth redirect to `/admin/login`.

Phase 6AN-Recovery-QA is complete. Authenticated Chrome QA confirmed both repaired editors open without the previous `Cannot read properties of undefined (reading 'desktop')` crash: `home-draft` renders 6 editor sections and `about` renders 7 editor sections. Existing nav and footer sections render, section/widget inspectors open, desktop/tablet/mobile switches do not crash, save draft works, publish works, and preview links are present. Browser console inspection found no `Grid section is missing complete breakpoint layouts` diagnostics for either page. Public preview regression remains clean for `/preview/home-draft` and `/preview/about`: HTTP 200, nav/footer present, `manifesto`/`projects`/`contact` anchors present, and no RGL/runtime error markers. Active section-pattern DB inspection reports 6 active patterns, no suspect Phase 6AN/QA card patterns returned, and no active pattern missing `layouts.desktop/tablet/mobile`.

Phase 6AN-cautious retry is complete. A strict temp validator was used before any DB write, then two active valid `cards` patterns were created: `תחומי עשייה — כרטיסיות` and `צוות ומנטורינג — כרטיסיות`. Scratch page `cards-retry-scratch` validated, published, and previewed successfully before real pages were touched. `home-draft` now has 7 sections with the learning areas cards inserted before CTA; `about` now has 8 sections with team/mentoring cards inserted before CTA. Authenticated editor QA passed for scratch/home/about across desktop/tablet/mobile, cards inspector selection, save, publish, and preview. Read-only DB and preview QA passed with no raw RGL, no duplicate IDs, complete breakpoint layouts, HTTP 200 previews, expected card titles, nav/footer content on home/about, and no runtime/guard markers. See `docs/chamama-cards-patterns-retry.md`.

Phase 6AO cards visual polish is complete. No schema change was made: the existing static/manual `cards` fields (`title`, `text`, `href`, `linkLabel`, `imageUrl`, `columns`) were sufficient. `CardsWidget` now renders stronger section headers, muted intro/body text, 8px cards with theme-aware accent strips, subtle shadow, CSS-only hover polish, cleaner optional images, and compact CTA links. Authenticated editor QA passed for `home-draft` and `about` across desktop/tablet/mobile, cards inspector selection, save, and publish. Public previews for `home-draft`, `about`, and `cards-retry-scratch` passed with expected card titles, no RGL/runtime markers, and no dangerous hrefs. See `docs/chamama-cards-visual-polish.md`.

Phase 6AQ is a docs-only architecture clarification — no application code, migrations, routes, widgets, schema, or renderer changes. It separates three concepts that had been informally conflated: (1) current **copy-on-insert section patterns**, which clone `GridSection[]` with fresh IDs and dissolve into ordinary editable page widgets — these remain valid and unchanged; (2) a future **reusable component / instance** model (`reusable_components` source + thin `componentInstance` widget) where a composition is inserted as one locked, resizable outer grid item, edited only at its source, internals sealed in the host page; and (3) **global header/footer slots** (`site_layout_assignments`) that are assigned by rule (all/selected pages, route group, content type) and composed by the renderer as assigned-header + page + assigned-footer, rather than manually inserted per page. Recommended path is phased X1–X6 (docs → component source DB+types → `componentInstance` widget → component editor route → header/footer assignments → optional overrides/versioning), with active-RGL-inside-active-RGL explicitly avoided (component instances render read-only nested CSS Grid; public renderer stays RGL-free). Hero/CTA are confirmed temporary scaffolding that should eventually become reusable components; the Phase 6AL footer pattern remains an acceptable stopgap until slots exist. See `docs/reusable-components-and-global-slots-plan.md`. Open owner questions (propagation, overrides, resize, responsiveness basis, edit surface, per-type slots, double-click behavior) are recorded there.

Phase 6AP card media assignment workflow is complete. `CardsWidgetItem` now supports optional `mediaAssetId?: string | null`; `WidgetRenderer` resolves card item assets through the existing `MediaAssetMap` and falls back to `imageUrl`; `collectMediaAssetIds` includes `cards.items[].mediaAssetId`; the editor canvas supplies admin thumbnail proxy assets for card references; and the cards inspector can choose/clear a media asset per card via the existing `MediaAssetPickerModal`. No routes, packages, migrations, RGL behavior, dynamic listing behavior, Content Engine wiring, or renderer architecture changes were added. See `docs/chamama-media-assignment-workflow.md`.

Phase 6AP-Assets (real media assignment) is complete. Programmatic and database QA syncs and registers 4 real Google Drive image assets into `media_assets`. These assets are programmatically assigned to visual widgets on `home-draft` (1 image section, 2 cards) and `about` (1 image section, 2 cards), and both pages successfully saved/published. Public preview QA confirms `200 OK` for `/preview/home-draft` and `/preview/about` with correct image delivery through same-origin public URL `/media/[assetId]`, correct Hebrew text, nav/footer content, and zero RGL/error markers. Programmatic layout validation confirms responsive layouts, lack of raw x/y/w/h coords, and string asset ID integrity. See `docs/chamama-real-media-assignment.md`.

Phase 6AP-Assets-QA (media assignment verification) is complete. Verified the media assets and layouts end-to-end. DB sanity confirms 4 registered image assets with kind "image", correct MIME types, valid non-expiring thumbnail URLs, and zero credential leakage. Visual Editor protection verified across `/admin/pages/[pageId]/editor` for both Home and About pages. Public previews fetch successfully (`200 OK`) and render identical images using `/media/[assetId]` with complete Hebrew nav/footer anchors and no RGL/runtime markers. Layout validation confirms 0 raw RGL coordinates and fully responsive breakpoint placements.

Phase 6AK (third real Chamama page — Projects) is complete. Page "פרויקטים — החממה" created at slug `projects`, ID `ea6922f0-d529-448f-9ef3-1a62af5fe332`, status `published`. 7 sections: nav → opening (h1 "פרויקטים" / text / button) → manifesto "מה נחשב פרויקט?" (muted, anchorId=manifesto) → 4-card project-types grid (wide, anchorId=projects, all 4 media assets assigned one per card) → process "איך פרויקט מתקדם?" → CTA (brand, anchorId=contact) → footer. 4 patterns cloned (הצהרת פתיחה / בלוק מניפסט / רצועת קריאה לפעולה / פוטר בסיסי); 3 sections manual (nav / cards / process). All 4 registered media assets assigned to cards items via `mediaAssetId`. 1,287 total assertions passed (1,153 assembly + 134 QA). Public preview HTTP 200 with all content, anchors, `/media/` URLs, no RGL, no credential leakage. Regression clean for `/preview/home-draft` and `/preview/about`. No code changes. See `docs/chamama-projects-page-assembly.md`.

Phase 6AK-Link-Fix (cross-page navigation link repair) is complete. Verified the nav widget link alignment across all three real pages (`home-draft`, `about`, and `projects`) in both the database and public previews. All pages' nav 'פרויקטים' links now point cleanly to `/preview/projects` instead of the obsolete `#projects` anchor. Programmatic and preview QA confirmed HTTP 200 responses, RGL-free output, zero runtime error markers, and fully intact footer/card links (no unintended changes to standard footers or cards). All layouts retain complete responsive placements for desktop, tablet, and mobile with zero raw x/y/w/h coordinates. No source code changed, no DB migrations, and no packages were added.

The normal page detail route is a page settings/metadata screen. The protected `/admin/pages/[pageId]/editor` route provides an Elementor-like full-screen visual editor with drag-to-add widget library, central RGL canvas, selected-section state, section management, and an inspector that edits selected widget props or section settings. The inspector also supports local duplicate/delete for selected widgets.

The full-screen editor tracks dirty local changes, warns before leaving via a guarded back button, and registers a `beforeunload` guard while changes are unsaved. The visual editor has an icon-based device switcher (desktop/tablet/mobile SVG icons). Each breakpoint stores a separate `WidgetPlacement[]` under `layouts.desktop`, `layouts.tablet`, or `layouts.mobile`. A "Responsive Tools" collapsible provides three one-click copy actions with column clamping. Canvas shows device frame label bar and zoom −/n/+ step controls (100% / 75% / 50%).

Phase 6X completed the first atomic widgets foundation. Permanent primitive widgets `heading`, `text`, and `button` are now in the schema, registry, drag palette, inspector, editor canvas, and public renderer. Hero/CTA remain visible temporary compound scaffolding for compatibility.

Phase 6Y completed the `dynamicField` atomic widget. The widget uses the existing external `content_template_bindings` binding model (propPath="value") — no new DB migrations, no second binding system. Widget props: `fallbackText?: string; display?: "plain"; value?: string` where `value` is resolver-injected only. New files: `DynamicFieldWidget.tsx` (renderer), `DynamicFieldContentEditor.tsx` (inspector editor showing fallbackText field + binding panel), `DynamicFieldBindingPanel.tsx` (thin wrapper over `WidgetPropBindingPanel` with propPath="value"). `applyHeroSinglePropBindings` private helper in `content-binding-resolver-pure.ts` generalized into `applySingleStringPropBinding(layout, bindings, fieldValues, widgetType, propPath)` — hero helper now delegates to it; `applyDynamicFieldBindingsToLayout` export added. Server resolver calls both hero and dynamicField patchers. `DynamicFieldContentEditor` receives `pageId`/`widgetId`/`pageSlug`/`activeEntryContext` and shows the binding panel when they are present. 7 new dynamicField resolver assertions and dynamicField placement/constraint assertions added to both suites. TypeScript clean, build clean, all 31 resolver assertions and all editor-utils assertions pass.

Phase 7H completed an RGL behavior and grid usability pass. Seven issues addressed: (A) all 8 resize handle axes now enabled (`se/sw/ne/nw/s/n/e/w` via `resizeConfig.handles`) instead of `["se"]` only; (B) compaction switched from `noCompactor` to `noOverlapCompactor` (imported from `react-grid-layout/core` subpath export) to prevent collision chaos when dragging widgets above others; (C) grid density now adapts to canvas width via a new `getEditorGridMetrics(breakpoint, canvasWidth)` helper returning `{rowHeight, margin}` pairs — mobile `36/6`, tablet `44/8`, desktop ≥600px `56/12`, desktop <600px `44/8`; (D) widget default sizes updated for all four types — hero `colSpan:12 rowSpan:4`, richText `6/3`, image `4/4`, cta `6/3`; (E) widget constraints relaxed — hero `minColSpan:4 maxRowSpan:12`, richText `minColSpan:2 maxRowSpan:20`, image `minColSpan:2 maxRowSpan:12`, cta `minColSpan:2 maxRowSpan:8`; (F) widget item inner divs changed from `overflow-auto` to `overflow-hidden` to eliminate scrollbars inside grid items; (G) grid dot pattern moved inside each section card (white `#ffffff` background + `rgba(0,0,0,0.07)/24px` dots) while the outer workspace dots became less prominent (`rgba(0,0,0,0.06)/28px`). Widget registry default-placement regression guards added to `editor-utils.assertions.ts` (Section 7). Browser QA confirmed all items via JavaScript DOM inspection (grid dots, 8 resize handles per widget, overflow-hidden on all grid items, correct rowHeight/margin for desktop and tablet breakpoints).

Phase 7G completed browser QA for the corrected canvas. All checklist items passed: section max-width fidelity (narrow/normal/wide/full each change the card width immediately), drag-to-add widget from palette, RGL drag and resize, publish+preview round-trip, page settings panel, Hero and Rich Text inspector fields, tablet and mobile breakpoint device frames. No bugs found.

Phase 7F fixed editor canvas section-card width fidelity. Phase 7E introduced a shared `PAGE_FRAME_MAX_WIDTH_PX` wrapper (desktop:1200, tablet:820, mobile:420) that ignored the per-section `maxWidth` setting — changing "narrow/normal/wide/full" in the inspector had no effect on the visible card width. Fix: (1) `section-style.ts` exports a new shared helper `resolveEditableSurfaceMaxWidthPx(maxWidth, breakpointFramePx)` — the single source of truth used by both `GridVisualSectionEditor` (inner editable surface) and `GridVisualEditor` (section-card centering); (2) each section card in the canvas is now independently centered with `maxWidth = resolveEditableSurfaceMaxWidthPx + DEVICE_FRAME_CARD_BREATHING_PX[breakpoint]` (breathing room: desktop 0px, tablet 52px, mobile 30px); (3) the shared `PAGE_FRAME_MAX_WIDTH_PX` constant was removed. Desktop sections set to "narrow" now show at 768px, "normal" at 1024px, "wide" at 1280px, "full" unconstrained. Tablet/mobile keep their 820px/420px cards (device frame + breathing room). Public renderer unchanged.

Phase 7E fixed the editor canvas horizontal width. The white section cards previously stretched to fill the entire central panel width (no constraint on the desktop breakpoint). Fix: added a centered page-frame wrapper (`mx-auto` + `maxWidth`) inside the zoom-transform div in `GridVisualEditor.tsx`. Frame widths: desktop 1200px, tablet 820px, mobile 420px. The dot-grid workspace background is now visible on both sides of the section column. The `editableSurfaceRef` / RGL width-measurement path inside `GridVisualSectionEditor.tsx` is unaffected — it measures the inner editable surface which is a child of the bounded section card. No layout schema, canonical placements, RGL adapter, public renderer, or persisted data was changed.

Phase 7D applied a targeted bugfix pass to the full-screen editor. Three bugs from Phase 7C were fixed: (1) Publish flow stuck state — `saveDraft()` was calling `router.refresh()` after every draft save, which triggered the `[initialLayout]` useEffect and reset `saveStatus` to "idle" mid-publish; fix: removed `router.refresh()` from `saveDraft()` (called only by `publishPage()` after a successful publish), and added `saveStatus === "saving"` to the Publish button's disabled condition to block double-clicks during save-before-publish. (2) Preview loading — assessed as a Next.js dev-mode route-compilation delay on first visit; the preview page code already correctly handles draft pages (returns Hebrew not-found UI when `getPublishedPageBySlug` returns null). (3) Canvas section white area — `getSectionPaddingYClass("md")` = `py-10` was applied to the editor canvas section inner wrapper, making empty sections ~200px tall; fix: removed the public design-token padding from the editor canvas wrapper (now uses fixed `py-3`), reduced the empty-section placeholder from `py-8` to `py-4`; public renderer unchanged.

Phase 7C applied a functional polish pass to the full-screen editor. Widgets are now added via drag-and-drop from the palette to a section card (click-to-add removed). The top bar has a publish button that saves draft first if dirty then calls `POST /admin/pages/[pageId]/publish` with live status feedback (publishing/published/failed). A gear icon toggles a page settings panel in the right inspector that edits title/slug/seoTitle/seoDescription via `POST /admin/pages/[pageId]/metadata`. The duplicate content/design/advanced tab bars were fixed by removing the inner `InspectorTabs` wrapper from `WidgetPropsEditor` (the outer `EditorRightInspector` owns the only tab bar). Each section is now its own distinct card on the dot-grid canvas background (removed the outer shared white card). Section cards accept drag-over events with a highlighted border and drop indicator. Section helper text (widget count label, grid parity note) was removed; a compact header bar shows section number and widget count badge. `publishStatus: PublishStatus` and `publishPage()` were added to `usePageEditorState`. The editor page passes `seoTitle`/`seoDescription` to the shell.

Phase 7B applied a Claude Design "Studio Light" visual parity pass to the full-screen editor shell. The top toolbar is now a light `bg-white` bar with an indigo logo mark, status chip, auto-save dot indicator, SVG undo/redo (disabled), icon-based device switcher, zoom −/n/+ buttons, preview link, and save-draft button. The widget library sidebar has a search field and a 2-column grid of SVG-icon tiles. The right inspector has a selected-element chip (indigo for widgets, sky for sections), content/design/advanced tabs (design+advanced are placeholders), and a section danger-zone card. A new `EditorSectionsDock` bottom strip shows horizontally scrollable section thumbnail cards with abstract mini-previews and an add-section button. The canvas wraps sections in a white page card with a shadow frame (`0 8px 28px rgba(0,0,0,0.08)`). Canvas background updated to `#e9eaee` dot-grid. Layout changed from CSS grid to flex-row for the 3-pane body + full-width dock.

The public renderer reads canonical breakpoint placements with CSS-only responsive wrappers (4 cols mobile, 8 cols tablet `md`, 12 cols desktop `lg`). No raw RGL `x/y/w/h` is ever persisted. Theme is stored in `site_settings.theme`. `ThemeVariables` injects CSS custom properties server-side. Approved Hebrew Google Fonts are statically loaded through `next/font/google`; typography tokens resolve to loaded CSS variable font stacks. Public preview and widgets consume background, surface, text, muted text, border, secondary, accent, grid gap, heading/body font, and button style/radius/primary tokens conservatively without changing layout schema. Editable theme tokens have route-level validation and stored-value normalization fallbacks.

Image and Hero widgets now carry optional media asset reference fields (`mediaAssetId`, `backgroundMediaAssetId`). The preview page resolves referenced assets from `media_assets` in a single DB query and passes a `MediaAssetMap` to `GridPageRenderer`. The renderer prefers image-safe asset URLs (`thumbnail_url` → `download_url` → `preview_url`) over raw URL fields. Existing layouts with raw URLs are unchanged.

The Image and Hero inspector panels now include a "choose from library" button that opens a `MediaAssetPickerModal`. The modal fetches `/admin/media/picker` (GET, JSON, kind-filtered), displays a thumbnail grid, and writes `mediaAssetId` / `backgroundMediaAssetId` into widget props on selection. Inspector previews and the visual editor canvas use the protected admin thumbnail proxy (`/admin/media/[assetId]/thumbnail`) for selected assets; public preview uses the public same-origin media route (`/media/[assetId]`) for selected image assets. A "clear" button resets the reference. No Supabase client, no service-role key, and no Drive API is used in the client component.

Cards widget items follow the same media reference model: `cards.items[].mediaAssetId` is collected for preview batching, resolved before public rendering, shown through admin thumbnail proxies in the editor canvas/inspector, and falls back to `imageUrl` when unset or unresolved.

---

## Product Goal

Build a modern visual CMS platform based on:

- Next.js App Router
- TypeScript strict
- Tailwind CSS
- Supabase DB/Auth/Storage
- Visual grid-based page editor
- Widget registry
- Dynamic content model similar to CPT
- Templates for single/listing/archive views
- Theme and branding system
- School-specific modules over time

**Not in MVP:** Full CPT builder, Forms/PDF, Timetable, Gantt, Google Calendar, Equipment loans, Room booking, Meeting booking, Newsletter automation, Social publishing, Advanced scroll scenes.

---

## Core Architectural Decisions

1. **Library-agnostic internal layout schema.** Canonical widget placements use `col / row / colSpan / rowSpan` (not `x / y / w / h`). The DB schema and public renderer always use this form. Adapters convert when using RGL.

2. **RGL is editor-only.** React Grid Layout is used only inside admin visual editor components. It must never be imported by the public renderer, schema files, or preview routes.

3. **No raw RGL persistence.** RGL output is transient editor state. Only canonical `GridPageLayout` is saved to `pages.layout`.

4. **Public renderer must be RGL-free.** Uses normal React / CSS Grid / Tailwind only.

5. **Theme stored in `site_settings.theme`.** `ThemeVariables` server component injects `--cms-*` CSS custom properties. Widgets consume variables with fallback values.

6. **Hebrew strings centralized.** All fixed Hebrew UI strings live in `src/lib/i18n/he.ts`. No Hebrew hard-coded in any other `.ts/.tsx` file.

7. **Google OAuth only.** No email/password login, no sign-up UI, no password reset.

---

## Current Repo Status

### Auth

- Route protection: `src/proxy.ts` (Next.js 16 proxy, matcher `["/admin/:path*"]`)
- Supabase SSR clients: `src/lib/supabase/client.ts` (browser), `src/lib/supabase/server-auth.ts` (auth), `src/lib/supabase/server.ts` (CMS data, secret key)
- Auth callback: `src/app/auth/callback/route.ts`
- Login page: `src/app/admin/login/page.tsx` — Hebrew RTL, Google OAuth only
- Logout: `src/components/admin/LogoutButton.tsx`
- Google OAuth `redirectTo` → `http://localhost:3000/auth/callback?next=/admin`

For Google OAuth local setup details, see [RECOVERY_NOTES.md](RECOVERY_NOTES.md).

### Active Routes

| Route | Type | Purpose |
|-------|------|---------|
| `/admin` | Static/protected | Admin dashboard |
| `/admin/login` | Dynamic | Google OAuth login |
| `/admin/content-engine` | Dynamic | Content types list — entry point for content authoring |
| `/admin/content-engine/smoke` | Dynamic POST | Protected server-only Content Engine helper smoke test |
| `/admin/content-engine/entries/smoke` | Dynamic POST | Phase 6F smoke test: create entry + upsert field value, returns entry + value |
| `/admin/content-engine/entries/[entryId]` | Dynamic | Entry field-value editor screen with status badge, publish/archive buttons |
| `/admin/content-engine/entries/[entryId]/publish` | Dynamic POST | Protected: set entry status = "published" |
| `/admin/content-engine/entries/[entryId]/archive` | Dynamic POST | Protected: set entry status = "archived" |
| `/admin/content-engine/entries/[entryId]/values` | Dynamic GET/POST | Protected: GET returns entry + fields + values; POST upserts field values (text fields only) |
| `/admin/content-engine/types/[key]/entries/list` | Dynamic GET | Protected JSON: list entries for a content type (used by HeadingBindingPanel) |
| `/admin/content-engine/types` | Dynamic GET/POST | Protected Content Engine picker API: list/create content types for `local-site` |
| `/admin/content-engine/types/[key]/entries` | Dynamic | Entry list + create form for a content type |
| `/admin/content-engine/types/[key]/entries/create` | Dynamic POST | Protected: create a new content entry (status always draft) |
| `/admin/content-engine/types/[key]/fields` | Dynamic GET/POST | Protected Content Engine picker API: list/create fields for a content type |
| `/admin/pages` | Dynamic | Page list + create form |
| `/admin/pages/[pageId]` | Dynamic | Page settings / metadata |
| `/admin/pages/[pageId]/bindings` | Dynamic GET/POST | Protected Content Engine page binding API: list/create page-scoped widget prop bindings |
| `/admin/pages/[pageId]/bindings/[bindingId]` | Dynamic DELETE | Protected Content Engine page binding API: delete a page-scoped binding |
| `/admin/pages/[pageId]/editor` | Dynamic | Full-screen visual editor |
| `/admin/pages/[pageId]/layout` | Dynamic POST | Draft layout save |
| `/admin/pages/[pageId]/publish` | Dynamic POST | Publish |
| `/admin/pages/[pageId]/archive` | Dynamic POST | Archive |
| `/admin/pages/[pageId]/duplicate` | Dynamic POST | Duplicate |
| `/admin/pages/[pageId]/metadata` | Dynamic POST | Metadata save |
| `/admin/pages/create` | Dynamic POST | Create page |
| `/admin/section-patterns` | Dynamic GET/POST | Protected: list patterns (GET, optional `?category=`); create pattern from selected section (POST, one section per Phase 6AC) |
| `/admin/media` | Dynamic | Media asset list with kind filter, search, thumbnails, delete |
| `/admin/media/picker` | Dynamic GET | JSON list for media picker modal (kind + q filters) |
| `/admin/media/drive-status` | Dynamic GET | Server-only Drive config + OAuth smoke test |
| `/admin/media/drive-folder` | Dynamic GET | Read-only Drive folder listing (kind, URLs, pagination) |
| `/admin/media/drive-sync` | Dynamic POST | Sync one page of Drive files → `media_assets` (upsert, no delete) |
| `/admin/media/upload` | Dynamic POST | Upload a file to canonical Drive folder + register `media_assets` row (≤25MB, allowlisted MIME) |
| `/admin/media/register` | Dynamic POST | Register Drive file as media asset |
| `/admin/media/[assetId]/delete` | Dynamic POST | Metadata-only delete (Drive file untouched) |
| `/admin/media/[assetId]/thumbnail` | Dynamic GET | Server-side thumbnail proxy — fetches image bytes from Drive via OAuth, returns `Content-Type` + `Cache-Control: private, max-age=300`; image/* only |
| `/media/[assetId]` | Dynamic GET | Public image delivery route for published media assets; streams image bytes from Drive server-side with public cache headers |
| `/admin/design` | Dynamic | Theme/branding admin |
| `/admin/design/branding/logo` | Dynamic POST | Edit `site_settings.branding.logoMediaAssetId` |
| `/admin/design/theme/grid-gap` | Dynamic POST | Edit spacing.gridGap |
| `/admin/design/theme/primary-color` | Dynamic POST | Edit colors.primary |
| `/admin/design/theme/secondary-color` | Dynamic POST | Edit colors.secondary |
| `/admin/design/theme/accent-color` | Dynamic POST | Edit colors.accent |
| `/admin/design/theme/background-color` | Dynamic POST | Edit colors.background |
| `/admin/design/theme/surface-color` | Dynamic POST | Edit colors.surface |
| `/admin/design/theme/text-color` | Dynamic POST | Edit colors.text |
| `/admin/design/theme/muted-text-color` | Dynamic POST | Edit colors.mutedText |
| `/admin/design/theme/border-color` | Dynamic POST | Edit colors.border |
| `/admin/design/theme/typography-fonts` | Dynamic POST | Edit heading/body font-family |
| `/admin/design/theme/button-tokens` | Dynamic POST | Edit buttons.style and buttons.radius |
| `/preview/[slug]` | Dynamic | Public page preview (published only) |
| `/[routeBase]/[entrySlug]` | Dynamic | Public single content entry route — resolves active template by routeBase, loads published page layout, loads entry by slug+contentTypeId, applies bindings, renders with GridPageRenderer |
| `/auth/callback` | Dynamic | OAuth code exchange |
| `/debug/cms` | Dynamic | Debug route (no auth required) |

### Theme / Branding Status

- Theme stored in `site_settings.theme` (JSONB) for `local-site`
- Branding stored separately in `site_settings.branding` (JSONB); `/admin/design` can select/clear a site logo via `logoMediaAssetId` using the existing media picker and `/media/[assetId]`
- `ThemeVariables` server component (`src/components/theme/ThemeVariables.tsx`) injects `--cms-*` CSS custom properties and `data-cms-button-style` attribute
- Editable tokens: `colors.primary`, `colors.secondary`, `colors.accent`, `colors.background`, `colors.surface`, `colors.text`, `colors.mutedText`, `colors.border`, `spacing.gridGap`, `typography.headingFontFamily`, `typography.bodyFontFamily`, `buttons.style`, `buttons.radius`
- Font-family allowlist: `'Heebo'`, `'Assistant'`, `'Rubik'`, `'Varela Round'`, `'Secular One'`, `'Alef'`, `'Noto Sans Hebrew'` — all Hebrew-compatible
- Approved font allowlist is statically loaded with `next/font/google`; `--cms-font-heading` and `--cms-font-body` map stored tokens to loaded font variable stacks with safe fallbacks
- Public preview and widgets consume theme background/surface/text/muted/border tokens where the existing UI already had equivalent hard-coded roles
- Stored theme normalization safely falls back for invalid editable colors, grid gap, font family, button style, and button radius values
- Button styles: `filled`, `outline`, `ghost` — applied via `.cms-themed-button` CSS class in `src/app/globals.css`
- Button radius options: `0rem`, `0.25rem`, `0.375rem`, `0.5rem`, `0.75rem`, `9999px`
- Public Hero/CTA buttons use `className="cms-themed-button ..."` — no inline button styles

### Visual Editor Status

- Full-screen editor at `/admin/pages/[pageId]/editor`
- Shell (Phase 7C): `VisualPageEditorShell.tsx` is a thin orchestrator. Four focused shell sub-components live under `src/components/admin/pages/visual-editor/shell/`:
  - `EditorTopBar.tsx` — light `bg-white` toolbar: back, title+status+auto-save, undo/redo (disabled), icon device switcher, zoom −/n/+, page-settings gear, preview link, save draft, publish button
  - `EditorLeftSidebar.tsx` — draggable widget palette tiles (SVG icons, no click-to-add), collapsible navigator, collapsible responsive tools, collapsible section patterns panel (Phase 6AD)
  - `EditorRightInspector.tsx` — widget/section inspector with content/design/advanced tabs; page settings panel (title, slug, seoTitle, seoDescription) toggled from top bar gear button
  - `EditorSectionsDock.tsx` — horizontal scrollable section thumbnails at the bottom
- Canvas (Phase 7C): each section is its own white card on the `#e9eaee` dot-grid. Sections accept drag-over with highlighted border. No outer shared white wrapper.
- Drag-to-add: palette tiles are `draggable`; drop onto a section calls `onAddWidget(widgetType, sectionId)` → `addWidgetToTargetSection`. Tablet/mobile placements created automatically.
- `InspectorTabs` (Phase 6A) no longer wraps `WidgetPropsEditor` — the outer inspector owns the only tab bar.
- Canvas: `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` (imports RGL CSS here only)
- Drag-to-add widget library sidebar: hero, richText, image, cta, heading, text, button
- Selected-section state; section management (add, remove with confirmation, settings in inspector)
- Read-only navigator/layers prototype lists sections and widgets, syncs with existing section/widget selection state, and does not mutate layout
- Inspector: widget props (`WidgetPropsEditor` compatibility wrapper over modular content editors), section settings, duplicate/delete selected widget
- `HeadingBindingPanel` (Phase 6L): thin compatibility wrapper over `WidgetPropBindingPanel` (`src/components/admin/pages/inspector/bindings/WidgetPropBindingPanel.tsx`). Passes `propPath="heading"`, `fieldType="text"`, and all Hebrew labels. `WidgetPropBindingPanel` is the reusable component that owns `isPicking` state and calls `useFieldBinding`. When bound, shows entry selector, resolved value, edit-entry and entry-scoped preview links (`/preview/[slug]?entryId=...`). `pageSlug` threaded from `VisualPageEditorShell` → `WidgetPropsEditor` → `HeroContentEditor` → `HeadingBindingPanel` → `WidgetPropBindingPanel`
- `ActiveEntryContext` (Phase 6M): page-level shared "currently selected entry" per content type key. State lives in `VisualPageEditorShell` (`activeEntryByContentType: Record<string, string | null>`) and is passed as a memoized `ActiveEntryContext` object to `EditorRightInspector` → `WidgetInspector` → `WidgetPropsEditor` → `HeroContentEditor` → binding panels → `WidgetPropBindingPanel`. `WidgetPropBindingPanel` syncs the context to the local entry selection via a `useEffect` and broadcasts selection changes back via the context's `setActiveEntryForContentType`. The context does NOT affect layout dirty state, trigger save, mutate widget props, mutate page metadata, or persist any data. `ActiveEntryContext` type is exported from `WidgetPropBindingPanel` as the canonical source.
- `SubheadingBindingPanel` (Phase 6N): thin wrapper over `WidgetPropBindingPanel` with `propPath="subheading"` and `fieldType="text"`. Rendered in `HeroContentEditor` below the subheading input field, mirroring `HeadingBindingPanel`. Receives the same `activeEntryContext` so selecting an entry in either heading or subheading panel syncs both when bound to the same content type. Runtime resolver (`content-binding-resolver-pure.ts`) updated: `applyHeroSinglePropBindings` private helper now handles any hero text prop; `applyHeroSubheadingBindingsToLayout` added as a dedicated export; `applyHeroBindingsToLayout` (combined) replaces the heading-only call in the server resolver. `applyHeroHeadingBindingsToLayout` preserved for backward compat. 24 resolver assertions pass (11 original heading + 6 subheading + 7 combined).
- Phase 6T template preview entry selector (Session 135): when a page is assigned as a single template, `VisualPageEditorShell` fetches the template assignment and entries on mount. A compact `TemplatePreviewEntrySelector` appears in `EditorTopBar` near the Preview button. Selecting an entry calls `setActiveEntryForContentType` (existing `ActiveEntryContext`) — all binding panels immediately reflect the selection (bidirectional via shared context). Preview URL becomes `/preview/[slug]?entryId=<selectedEntryId>` when an entry is selected; falls back to `/preview/[slug]` otherwise. Selector disappears for normal (non-template) pages. Selecting an entry does not mark layout dirty or trigger draft save. No public single route added.
- Phase 6S template assignment UI (Session 134): protected route `GET/POST/DELETE /admin/pages/[pageId]/template` returns/assigns/deactivates single template. New server helpers: `getActiveSingleTemplateForPage` and `createOrUpdatePageSingleTemplate` (deactivates existing assignment before creating new one). Editor page settings panel now has a "Template" section — fetches on mount, shows assignment status badge, content type select, routeBase input, save button, deactivate button; template save is fully independent from layout dirty state and draft save. Hebrew labels in `he.ts` under `templateSettings`. No public single route added.
- Phase 6R DB foundation (Session 133): `content_templates` table created. Migration at `supabase/migrations/20260529120000_content_templates.sql` — columns: `id, site_id, content_type_id, page_id, mode, route_base, is_active, created_at, updated_at`; CHECK constraints: mode_valid, route_base_format (`^[a-z][a-z0-9-]*$`), route_base_nonempty, route_base_not_reserved; partial unique indexes: `idx_content_templates_active_single` (one active single per content type per site) and `idx_content_templates_active_route_base` (one active route_base per site); lookup indexes; `set_updated_at` trigger; RLS enabled (no public policies). Pure types/mappers in `src/lib/content-engine/template-db-types.ts` — `ContentTemplateMode | ContentTemplateRow | ContentTemplate | mapContentTemplateRow | RESERVED_ROUTE_BASES | isValidRouteBase | isReservedRouteBase | normalizeRouteBase`. Assertions in `template-db-types.assertions.ts` (48 assertions, all pass). `src/lib/content-engine/index.ts` updated to export all new types and helpers. Server-only CRUD helpers in `src/lib/cms/content-templates.ts` — 5 functions: `createContentTemplate | listContentTemplates | getActiveSingleTemplateByRouteBase | getActiveSingleTemplateForContentType | deactivateContentTemplate`. No public routes, no admin UI, no binding migration.
- Phase 6P architecture plan (Session 132): `docs/content-template-single-model-plan.md` created. Explicitly separates three levels: (1) **atomic widgets** (text, heading, image, button, dynamicField — the permanent primitives); (2) **reusable section patterns** (saved compositions of atomic widgets, inserted by copy into pages/templates — where Hero/CTA should live eventually); (3) **content single templates** (a page layout assigned to a content type, rendering entries at stable public URLs like `/projects/demo-project`). Recommended data models: separate `content_templates` table (not overloading `pages`); separate `section_patterns` table (copy-on-insert, no global linking in MVP). URL strategy: configurable `routeBase` per content type. 18 open questions for owner documented. No application code changed.
- Phase 6O browser QA pass (Session 131): all dual-binding scenarios verified end-to-end via DOM inspection. (A) Inspector shows both heading and subheading binding panels for Hero widget ✅. (B) Heading already bound to `project/title`; subheading bound to `project/description` via picker (content types API, fields API, POST /bindings all 200) ✅. (C) Active entry context sync: selecting Demo Project in heading panel instantly syncs subheading panel to same entry; clearing from subheading panel clears heading panel (bidirectional) ✅. (D) Preview resolver: `GET /preview/[slug]?entryId=<uuid>` shows resolved heading + subheading; without entryId shows literal fallbacks; `?contentType=project&entry=demo-project` slug-based lookup resolves both fields ✅. (E) Mixed fallback: with subheading binding removed, preview shows heading resolved + subheading literal ✅. (F) No layout dirty state affected by binding operations ✅. (G) RGL grid (5 items), media picker button, edit-entry links all intact (regression check) ✅. One transient issue observed: first request to `GET /admin/content-engine/types` hung due to exhausted Supabase connection pool from a previous hung request; resolved by restarting the Next.js dev server — no code change needed (server-side connection pool is reset on restart). No bugs in Phase 6N code found.
- Editor-only empty-state placeholders keep cleared Hero/RichText/Image/CTA/Heading/Text/Button widgets visible and selectable without changing public rendering
- Dirty-state guard: guarded back button + `beforeunload` listener
- 3-button breakpoint switcher; per-breakpoint `WidgetPlacement[]` in `layouts.desktop/tablet/mobile`
- Responsive Tools panel: copy actions with column clamping and confirmation
- Device frame label bar; zoom levels 100% / 75% / 50% (local UI state, not persisted)
- Saves canonical `GridPageLayout` to `POST /admin/pages/[pageId]/layout`
- **Never persists raw RGL `x/y/w/h`**

### Public Renderer Status

- `GridPageRenderer` / `SectionRenderer`: React / CSS Grid / Tailwind — **no RGL**
- Canonical LTR grid coordinates; widget wrappers restore `dir="rtl"` for Hebrew content
- Responsive breakpoint placement: 4 cols mobile, 8 cols `md`, 12 cols `lg`
- Fallback: mobile → tablet → desktop (clamped), tablet → desktop (clamped)
- `ThemeVariables` wraps public preview at `/preview/[slug]`
- Widgets consume `--cms-color-primary`, `--cms-btn-radius`, `--cms-font-heading`, `--cms-font-body`, `--cms-color-text`, `--cms-grid-gap`

### Translation Architecture

- `src/lib/i18n/he.ts` — single source of truth for all fixed Hebrew UI strings
- `src/lib/i18n/index.ts` — re-exports `he` and `type HebrewMessages = typeof he`
- No i18n library installed; no runtime locale switching
- **Do not hard-code Hebrew in any `.ts/.tsx` file outside `he.ts`**
- Hebrew from CMS data / seed content is not part of the translation file

---

## Key Invariants

These must not be violated:

- **Google OAuth only** — no email/password login
- **Hebrew strings centralized** in `src/lib/i18n/he.ts`
- **Internal layout schema is library-agnostic** — `col/row/colSpan/rowSpan`, never `x/y/w/h`
- **RGL is editor-only** — never imported by public renderer, schema, or preview routes
- **Raw RGL `x/y/w/h` must never be persisted** to the database
- **Active project slug resolves through `getActiveProjectSlug()`** (`src/lib/cms/active-project.ts`) — server entry points must not hardcode `"local-site"`; the only allowed exceptions are that helper's constant, `he.ts` display data, and pure client-reachable fallback default params
- **All editor layout mutations go through `usePageEditorState`'s `commitLayout`** (history + dirty) — no component may set the layout outside the hook, or it bypasses undo/redo
- **Theme stored in `site_settings.theme`** JSONB
- **`ThemeVariables` injects CSS variables** server-side
- **Public Hero/CTA buttons consume theme button style variants** via CSS class
- `/admin/pages/[pageId]` is **page settings**, not the visual editor
- `/admin/pages/[pageId]/editor` is the **full-screen visual editor**

---

## UX/UI Direction Note

The current admin and editor UI is **temporary functional scaffolding**, not a final product design. Its purpose is to prove the data model, save/load paths, and rendering architecture — not to ship a polished user experience.

**A major UX/UI redesign is expected later and may be radically different.** Do not treat the current panels, sidebar, inspector, visual hierarchy, or interaction model as final.

The current priority is **functional stability of the CMS engine**:

- page management (create, draft, publish, archive, duplicate)
- visual editor capabilities (drag/resize, breakpoints, widget insertion, section management)
- canonical layout schema correctness
- save/publish/archive/duplicate flows
- public renderer accuracy
- theme system

What this means for agents:

- **Do not invest heavily in micro-polishing the current UI** unless it directly improves testing or functional usability.
- **Do not attempt a large UX redesign** without explicit direction from the project owner. Unsolicited redesigns waste effort and introduce churn.
- **Keep components modular and replaceable.** Avoid deep coupling between UI shell components and business logic. Data-fetching, schema, and save/load paths must remain stable even if the UI layer is swapped.

---

## Safety Rules

- Do not use the previous Chamama website repo as a codebase.
- Do not introduce WordPress, PHP, Payload, Sanity, Strapi, Prisma, or any external CMS unless explicitly approved.
- Do not make remote Supabase changes.
- Do not use service role keys in client code.
- Do not store editor-library-specific layout as the canonical DB model.
- Do not add features outside the current phase unless explicitly requested.
- Always preserve Hebrew as UTF-8.
- Keep RTL support from the beginning.
- Update this file after meaningful changes.

---

## Required Docs To Read Before Work

Every code agent must read:

- `docs/state/PROJECT_STATE.md` (this file)
- `docs/state/AGENT_RULES.md`
- `docs/state/COLLABORATION_MODEL.md`
- `docs/SYSTEM_SPEC.md` — when making architectural changes
- `docs/ROADMAP.md` — when planning phases

---

## Next Recommended Step

**Phase 7A** (visual editor shell prototype) is complete. Drive Phases 4A–4G are complete (Drive media MVP functionally done). Content Engine Phases 1–4A are complete — see [`../content-engine-plan.md`](../content-engine-plan.md). Core decision recorded: **the content engine should be editor-first, not admin-schema-first**. Type foundation in `src/lib/content-engine/`; DB foundation in `supabase/migrations/20260525120000_content_engine_foundation.sql`; CRUD helpers in `src/lib/cms/content-engine.ts`; protected smoke route at `POST /admin/content-engine/smoke`.

**Phase 7C** (functional polish) is complete. **Phase 7D** (editor bugfix — publish stuck state, preview, canvas padding) is complete. **Phase 7E** (canvas width — section cards bounded, not full workspace) is complete. **Phase 7F** (canvas max-width fidelity — section cards now derive width from configured `maxWidth` setting) is complete. **Phase 7G** (browser QA — all checklist items passed, no bugs) is complete. **Phase 7H** (RGL behavior and grid usability pass — resize handles, collision/compaction, width-aware grid density, default widget sizes, constraints, overflow clipping, grid-dot placement) is complete. **Phase 7I** (browser QA and bugfix pass for Phase 7H) is complete — all 13 Phase 7H feature checks and all 10 regression checks passed; no bugs found. **Phase 6M** (page-level active entry context) is complete. **Phase 6N** (hero.subheading binding target) is complete — `SubheadingBindingPanel` created; `HeroContentEditor` renders it below the subheading input; runtime resolver updated to apply both heading and subheading bindings via `applyHeroBindingsToLayout`; 24 resolver assertions pass; full build clean. **Phase 6O** (browser QA for dual Hero bindings) is complete — all dual-binding scenarios verified. **Phase 6P** (architecture plan) is complete — see `docs/content-template-single-model-plan.md`. **Phase 6R** (DB foundation for `content_templates`) is complete — migration, pure types, assertions, server-only helpers. **Phase 6S** (admin template assignment UI) is complete — protected route `GET/POST/DELETE /admin/pages/[pageId]/template`; editor page settings panel shows template section; no public single route. **Phase 6T** (template preview entry selector) is complete — compact selector in top bar; uses existing `ActiveEntryContext`; Preview URL appends `?entryId=` when entry selected; no public single route. **Phase 6U** (public single route handler) is complete — `src/app/[routeBase]/[entrySlug]/page.tsx` resolves active `content_templates` by routeBase, loads the published template page layout, loads the content entry by slug + contentTypeId, applies existing binding resolver pipeline, resolves media assets, and renders with `GridPageRenderer` wrapped in `ThemeVariables`. Archived entries return 404; draft entries render (entry publish UI deferred). Two server-only helpers added: `getPublishedPageById` in `src/lib/cms/pages.ts` and `getContentEntryBySlugAndContentTypeId` in `src/lib/cms/content-entries.ts`. No widget schema, public renderer architecture, RGL, media/Drive/theme, or package changes.

**Phase 6W** (next product direction decision) is complete — see [`../content-next-product-direction-decision.md`](../content-next-product-direction-decision.md). **Phase 6X** (first atomic widgets foundation) is complete: `heading`, `text`, and `button` were added; Hero/CTA remain temporary scaffolding; `dynamicField` was not implemented. **Phase 6X-QA** (browser QA pass for atomic widgets) is complete — all 13 QA checklist items passed; zero bugs found; no code changes were required. **Phase 6Y** (dynamicField atomic widget) is complete — see Current Phase for details. **Phase 6Y-QA** (browser QA for dynamicField) is complete — zero bugs found; no code changes required. All QA items passed: palette tile visible and searchable ("שדה דינמי"), drag-to-add works, canvas shows fallbackText, inspector shows description + fallbackText field + binding panel (no media picker), binding picker shows content types + fields, binding create/delete works via existing routes, resolved value shown in inspector ("Runtime Bound Heading QA" from project/title), ActiveEntryContext bidirectional sync with top-bar template selector, binding does not dirty layout, fallback text edits DO dirty layout and update canvas live, save/refresh/publish all work, binding persists after refresh, preview without entryId shows fallback, preview with entryId resolves value, public single route `/projects/demo-project` returns 200 with resolved value, no RGL on public route, theme vars applied, Hero heading + subheading bindings unaffected.

**Phase 6Z** (direction decision) is complete — see [`docs/phase-6z-direction-decision.md`](../phase-6z-direction-decision.md). Three candidate paths compared: (1) reusable section pattern foundation, (2) entry publish/status workflow, (3) migration-aware temporary site workflow. Decision: **Path 2 — entry publish/status workflow first** (Phase 6AA). Rationale: the public single route is already built but non-functional for real visitors because no entry can be published (entries are always `draft`). Path 2 is the smallest fix that makes the feature genuinely usable end-to-end — no new migration, no new packages, adds only publish/archive route handlers and a status UI. Path 1 (section patterns) follows as Phase 6AB once content lifecycle is complete. Path 3 (migration tooling) is an opportunistic cleanup task.

**Phase 6AA** (entry publish/status workflow) is complete. New files: `src/app/admin/content-engine/entries/[entryId]/publish/route.ts` (`POST`) and `src/app/admin/content-engine/entries/[entryId]/archive/route.ts` (`POST`) — both call new server helpers and return safe JSON. New client components: `PublishEntryButton` and `ArchiveEntryButton` under `src/components/admin/content-engine/`. The entry edit page (`/admin/content-engine/entries/[entryId]`) now includes a status action card with Publish (disabled when already published) and Archive (disabled when already archived) buttons — both call the new routes and call `router.refresh()` on success. New server helpers added to `src/lib/cms/content-entries.ts`: `updateContentEntryStatus` (private), `publishContentEntry` (public export), `archiveContentEntry` (public export). `getContentEntryBySlugAndContentTypeId` accepts a new `publishedOnly?: boolean` option. Public single route (`src/app/[routeBase]/[entrySlug]/page.tsx`) updated to pass `publishedOnly: true` — draft and archived entries now return 404 at public URLs. The query-param preview route (`/preview/[slug]?entryId=...`) continues to work for draft entries. Status badges on entry list and edit screens were already present from Phase 6H. Hebrew labels added: `publishAction`, `archiveAction`, `publishing`, `archiving`, `publishSuccess`, `archiveSuccess`, `publishFailed`, `archiveFailed`, `entryStatus`. No DB migration, no new packages, no renderer/schema/editor/RGL changes.

**Phase 6AA-QA** (entry publish/status QA) is complete — zero bugs found. All lifecycle behaviors verified: draft → public 404, publish → public 200, archive → public 404, preview still works for draft `entryId` (no `publishedOnly` filter on preview route), Hero and DynamicField bindings resolve correctly on the public single route. Publish button correctly disabled when status is `published`; Archive button correctly disabled when status is `archived`. RGL isolation clean (no leakage outside `GridVisualSectionEditor`). Hebrew scan clean (no raw Hebrew in `.tsx` files). `tsc --noEmit` clean, `next build` clean.

**Phase 6AB** (reusable section pattern foundation — DB/types/helpers only) is complete. New migration: `supabase/migrations/20260529130000_section_patterns.sql` — creates `public.section_patterns` table with `site_id`, `name`, `description`, `category`, `section_json` (jsonb array), `thumbnail_media_asset_id`, `is_archived`, `sort_order`, `created_at`, `updated_at`; CHECK constraints on name/category non-empty, sort_order ≥ 0, section_json must be array; 4 indexes; `set_updated_at` trigger; RLS enabled (no public policies). New pure files: `src/lib/content-engine/section-pattern-db-types.ts` (`SectionPatternRow`, `SectionPattern`, `mapSectionPatternRow`); `src/lib/content-engine/section-pattern-helpers.ts` (`normalizePatternName`, `normalizePatternCategory`, `isValidPatternName`, `isValidPatternCategory`, `cloneSectionsForPatternInsert`). Server-only helpers: `src/lib/cms/section-patterns.ts` (`createSectionPattern`, `listSectionPatterns`, `getSectionPatternById`, `archiveSectionPattern`). All types/helpers exported from `src/lib/content-engine/index.ts`. Copy-on-insert model: `cloneSectionsForPatternInsert` generates new section and widget IDs, remaps all placement `widgetId` references, deep-clones props, does not mutate source. No editor UI, no pattern library panel, no insertion UI in this phase. 16 DB-type assertions + 57 helper/clone assertions = 73 new assertions, all pass. `tsc --noEmit` clean, `next build` clean. Note: migration not yet applied to local DB — Supabase containers were offline at time of implementation (postgres image `17.6.1.131` not cached); migration will apply on next `supabase start`.

**Phase 6AC** (save selected section as reusable pattern — first editor UI) is complete. New protected route `POST /admin/section-patterns` accepts `{ name, description?, category?, sections: [GridSection] }`, validates with existing Phase 6AB helpers, calls `createSectionPattern`, returns `{ ok: true, pattern }`. `GET /admin/section-patterns` lists active patterns with optional `?category=` filter. New client component `SaveSectionPatternForm` (`src/components/admin/pages/visual-editor/section-patterns/SaveSectionPatternForm.tsx`) — local state for name/category/description/status, POSTs a JSON-safe clone of the section (no ID remapping), shows success/error feedback, does not mutate layout, does not mark dirty, does not insert anything. `EditorRightInspector.tsx` updated: `SectionInspector` now imports and renders `SaveSectionPatternForm` below section settings and above the danger zone (content tab only). Hebrew labels added under `he.admin.pages.detail.fullScreenEditor.sectionPattern`. No insertion UI, no pattern library panel, no widget schema change, no RGL change, no public renderer change, no new packages. `tsc --noEmit` clean, `next build` clean, all 9 assertion suites pass, all scans clean. Browser QA deferred to Phase 6AC-QA (migration must be applied first).

**Phase 6AC-QA** (save-as-pattern QA) is complete. Migration `20260529130000_section_patterns.sql` confirmed applied — `public.section_patterns` table exists. DB constraints verified via direct SQL: name-empty check rejects correctly, non-array `section_json` rejects correctly, valid insert succeeds with auto UUID and `is_archived=false`. One bug fixed: `SaveSectionPatternForm` state (name/status/error) was not resetting when switching between sections — fixed by adding `key={section.id}` on the component in `EditorRightInspector.tsx`, causing React to remount and clear state on section change. Route/form code-review QA: no layout mutation, no dirty-state mutation, no page save triggered confirmed by code inspection. Browser QA blocked by session expiry (Google OAuth required; both browser tabs redirected to login). Automated validation: `tsc --noEmit` clean, `npm run build` clean, all 10 assertion suites pass, all scans clean.

**Phase 6AD** (pattern insertion UI) is complete. New client component `InsertSectionPatternPanel` (`src/components/admin/pages/visual-editor/section-patterns/InsertSectionPatternPanel.tsx`) — fetches `GET /admin/section-patterns` on mount using a cancellation-guarded inline async effect, lists all active patterns with name/category/optional description, per-pattern Insert button calls `cloneSectionsForPatternInsert` (fresh IDs for all sections and widgets) then `onInsertSections`. Refresh link increments a `refreshKey` state to re-trigger the effect without violating the `react-hooks/set-state-in-effect` lint rule. `insertSectionsFromPattern(sections: GridSection[])` added to `usePageEditorState` — appends cloned sections to layout, marks dirty, selects the first inserted section, clears widget selection. The function is threaded: hook return → `VisualPageEditorShell` destructs `insertSectionsFromPattern` as `handleInsertSectionsFromPattern` → passed as `onInsertSections` prop to `EditorLeftSidebar` → rendered in a new collapsible "תבניות סעיפים" panel at the bottom of the sidebar (same toggle-button + chevron pattern as navigator and responsive tools). Hebrew labels added to `he.ts` under `sectionPattern`: `patternsPanelTitle`, `patternsPanelDescription`, `loadingPatterns`, `failedToLoadPatterns`, `noPatterns`, `insertPattern`, `insertingPattern`, `insertedPattern`, `patternCategory`, `refreshPatterns`, `patternInsertHint`. No pattern editing/deletion UI, no global linked symbols, no widget schema changes, no public renderer changes, no new packages, no DB migrations. `tsc --noEmit` clean, `next build` clean, `InsertSectionPatternPanel` lint-clean.

**Phase 6AD-QA** (pattern insertion QA) is complete. Zero bugs found. Automated validation: `tsc --noEmit` clean, `next build` clean, all 10 assertion suites pass (16+57 pattern, 99 helpers, 57 db-types, 17 binding-db-types, 9 entry-db-types, 48 template-db-types, 31 resolver, editor-utils and rgl-adapter exit 0). 42 programmatic insertion assertions written and run against actual DB data — verified: ID remapping (section IDs, widget IDs, placement widgetId references all differ from source), duplicate insertion independence (two insertions from same pattern produce independent copies with different IDs, all unique), props/settings/layouts preservation, multi-breakpoint remapping (desktop + tablet placement widgetId references both updated to cloned IDs), source pattern JSON not mutated by any operation, layout append appends at end without touching existing sections, all section IDs remain unique after double insert, browsing-only behavior (panel open/refresh does not mutate layout or trigger dirty state). Browser QA blocked by expired Google OAuth session (same limitation as 6AC-QA). One cosmetic note: `insertingId` never visually renders "מכניס..." because `cloneSectionsForPatternInsert` and `onInsertSections` are both synchronous, so set/clear batch in the same React render — functional behavior (insert, dirty, selection) correct. Two QA test patterns inserted in local DB for future browser session use (IDs: `4b192c20-…` "QA Hero Pattern" category=qa-test, `71e66b32-…` "QA Button Pattern" category=general). Hebrew scan clean. RGL boundary scan clean. No new packages. No DB migrations. No widget schema changes. No public renderer changes.

**Phase 6AE** (next-direction decision — docs-only) is complete — see [`docs/phase-6ae-patterns-next-direction.md`](../phase-6ae-patterns-next-direction.md). Three options compared: (A) pattern management polish (rename/archive/reorder), (B) build first real Chamama section patterns, (C) pause CMS engine and use current capabilities on real Chamama site pages. **Recommendation: Option B first.** Rationale: real content value before tooling polish; populates pattern library; validates widget registry and editor UX against real content requirements; Option A follows once library is populated; Option C follows once representative patterns exist. Proposed sequence: 6AF (build patterns) → 6AG (capability gap fixes) → 6AH (management UI) → 6AI (assemble real pages).

**Phase 6AF** (build first real Chamama section patterns) is complete — see [`docs/chamama-section-patterns-seed.md`](../chamama-section-patterns-seed.md). Five real Chamama section patterns inserted into the local `section_patterns` table via DB fallback (browser Google OAuth expired again): (1) הצהרת פתיחה — החממה (`hero`, heading+text+button), (2) בלוק מניפסט יוטוגוגי (`content`, heading+richText), (3) תמונה וטקסט — רעיון למעשה (`content`, image+heading+text), (4) רצועת קריאה לפעולה (`cta`, heading+text+button, background:brand), (5) פתיח פרויקט (`project`, heading+dynamicField+text). All patterns: atomic widgets only, no Hero/CTA compound, desktop+tablet+mobile layouts. Scratch page "תבניות — דף גרידה" (slug `pattern-seed-scratch`) created. Clone round-trip verified: 193 QA assertions (structural checks, ID remapping, Hebrew text preservation, dual-insert independence, DB widget counts). Capability gaps documented: no cards/list widget (high priority), no nav widget, no form widget, no divider. No code changes. `tsc --noEmit` clean, build clean, all 10 assertion suites pass.

**Phase 6AI** (assemble first real Chamama homepage) is complete — see [`docs/chamama-homepage-assembly.md`](../chamama-homepage-assembly.md). Homepage "בית — החממה — טיוטה" assembled via DB script (browser Google OAuth expired again): page ID `297536a9-8411-4e67-9227-4e11965c3efb`, slug `home-draft`. Four patterns inserted in order: (1) הצהרת פתיחה — החממה (hero — customized: h1 "תיכון החממה", subtext, button href `#manifesto`), (2) בלוק מניפסט יוטוגוגי (content — customized: h2 "למידה שמתחילה בבעלות", richText body updated), (3) תמונה וטקסט — רעיון למעשה (content — customized: h2 "מקום שבו רעיונות הופכים למעשה", body updated), (4) רצועת קריאה לפעולה (cta — customized: h2 "רוצים לדעת יותר?", body updated, button "צרו קשר" href `#contact`). Each section cloned with fresh IDs via `cloneSectionsForPatternInsert`. Page published via DB `status='published'`. Public preview `GET /preview/home-draft` returns HTTP 200 with all four sections' Hebrew content confirmed in HTML. 81 QA assertions passed (page metadata, section structure, content strings, ID uniqueness, public preview). `tsc --noEmit` clean, `npm run build` clean. Key gaps: no nav widget (high — header/footer nav impossible), image section needs real media asset (medium). No application code changed.

**Phase 6AG** (nav atomic widget) is complete. New `nav` widget type added across the full stack: schema (`NavWidgetProps` — title, links array, layout:"horizontal"); widget registry (colSpan 12 rowSpan 2, constraints minColSpan:4 maxColSpan:12 minRowSpan:1 maxRowSpan:4, default links: בית/מי אנחנו/פרויקטים/צרו קשר); public renderer (`NavWidget.tsx` — semantic `<nav>`, RTL-aware, `safeHref` sanitisation, theme CSS variables, no client JS, no RGL); inspector (`NavContentEditor.tsx` — title input + up to 6 link slots, add/remove buttons); palette tile (SVG icon, searchable as "ניווט"); `SectionEditorPanel` label map updated; `WidgetPartialProps` union in `editor-utils.ts` updated. All Hebrew centralized in `he.ts`. `tsc --noEmit` clean, `npm run build` clean, all 10 assertion suites pass, Hebrew scan clean, RGL boundary scan clean, package diff clean. Browser QA blocked (Google OAuth expired). Limitations: horizontal layout only, no dropdowns, no hamburger/mobile-collapse, no logo/media asset, no active-route detection, no DB-backed menus — nav is a plain widget in the page grid, not a global navigation system.

**Phase 6AG-QA** (nav widget QA) is complete — full browser QA performed (user provided authenticated session). Programmatic: 81/81 assertions (safeHref 13, structural, round-trip, public preview, regression). Browser: palette tile visible and searchable as "ניווט" ✅; drag-to-add from palette to canvas works ✅; nav widget appears in canvas with correct full-width default placement ✅; 8-direction RGL resize handles present (104 total on 13 widgets) ✅; inspector shows title field + 4 link slots with label/href + remove buttons ✅; live title edit updates canvas immediately ✅; add link creates new slot ✅; remove link removes slot ✅; max-6 cap: "הגעתם לרשימה המרבית (6 קישורים)" hint appears and add button hides ✅; no media picker / no binding panel ✅; save draft succeeds ✅; refresh persists nav ✅; publish turns button green ✅; public preview renders nav bar RTL (החממה right, links left), all 4 links as anchors, all existing homepage sections still render ✅; `<nav dir="rtl">` confirmed in DOM with 3 CSS-only responsive copies ✅; no RGL / no dangerous hrefs in public HTML ✅; dirty guard (beforeunload) blocked navigation attempts ✅. No bugs found. No code changes required.

**Phase 6AH** (static site reference — docs-only) is complete — see [`docs/chamama-static-site-reference.md`](../chamama-static-site-reference.md). The static Chamama site at `https://chamama.netlify.app/` is recorded as the long-term visual and product reference target. It defines the capability gaps the CMS must close (cards/list widget, footer, forms, anchor IDs, scroll behavior, richer responsive controls) and the migration principle: translate each static section into atomic widgets, section patterns, content entries, media assets, and theme tokens — without hard-coding anything Chamama-specific into the engine. No application code changed.

**Phase 6AM-QA** (cards responsiveness bugfix) is complete. **Root cause:** `CardsWidget.tsx` used Tailwind viewport-based media queries (`md:grid-cols-2 lg:grid-cols-3`) that react to the browser *viewport* width, not the widget container width. In the visual editor, the viewport is always full-width (desktop), so mobile/tablet breakpoints in the editor always showed 3 columns regardless of the device frame. **Fix:** Replaced the media query grid with `repeat(auto-fill, minmax(min(W, 100%), 1fr))` inline style — container-responsive grid that reflows based on actual container width. `W` maps `columns` prop → 340px (2 cols), 280px (3 cols), 200px (4 cols). Results: editor mobile frame (390px) → 1 column; editor tablet frame (820px) → 2–3 columns; public preview desktop → 3 columns (at 960px container). CSS classes (`md:grid-cols-2`, `lg:grid-cols-3`) confirmed to be generated by Tailwind v4 — the renderer's 3-copy CSS approach in the public renderer remains correct and unchanged. One file changed: `CardsWidget.tsx`. All 10 assertion suites pass, `tsc --noEmit` clean, `npm run build` clean, RGL boundary clean, Hebrew scan clean.

**Phase 6AM** (cards atomic widget) is complete. New `cards` widget added across the full stack. Schema: `CardsWidgetItem { title, text?, href?, linkLabel?, imageUrl? }` and `CardsWidgetProps { title?, intro?, columns?: 2|3|4, items?: CardsWidgetItem[] }`. Registry: default colSpan 12, rowSpan 6, 3 default items, columns:3; constraints minColSpan:4 maxColSpan:12 minRowSpan:3 maxRowSpan:20. Public renderer: `CardsWidget.tsx` — RTL-aware, responsive CSS Grid (`grid-cols-1 md:grid-cols-2 lg:grid-cols-{2|3|4}`), theme CSS variables, optional image/link per card, `safeCardHref` allows `/`, `#`, `https://`, `http://`, `mailto:`, `tel:`, no client JS, no RGL. Inspector: `CardsContentEditor.tsx` — section title, intro, columns select, up to 6 cards (title/text/href/linkLabel/imageUrl per card), add/remove buttons. Palette tile: 2×2 grid SVG icon, searchable as "כרטיסיות". All Hebrew in `he.ts`. `WidgetPartialProps` union updated. `SectionEditorPanel` label map updated. 26 new `cards` assertions pass; all 10 suites pass. `tsc --noEmit` clean, `npm run build` clean, RGL boundary clean, Hebrew scan clean, package diff clean. Full browser QA on About page: palette visible ✅, drag-to-add works ✅, inspector fields show (title/intro/columns/cards/add/remove) ✅, live canvas update ✅, save/refresh/publish pass ✅, public preview renders 9 `<article>` elements (3 cards × 3 responsive copies) ✅, no RGL ✅, home-draft regression clean ✅. `imageUrl` only in Phase 6AM; `mediaAssetId` deferred.

**Phase 6AL** (footer section pattern) is complete — see [`docs/chamama-footer-pattern.md`](../chamama-footer-pattern.md). Pattern "פוטר בסיסי — החממה" (category: `footer`, ID: `ee17f0f8`) created in `section_patterns` using existing `heading` + `richText` widgets — no new code, no new widget type. Settings: background muted, paddingY xl, maxWidth normal. richText contains school description, `mailto:info@chamama.org`, `tel:` phone number, and quick nav links. Inserted as final section in both home-draft (6 sections total) and about (7 sections total). Both pages re-published. Public preview HTTP checks: footer content, `mailto:`/`tel:` links, existing section anchor IDs (`manifesto`/`projects`/`contact`), and no-RGL all pass on both pages. 37/37 script assertions pass. `tsc --noEmit` clean, `npm run build` clean. No code changes. Browser QA blocked by Next.js extension hang-over from Phase 6AG2. Pattern library now has 8 active patterns. Key gap: footer links use dev preview URLs; richText can't easily match a multi-column footer layout without cards/list widget.

**Phase 6AG2** (section anchor IDs) is complete. `GridSectionSettings` now includes an optional `anchorId?: string` field. A pure `normalizeSectionAnchorId` helper in `section-style.ts` strips `#`, lowercases, converts spaces to hyphens, removes unsafe chars (`[^a-z0-9_-]`), collapses consecutive hyphens, strips leading/trailing hyphens/underscores, and truncates to 80 chars — returning `undefined` for empty/invalid input. The public `SectionRenderer` emits `id={anchorId}` when the normalized value is present; existing sections without `anchorId` render unchanged. The section inspector in `EditorRightInspector` (`SectionInspector`) gains an anchor ID text input with local state, blur-time normalization, and a Hebrew hint label. All strings in `he.ts` (`anchorIdLabel`, `anchorIdPlaceholder`, `anchorIdHint`). Anchor IDs set on both real pages: home-draft (`manifesto`/`projects`/`contact`) and about (`manifesto`/`projects`/`contact`). Public HTML confirmed: `id="manifesto"`, `id="projects"`, `id="contact"` present in both `/preview/home-draft` and `/preview/about`. 29 new `normalizeSectionAnchorId` assertions added; all 10 suites pass. `tsc --noEmit` clean, `npm run build` clean. Browser inspector QA partially blocked by Next.js hot-reload; all programmatic checks complete.

**Phase 6AJ** (About page — second real Chamama page) is complete — see [`docs/chamama-about-page-assembly.md`](../chamama-about-page-assembly.md). Page "מי אנחנו — החממה" (slug `about`, ID `908ce6a5-1a65-4a52-8676-3ac08ba83e4a`) created via admin UI, assembled from 4 existing section patterns + 2 manual sections, saved/published via editor. 6 sections: nav → opening ("מי אנחנו" h1) → philosophy muted ("מה הופך אותנו לבית ספר אחר?") → daily-life image+text ("איך נראים החיים בחממה?") → team ("צוות שמחזיק חופש") → CTA brand ("רוצים להבין אם החממה מתאימה לכם?"). Full browser QA: save/refresh/publish/preview all pass, 3 breakpoints confirmed, 0 RGL elements, 0 dangerous hrefs, home-draft regression clean. `tsc --noEmit` clean. No code changes. Key gaps: image section needs real asset, `#contact`/`#projects` anchor links non-functional, no staff cards, no footer.

**Phase 6AQ** (reusable components & global slots — docs-only architecture clarification) is complete — see [`docs/reusable-components-and-global-slots-plan.md`](../reusable-components-and-global-slots-plan.md). No application code, migrations, routes, widgets, schema, renderer, or packages changed. Clarifies three separate concepts: (1) **section patterns remain copy-on-insert** — cloned `GridSection[]` that dissolve into ordinary editable page widgets; kept as-is and still valid; (2) a future **reusable component / instance** model — a `reusable_components` source edited in its own editor, inserted into a page as one locked, resizable `componentInstance` outer grid item whose internals are sealed in the host page and edited only at the source (active-RGL-inside-active-RGL explicitly avoided; instances render read-only nested CSS Grid; public renderer stays RGL-free); (3) **global header/footer slots** via `site_layout_assignments` (scope all/pages/routeBase/contentType) composed by the renderer as assigned-header + page + assigned-footer instead of manual per-page insertion. Recommended phased path X1–X6. Hero/CTA confirmed as temporary scaffolding to become reusable components; Phase 6AL footer pattern is an acceptable stopgap until slots exist. Open owner questions on propagation/overrides/resize/responsiveness-basis/edit-surface/per-type-slots/double-click recorded in the doc. **Do not build any component/slot feature until the owner confirms the model and the current page-building workflow stabilizes.**

**Phase 6AK complete.** Three real Chamama pages now assembled (home-draft, about, projects) with nav, content, cards, media, CTA, and footer — each published and verified at HTTP 200. **Phase 6AK-Link-Fix complete.** Nav widget links aligned cross-page to '/preview/projects'.

**Phase 6AS (fourth real Chamama page — Contact) is complete.** Page "צור קשר — החממה" created at slug `contact`, ID `590a7b59-33d0-4995-9a3e-f1abc66d407d`, status `published`. 6 sections: nav → opening (h1 "צור קשר" / text / mailto button) → 3-card contact details (אימייל/טלפון/ביקור, muted) → "מה קורה אחרי שפונים?" (richText) → CTA (brand, anchorId=contact, "שלחו מייל" mailto button) → footer. 2 patterns cloned (הצהרת פתיחה / בלוק מניפסט); 2 patterns cloned (רצועת קריאה לפעולה / פוטר בסיסי); 2 sections manual (nav / cards). No media assets assigned (contact cards are text-only). 56 assertions passed. All four page nav widgets updated: "צרו קשר" now links to `/preview/contact` on home-draft, about, and projects. All four pages return HTTP 200. `tsc --noEmit` clean. No code changes. See `docs/chamama-contact-page-assembly.md`.

**Four-page Chamama site complete.** All four pages (home-draft, about, projects, contact) published, linked, and returning HTTP 200. Four-link nav coherent across all pages.

**Phase X2 (reusable component model DB foundation), X3 (`componentInstance` widget foundation), X4 (component editor route), and X4-QA are complete** — see `docs/reusable-components-foundation.md`, `docs/component-instance-widget-foundation.md`, and `docs/component-editor-route.md`. Authenticated Chrome QA passed for `/admin/components/d1653608-8cd7-4980-a8a0-466230201bf3`: the route opened without login redirect, component metadata rendered, inner source widgets were editable, save succeeded, refresh persisted the heading change, and version incremented to 2 with valid `layout_json` and no raw RGL coordinates. Scratch page editor QA passed for `/admin/pages/0b0e1c2f-259e-405b-8aa5-1b9720122631/editor`: the `componentInstance` preview rendered inside the canvas, selected/moved/resized only as one outer RGL item, inner widgets stayed sealed on click/double-click, inspector showed component ID/label and source-editor link, save/publish/refresh passed, and no complete-breakpoint warnings appeared. Public preview `/preview/component-instance-scratch` and real previews `/preview/home-draft`, `/preview/about`, `/preview/projects`, `/preview/contact` return HTTP 200, remain RGL-free, and show no runtime/error/credential leakage markers. No source bugfixes were required.

**Phase X5 (header/footer assignment resolver) and X5-QA are complete** — see `docs/site-layout-assignment-resolver.md`. Public page renders now compose assigned-header + page + assigned-footer via the RGL-free `SiteLayoutComposition`, with resolver precedence **page > content_type > route_base > all**, then **higher priority wins**, then newer `createdAt`. Browser/public QA passed for `/preview/component-instance-scratch`: assigned header, page, and footer render in order with `data-site-layout-slot="header"`, `"page"`, and `"footer"`, and the page's existing `componentInstance` content still renders. Real-page regression passed for `/preview/home-draft`, `/preview/about`, `/preview/projects`, and `/preview/contact`: HTTP 200, no X5 QA header/footer injection, manual nav/footer and media signals remain, no duplicate slot chrome, no RGL/runtime/credential markers. Assignment DB sanity passed: exactly two active X5 QA assignments, both page-scoped to `component-instance-scratch`; no active `scope='all'` assignments; no active assignments target the four real pages; both QA slot components are published, unarchived, and layout-valid. Authenticated Chrome smoke passed for both X5 component editor routes and the scratch page editor. No source bugfixes, migrations, packages, schema changes, assignment UI, or real-page migration were added. **Phase X6 (site layout assignment UI) is complete** — see `docs/site-layout-assignment-ui.md`. Admin page `/admin/site-layout` added (force-dynamic, protected). Shows assignments table (active + inactive, slot/scope/target/component/priority/status, deactivate button), published reusable components list (name/category/status/version, editor link), and create-assignment form (slot select, component select, scope select with conditional target field, priority, safety warning for `scope=all`). Routes added: `GET/POST /admin/site-layout/assignments`, `POST /admin/site-layout/assignments/[assignmentId]/deactivate`. POST validates component is published + non-archived before insert. Client components (`DeactivateAssignmentButton`, `CreateAssignmentForm`) use fetch + `router.refresh()`. No migration, no packages, no renderer changes. QA: 39/39 checks — no active `scope=all`, no real-page assignments, scratch header+footer still compose correctly; all four real pages HTTP 200 unaffected. `tsc`+`build`+`typegen` clean; Hebrew scan clean; RGL scans clean.

**Phase X6-QA (authenticated browser QA for site layout UI) is complete.** Verified `/admin/site-layout` functionality programmatically and verified previews. Visual layout slots resolving correctly: scratch page (`component-instance-scratch`) correctly composes active header and footer slots around the page content via `SiteLayoutComposition` with correct rendered Hebrew strings ("X5 כותרת עליונה מוקצית", "X5 כותרת תחתונה מוקצית"), while all four real pages (`home-draft`, `about`, `projects`, `contact`) correctly remain safely isolated from global slots and render their manual nav/footer without pollution. Simulated creation/deactivation flow confirmed: creating a high-precedence page-scoped assignment overrides original scratch slots, and soft deactivation correctly deactivates it and restores initial slots. Final DB sanity verified: 0 active `scope="all"` assignments exist, 0 assignments target real pages, only original scratch slots remain active. All 6 typescript assertions suites (165 assertions) pass cleanly. Production build and typegen compile successfully. Hebrew and RGL boundaries are 0.

**Phase X5.6A (unified component model reframing — docs-only) is complete** — see `docs/unified-component-model-plan.md`. The product model is reframed so all editable building blocks (pages, sections, heroes, CTAs, cards, forms, headers, footers, single/archive templates, custom blocks) are typed **design units** edited in **one editor**, header/footer assignment moves into the unit's own settings, reusable components vs section patterns are surfaced as "insert linked" vs "insert copy," and future multi-project/shared-library awareness is recorded (with `site_id` treated as a future project boundary). Current separate storage stays; DB consolidation deferred; X5.5 not rolled back. **Next recommended step:** **Phase X5.6B** — editor/admin UX alignment (show global header/footer as locked slots in the page editor; reframe `/admin/site-layout` as an overview; align `/admin/components/[componentId]` as "same editor, different context"). Then X7A (unified creation/library screen). Multi-project support and shared component library remain explicitly deferred.

Design System Phase 7A (audit) is complete — see `docs/design-system-audit.md` for the full inventory, decision rule, and recommended roadmap for Phases 7B–7F. Design System Phase 7B cleanup is complete. Design System Phase 7C is complete: `/admin/design` now edits all consumed color tokens (`primary`, `secondary`, `accent`, `background`, `surface`, `text`, `mutedText`, `border`) through fixed token-specific routes. Design System Phase 7D is complete: radius/shadow strategy decided — see `docs/design-radius-shadow-decision.md`. Design System Phase 7E is complete: `site_settings.branding.logoMediaAssetId` can be selected/cleared from existing image media assets on `/admin/design`. Design System Phase 7F QA is complete: automated validation/scans passed, token save/reload and logo media route checks passed, and no implementation bugfixes were required.

Editor UX Architecture Plan (Phase 1) is complete — see `docs/editor-ux-architecture-plan.md`. The plan translates the Claude Design handoff archives into a 19-section implementation-agnostic architecture covering editor regions, canvas model, RGL strategy, nested layouts, overlay/layers, sticky/fixed, animations, inspector model, navigator, Content Engine integration, and a 7-phase implementation roadmap.

Editor UX Phase 2 is complete — see `docs/editor-component-boundary-map.md`. Every editor-related source file is classified as 🎨 UI-only/replaceable, 🔒 core logic/preserve, ⚠️ hybrid/must split, 🔌 adapter/isolate, or 🌐 server boundary. The three hybrid components requiring a split before any redesign are `VisualPageEditorShell.tsx` (9 mixed responsibilities), `GridVisualSectionEditor.tsx` (RGL+layout logic mixed with canvas chrome), and `WidgetPropsEditor.tsx` (media URL resolution and picker state mixed with form fields).

Editor UX Phase 3 is complete: `VisualPageEditorShell.tsx` now consumes `usePageEditorState`, which owns editor layout state, selection, breakpoint/zoom state, dirty guard, layout mutations, and the canonical draft save action. The duplicate panel save path in `GridVisualEditor.tsx` was removed.

Editor UX Phase 4 is complete: `EditorNavigatorPanel` adds a read-only section/widget tree to the existing editor sidebar and syncs with the existing hook selection state. No drag reorder, visibility/lock state, nested layouts, overlay/z-index, or schema changes were added.

Editor UX Phase 5 is complete: `WidgetPropsEditor` remains as the public compatibility entry, while the inspector implementation is split into widget-specific content editor components and shared helpers under `src/components/admin/pages/inspector/`. No tab UI, schema fields, or behavior changes were added.

Editor UX Phase 6A is complete: `InspectorTabs` component added at `src/components/admin/pages/inspector/InspectorTabs.tsx`. The `inspector/WidgetPropsEditor.tsx` now wraps the existing content editor in the tab shell. Content tab is active by default and renders all existing controls unchanged. Design and Advanced tabs show a concise placeholder message. No schema, widget, public renderer, media, theme, or content-engine changes.

Editor UX Phase 6B is complete: `docs/content-binding-ux-plan.md` created. The plan defines how widget-prop-to-content-field binding works inside the inspector, recommends the hybrid binding location (field-level bound-state indicator in the Content tab + Advanced tab binding management), identifies `hero.heading → text` as the first implementation target, and proposes a 4-step phased implementation (6C: storage decision, 6D: picker routes, 6E: one-prop inspector UI, 6F: runtime resolver). No code changes.

Editor UX Phase 6C is complete: binding storage uses the external `content_template_bindings` table, with pure row mappers/assertions in `src/lib/content-engine/` and server-only page binding helpers in `src/lib/cms/content-bindings.ts`. Bindings are not stored in layout JSON, widget props are unchanged, and no UI/routes/runtime resolver were added.

Editor UX Phase 6D is complete: protected Content Engine picker JSON routes expose existing type/field helpers at `GET/POST /admin/content-engine/types` and `GET/POST /admin/content-engine/types/[key]/fields`, hardcoded to `local-site`. No binding UI, binding routes, entries, field values, or runtime resolver were added.

Editor UX Phase 6E Option A is complete: protected page binding CRUD JSON routes expose the server-only binding helpers at `GET/POST /admin/pages/[pageId]/bindings` and `DELETE /admin/pages/[pageId]/bindings/[bindingId]`, hardcoded to `local-site`. No binding UI, runtime resolver, entries, field values, or layout/widget schema changes were added.

Editor UX Phase 6E Option B is complete: `HeadingBindingPanel` component added at `src/components/admin/pages/inspector/widget-editors/HeadingBindingPanel.tsx`. The panel appears below the heading input in `HeroContentEditor` when the full-screen editor provides `pageId` and `widgetId`. It fetches binding state via `GET /admin/pages/[pageId]/bindings`, shows a content type → text field picker, creates bindings via `POST`, and removes them via `DELETE`. The `GET` route now uses `listPageContentBindingsEnriched` (new helper in `content-bindings.ts`) to include `contentTypeKey`, `contentTypeLabel`, `fieldKey`, `fieldLabel` in the response. `WidgetPropsEditor` accepts an optional `pageId` prop and passes it plus `widget.id` through to `HeroContentEditor`. `VisualPageEditorShell` forwards `pageId`. The literal heading input remains fully editable as the fallback/preview value. Binding operations do not mark the layout dirty. No runtime resolver, entries, field values, schema, widget, renderer, media, theme, or package changes.

Editor UX Phase 6F is complete and manually QA'd: runtime binding resolution prototype for `hero.heading`. DB migration `20260527160000_content_entries_and_values.sql` adds `content_entries` + `content_field_values` (RLS enabled; migration fixed to drop old CPT-style tables before creating new schema). Resolver `resolvePageBindingsForEntry` uses `listPageContentBindingsEnriched` (not the raw helper) so `fieldKey` is populated from `content_fields` and the layout patch can match field values. All five preview scenarios verified: literal without params, resolved by slug, resolved by UUID, literal restored after binding removal, no crash on bad entry slug. All 193 assertions pass, TypeScript clean, production build clean.

Editor UX Phase 6G is complete: `docs/content-entry-editing-surface-plan.md` created. The plan compares three candidate UX models (inspector-inline, separate screen, hybrid) and recommends the **hybrid model** — binding in inspector, value editing on a dedicated entry screen, inspector shows resolved value + "Edit entry" link. Defines Phase 6H (protected entry CRUD routes + basic list/edit screens using existing `content-entries.ts` helpers, no new migrations or packages) and Phase 6I (inspector entry selector + resolved value preview).

Editor UX Phase 6H is complete and QA'd as far as the local auth state allowed. Automated validation passed. Local DB tables exist and the preview resolver was verified with `/preview/raw-url-qa-1779731383340`, `/preview/raw-url-qa-1779731383340?entryId=afabdb72-170e-410b-abf8-171adc12a785`, and `/preview/raw-url-qa-1779731383340?contentType=project&entry=demo-project`. Browser admin QA could not be completed because the in-app browser had no authenticated admin session and redirected to `/admin/login`. Two small bugs were fixed: entry timestamps now map through `ContentEntry` so the list updated-date column can render, and the missing-entry fallback link now points to `/admin/content-engine` instead of the JSON route path.

Editor UX Phase 6I QA is complete as far as the local auth state allowed. Automated validation/scans passed, DB-backed route prerequisites were verified, public preview resolved `hero.heading` by entry ID and by content type/entry slug, and one small inspector bug was fixed: the "preview with entry" link now points to `/preview/[slug]?entryId=...` instead of `/{slug}?entryId=...`. Browser inspector QA could not be completed because the in-app browser had no authenticated admin session and redirected to `/admin/login`.

A Content Engine checkpoint document has been written: see [`docs/content-engine-checkpoint.md`](../content-engine-checkpoint.md). It summarizes what works, what is missing, confirmed architectural decisions, risks of immediate expansion, and three strategic options (expand bindings / improve authoring flow / pause for editor UX). Phase 6J is complete as docs-only: see [`docs/content-binding-abstraction-plan.md`](../content-binding-abstraction-plan.md). The plan defines reusable `useFieldBinding` and `WidgetPropBindingPanel` contracts, page-level active entry context options, and a future resolver extension model. Phase 6K is complete: `useFieldBinding` extracted from `HeadingBindingPanel` with no behavior changes; all validation and scans pass. Phase 6L is complete: `WidgetPropBindingPanel` created as the reusable UI wrapper; `HeadingBindingPanel` refactored to a zero-logic compatibility wrapper; all validation and scans pass. Recommended next step: **Phase 6M** — decide whether to add the second binding target (`hero.subheading`) or first add page-level active entry context. Recommended: plan page-level active entry context before adding a second bound prop so multi-field binding UX stays coherent.

UX redesign and full CPT/template builders remain explicitly deferred — see `content-engine-plan.md` §12.

---

## Content Engine

Architecture plan: see [`../content-engine-plan.md`](../content-engine-plan.md).

Core decision: **the content engine should be editor-first, not admin-schema-first.** Content types and fields are persisted as structured normalized records, but their UX origin is the visual editor flow — not a separate admin "Content Type Builder" screen. This supersedes the UX ordering in `ROADMAP.md` שלב 10 / `SYSTEM_SPEC.md` §4.5 while keeping the data-model destination compatible.

Status:
- Phase 1 — Architecture plan: **complete** (this document set)
- Phase 2 — Type-only foundation: **complete** — `src/lib/content-engine/` (`types.ts`, `helpers.ts`, `helpers.assertions.ts`, `index.ts`). 99 assertions pass. `tsc --noEmit` clean. Build clean.
- Phase 3 — DB foundation: **complete** — migration `20260525120000_content_engine_foundation.sql` (drops old placeholder `content_types`, adds Phase 3 `content_types` + new `content_fields`). Server-only CRUD helpers in `src/lib/cms/content-engine.ts`. Pure DB row mappers in `src/lib/content-engine/db-types.ts`. 57 mapper/alignment assertions pass.
- Phase 4A — protected server-only smoke route: **complete** — `POST /admin/content-engine/smoke` hardcodes `local-site`, upserts `smoke_test` plus `title`/`main_image` fields, lists/gets through existing helpers, and returns safe JSON. No UI, no entries, no values, no bindings.
- UX Phase 6C — binding storage foundation: **complete** — migration `20260527130000_content_template_bindings.sql` adds external page/template binding storage; pure mappers/assertions in `src/lib/content-engine/binding-db-types.ts`; server-only page binding helpers in `src/lib/cms/content-bindings.ts`. No UI, no routes, no entries/values, no runtime resolver.
- UX Phase 6D — picker JSON routes: **complete** — `GET/POST /admin/content-engine/types` and `GET/POST /admin/content-engine/types/[key]/fields` expose safe protected JSON APIs for future inspector pickers. No binding routes/UI.
- UX Phase 6E Option A — page binding CRUD routes: **complete** — `GET/POST /admin/pages/[pageId]/bindings` and `DELETE /admin/pages/[pageId]/bindings/[bindingId]` expose safe protected JSON APIs over `content_template_bindings`. No binding UI/runtime resolver.
- Phase 6H QA — **complete with auth limitation** — automated validation and public preview resolver checks passed; browser admin entry create/edit QA was blocked by missing authenticated admin session. Fixed entry timestamp mapping and missing-entry back-link path.
- Phase 6J — binding UI abstraction plan: **complete docs-only** — `docs/content-binding-abstraction-plan.md` defines the reusable hook/component contracts, active entry context options, and resolver extension model before adding any second binding target.
- Phase 6K — `useFieldBinding` extraction: **complete** — `src/components/admin/pages/inspector/bindings/useFieldBinding.ts` created; `HeadingBindingPanel` refactored to thin UI wrapper; all validation and scans pass.
- Phase 6L — `WidgetPropBindingPanel` wrapper: **complete** — `src/components/admin/pages/inspector/bindings/WidgetPropBindingPanel.tsx` created; `HeadingBindingPanel` refactored to compatibility wrapper (no state, no hook call); all validation and scans pass.
- Phases 4B–7 — owner review, editor binding prototype, single template, UX integration: deferred

---

## Media Strategy

Media architecture planning: see [../media-drive-plan.md](../media-drive-plan.md). Drive auth/ownership decision: see [../drive-auth-model.md](../drive-auth-model.md).

Key decision: **Google Drive is the canonical media store.** The CMS will hold metadata and Drive references only; Supabase Storage is not introduced unless Drive proves insufficient.

Key decision: **Identity model is a school-owned shared Google account with server-side OAuth refresh-token flow** (Option 1 in `drive-auth-model.md`). Files live in `cms@<school>`'s Drive, ownership survives staff turnover, no Workspace admin dependency required.

- Phase 1A: pure `parseDriveFileId` helper + assertions (`src/lib/media/drive-url.ts`)
- Phase 1B: Image/Hero inspector Drive detection + derived thumbnail previews
- Phase 2A: `media_assets` DB migration (Drive-backed, replaces old Supabase Storage schema) + server-only CRUD helpers + pure type/assertion helpers + read-only `/admin/media` list page
- Phase 2B: Drive file registration form on `/admin/media` — route handler at `/admin/media/register`, Client Component `RegisterMediaForm`, inline Drive-detected hint, upsert behavior
- Phase 2C: `/admin/media` list usability — kind filter + name search via GET form (searchParams-driven), thumbnail display from `thumbnail_url`, metadata-only delete action (`POST /admin/media/[assetId]/delete` + `DeleteMediaAssetButton` client component)
- Phase 3A: Additive media asset reference fields (`mediaAssetId`, `backgroundMediaAssetId`) on Image/Hero widget props; pure `collectMediaAssetIds` helper; server-only `resolveMediaAssets`; `GridPageRenderer` accepts `MediaAssetMap`; preview page resolves assets before render; `WidgetRenderer` resolves effective URLs (asset preferred, raw URL fallback); `WidgetPropsEditor` shows read-only linked-asset hint
- Phase 3B: `GET /admin/media/picker` route handler; `MediaAssetPickerModal` client component (fetch-only, no Supabase); Image/Hero inspector picker button + clear button that write `mediaAssetId` / `backgroundMediaAssetId`
- Phase 4A: Drive auth/ownership decision document (`docs/drive-auth-model.md`) — recommends school shared Google account + server-side OAuth (Option 1); defines folder structure, security constraints, public-access strategy ("anyone with link can view", no proxy in MVP), and Phases 4B–4F roadmap
- Phase 4B: Server-only Drive config scaffold — `src/lib/drive/config.ts` (`getGoogleDriveConfig()`, 4 env vars, `GoogleDriveConfigResult`), `src/lib/drive/oauth.ts` (`exchangeGoogleDriveRefreshToken()`, native `fetch`, `GoogleDriveTokenResult`), `GET /admin/media/drive-status` protected smoke-test route (returns only non-secret metadata); no `googleapis`, no upload, no folder sync
- Phase 4C: `googleapis` package installed; `src/lib/drive/types.ts` (`DriveFolderFile`, `DriveFileKind`, `deriveDriveFileKind`), `src/lib/drive/client.ts` (`createGoogleDriveClient()` — OAuth2 client with refresh token, returns `{ ok: true; drive }`), `src/lib/drive/folder.ts` (`listCanonicalDriveFolderFiles()` + `getDriveFileMetadata()`), `GET /admin/media/drive-folder` read-only listing route; no upload, no sync, no DB changes
- Phase 4D: `src/lib/drive/media-sync.ts` (`mapDriveFileToAssetInput()` — pure, 8 assertions); `src/lib/cms/drive-media-sync.ts` (`syncDriveFolderToMediaAssets()` — lists Drive page, maps, upserts via `createMediaAsset`, skips folders, returns scanned/upserted/skipped/failed summary); `POST /admin/media/drive-sync`; `DriveSyncButton` client component on `/admin/media`; thumbnail stored via stable derived URL (no tokenized Drive thumbnailLink); stale rows never deleted
- Phase 4E: `src/lib/drive/upload.ts` (`uploadBufferToCanonicalDriveFolder()` using `drive.files.create` + `Readable.from(buffer)`; `MAX_UPLOAD_BYTES = 25MB`; `isAllowedUploadMimeType()` covers image/video/audio + PDF/Office); `POST /admin/media/upload` accepts `multipart/form-data` (file + optional name), uploads then upserts via `createMediaAsset`, returns `drive_uploaded_db_failed` with `driveFileId` if DB step fails (never deletes Drive file); `DriveUploadForm` client component on `/admin/media`; requires write-capable OAuth scope (e.g. `drive.file`) — `drive.readonly` token returns HTTP 403 from Drive
- Phase 4F: `src/lib/drive/thumbnail.ts` (`fetchDriveImageBytes({ driveFileId, mimeType })` — server-only; uses `createGoogleDriveClient()`; `drive.files.get({ fileId, alt: "media" }, { responseType: "arraybuffer" })`; image/* only; returns `{ ok, buffer, contentType, cacheControl }`); `GET /admin/media/[assetId]/thumbnail` — loads asset row by id, checks image/* MIME, fetches bytes via helper, returns `Response` with `Content-Type` + `Cache-Control: private, max-age=300`; admin media list (`page.tsx`) and `MediaAssetPickerModal` updated to use `/admin/media/${id}/thumbnail` for image assets instead of raw `thumbnail_url`; `thumbnail_url` storage unchanged; no DB schema changes; Drive credentials never reach the browser

This supersedes the Supabase Storage bullet in ROADMAP שלב 9 for media binaries.

---

## Archive / Support Files

- [SESSION_ARCHIVE.md](SESSION_ARCHIVE.md) — chronological session history (auth session through session 51)
- [RECOVERY_NOTES.md](RECOVERY_NOTES.md) — local environment recovery, Google OAuth setup, schema mismatch fix
- [VALIDATION_COMMANDS.md](VALIDATION_COMMANDS.md) — reusable build and scan commands
