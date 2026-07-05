# Remaining Work Plan — everything from MASTER_IMPLEMENTATION_PLAN that hasn't landed

**Date:** 2026-06-15
**Source:** consolidates every `Deferred` / `⏸` / `NOT STARTED` / decision-gate item in
[`MASTER_IMPLEMENTATION_PLAN.md`](MASTER_IMPLEMENTATION_PLAN.md) and the per-phase docs.
**Operating principle (owner's instruction):** *minimum code change, clean & consistent code.* Every item below
is scoped to the smallest additive change that fits the existing patterns (pure `*-utils` core + `*.assertions`
+ gated vanilla runtime + zero raw passthrough). **Default is zero new packages** — the package-gated items are
called out explicitly in Part 1 and isolated to two features.

The plan is sorted by **what unblocks it**, because that — not size — is what actually gates the work:

- **Part 2 — Code-only, no decision needed.** I can build these now, green, no migration, no package.
- **Part 3 — Code, but needs a migration or an owner decision first.** Touches stored data / policy.
- **Part 4 — Needs a 2nd account or live infra.** Logic is mostly built; the gate is environmental.
- **Part 1 — Packages.** The only two features that genuinely require a dependency.

---

## Part 1 — Packages (the whole question of "what must be added")

The codebase's defining constraint is **zero-dependency public output**. Re-auditing every deferred item, only
two features ever wanted a package — and after the 2026-06-15 owner decisions, the net is **exactly one new
dependency for the entire remaining plan: `pdfmake`** (approved, server-side only). Lottie is deferred.
Everything else — rich text, charts, custom CSS, thumbnails, presence, email, CSV — is achievable with **no new
dependency** (in-house code or an HTTP `fetch`).

| Feature | Package required | Why unavoidable | Owner decision (2026-06-15) |
|---|---|---|---|
| **Hebrew RTL PDF generation** for forms (F5 / D9) | **`pdfmake`** (has bidi) | Server-side bidi PDF layout is not feasible by hand; `@react-pdf/renderer` has weak RTL; `pdfmake` is the lighter choice (~1 dep, no browser binary). | ✅ **APPROVED.** `pdfmake` is the sanctioned dependency for F5. It runs **server-side only** (PDF route), so it never enters the public-page bundle — the zero-dependency *public output* guarantee is unaffected. |
| **Lottie/JSON animation backgrounds** (D4) | `lottie-web` / `@lottiefiles/dotlottie-web` | Runtime JSON-animation player; no CSS equivalent; real public-runtime bytes. | ⏸ **DEFERRED** by owner. CSS gradients + video + Ken Burns cover the motion-background need. Revisit only on explicit request. |

**Explicitly NOT needing a package (verified):**
- **Rich text** (D2) — shipped in-house (structured blocks + safe emitter). *TipTap (~3 pkgs) only if the
  in-house editor ever proves insufficient — it hasn't.*
- **Charts** (D3) — in-house SVG generator, shipped.
- **Scoped custom CSS** (D6) — in-house allowlist parser (Part 3).
- **Live thumbnails** (E4) — `renderToStaticMarkup` (already a dep) into `<iframe srcdoc sandbox>`; **no
  screenshot/browser package**.
- **Edit presence** (S3) — Supabase Realtime ships inside `supabase-js`; polling fallback is hand-rolled.
- **Email notification** (F1) — an HTTP `fetch` to a mail API (e.g. Resend); provider is an **env + owner
  decision**, not a package.

---

## Part 2 — Code-only, shippable now (no migration, no package, no decision)

These follow the established additive pattern and can each end green in one or a few passes. Ordered roughly by
value-to-effort.

### 2.1 Small, self-contained (a pass each)
- **Global tooltip** (`advanced.tooltip {text, placement}`) — pure `tooltip.ts` + a `data-tooltip` attribute +
  a tiny gated `runtime/tooltip.js` (or pure-CSS `::after` for the zero-JS path). Inspector control. *Reference
  §16 "Tooltip global".*
- **`until` sticky mode** (C3 remainder) — the first IntersectionObserver sticky: `advanced.sticky.mode:"until"`
  + `untilWidgetId`; a gated `runtime/sticky.js` toggles a class at the sentinel. `section` mode already ships;
  this is purely additive. (`page` mode is **Part 3** — it needs a renderer-architecture change.)
- **Content-type archive routes** (`/<route_base>`) — a single-segment archive listing page reusing the
  `listing` resolver + widget; pure route + the existing listing pipeline. (P1 deferral.)
- **Listing "load more"** — a JS enhancement layered on the shipped zero-JS server pager (append next page via
  `fetch` of an internal route). Optional; the query-param pager is the baseline.

### 2.2 Editor surfaces (larger, but pure code)
- **E5 Direct manipulation** — inline text editing (double-click → contenteditable bound to the same prop path,
  text widgets emit plain text, richText routes through the existing safe emitter), a declarative floating
  toolbar (pure per-widget-type spec → assertable for completeness), a canvas context menu, and image
  drop/paste onto a widget (reuses `/admin/media/upload`). New `visual-editor/direct/*`. No schema, no public
  impact. *Largest editor item; split into inline-text → toolbar → context-menu → image-drop sub-slices.*
- **E3 Zoom/viewport engine** — continuous zoom (25–200 + fit), space-drag pan, bottom-edge page-height drag
  (writes `CanvasSettings.heightMode/fixedPx` — already in the model), component-kind canvas resize. Pure
  editor + `editor-canvas-frame.ts` math; assert placement accuracy under zoom. No public impact beyond the
  already-shipped `min-height`.
- **C2-editor overlay authoring** — the Ctrl-drag / context-menu UI over the **already-shipped** C2 overlay
  foundation (overlays are placements with a z-index). The work is excluding overlays from the grid library's
  compactor in `GridVisualSectionEditor`. No public/render change (foundation already renders them).
- **Split-mode editor** — side-by-side canvas preview + a draggable ratio divider writing the **already-shipped**
  `flow.splitRatio`. The pure divider math (pointer-x → clamped ratio) is assertable; the drag wiring is
  editor-only. Needs the editor to render the split preview (the real lift).
- **L1 inline create-CPT dialog + nested-instance hosting** — the "mark as dynamic" inline content-type/field
  creation + enabling linked-instance hosting in tabs/accordion panels (gated by the existing containment
  validator). Pure UI over existing routes/policy.

### 2.3 Widget / system features (pure code)
- **Modal unit kind + `runtime/modal.js`** — a unit opened by a button/menu trigger; gated runtime; off-canvas
  is the same runtime with a side transform. (§16 Modal/Off-canvas; H2-adjacent.)
- **H2 menu animations + unit-panel references** — dropdown/mega-menu reveal transitions (CSS) + surfacing saved
  units in the menu builder. Pure.
- **W3 preset rollout** — extend the shipped preset/skin system to the remaining widgets (curated token styles +
  skin classes). Pure data + classes. (Live thumbnails = E4, Part 3.)
- **B3 more condition types** — `auth` (logged-in / role) and `language` are server- or cookie-evaluable and
  fit the shipped condition engine; geo/content-value/inter-element stay deferred (need new data sources).
- **M3 keyframe timeline** — the stretch: per-widget enter/exit/move offsets at times → compiled to CSS
  keyframes at publish (bounded data, pure compiler, zero-JS output). Largest M-track item.
- **F4 CSV export** of submissions — pure server route emitting `text/csv` from the existing store. (Email +
  dynamic recipients are Part 3 — provider gate.)

---

## Part 3 — Code, but needs a migration or an owner decision first

I will not start these on a generic "go on" — each rewrites stored data, relaxes a safety policy, or adds a
schema column. Each needs your explicit go-ahead; I'd inspect + dry-run any data change first.

| Item | What it touches | Why it's gated | Minimum-change approach |
|---|---|---|---|
| **Legacy widget removal** (W1 / D7) — `hero`/`cta`/`cards` | **Rewrites stored layout JSON** | Data migration of existing instances → composition, then delete renderers | Converters + a reversible **conversion report**; dry-run + diff first; keep renderers until conversion verified. |
| **C1b grid density 12→24** | **Rescales ALL stored layouts** | Idempotent ×2 of every placement incl. nested/cards | `gridDensity` marker on the document (absent = legacy ×1, scaled on load); pure normalizer + exhaustive assertions. |
| **D6 scoped custom CSS** (Advanced tab) | Security **policy** relaxation | Reverses the "no arbitrary CSS" stance | In-house allowlist parser (selector locked to the widget id, declaration allowlist, no `url()` except https, no `@import`/`expression`); store only if it parses clean. Zero package. |
| **E4 live thumbnails** | Migration `unit_snapshots` | New table | Server snapshot on save/publish via `renderToStaticMarkup`; `<iframe srcdoc sandbox>`. **No browser package.** |
| **Listing-template kind** (H3) | New unit kind (enum + maybe column) | Schema/kind addition | A card-shaped unit bound to a content type, rendered per entry; reuses the listing resolver. |
| **Per-page OG image** (P1) | Migration (`pages` column) | New column | Additive nullable column + a field in page settings + `openGraph.images`. |
| **F1 `file` → Drive upload field** | Storage + submission schema | Needs file handling | Multipart field → existing Drive upload → store the asset ref on the submission. |
| **F1 email notification** | **Provider decision (D-gate)** | Needs an env provider + your choice | HTTP `fetch` to a mail API (e.g. Resend); **no package**, but env + provider approval. Dynamic-recipients rides on top. |

---

## Part 4 — Needs a 2nd account or live infra (logic mostly built)

The hard logic for these already shipped as assertion-covered foundations; the remaining gate is environmental,
not code-design. I can write the code, but it can't be **verified** here.

- **S1 full multi-tenant** — flip admin reads/writes to owner-gating + the "anon gets nothing" RLS rewrite;
  project switcher + `/p/[projectSlug]` routing; `getActiveProjectId()` going real. *Foundation (profiles,
  `owner_id`, ownership rules) shipped. Acceptance = "a 2nd Google account can't see the 1st's units" → needs a
  real 2nd account.*
- **S2b sharing/teams** — `teams`/`team_members`/`project_shares` + invite-by-email/claim-on-login + the home
  "שותפו איתי" sections. *`unit_shares` + resolver shipped + two-user DB smoke passed.*
- **S3b edit presence** — Supabase Realtime transport (+ polling fallback) + editor read-only mode + "X עורך
  עכשיו" chip + acquire/heartbeat/release wiring + atomic take-over RPC. *Lock rules + DAL + two-user smoke
  shipped. No package (Realtime is in supabase-js).*
- **P1 production infra** — cloud Supabase (migrations via CI), Vercel deploy, env separation, prod Drive OAuth,
  custom domains. **Owner-provisioned.**
- **P2 publish-time static export → storage** — wire the **already-built** framework-free export
  (`render-static-page.ts`) to a storage bucket + per-project serving-mode swap + CSS bundling. *Needs a bucket
  (migration) + infra; the framework-free guarantee itself is already proven.*
- **P3-G4 / G5** — author the chamama page set against the shipped recipe + the live visual-fidelity pass.
  **Owner work** (P3 is otherwise engineering-complete).

---

## Execution order (ratified 2026-06-15)

The sequence below is the chosen build order. It front-loads the work I can take to green with **no gate**,
puts each **decision/migration** item at the point where you'll be asked for a specific go-ahead, and parks the
**2nd-account/infra** work at the end (code can be written earlier, but it can only be *verified* once the
environment exists). `pdfmake` is approved, so **F5 PDF moves up** into the forms milestone; Lottie is out.

Each milestone is independently shippable and ends green (tsc + build + full assertion sweep + Hebrew/RGL/
package/migration scans), per the standing discipline.

### Milestone 1 — Quick code-only wins  *(no gate · no migration · no package)*
Smallest clean slices first, to keep momentum and de-risk the runtime-gating pattern reuse.
1. ✅ **Global tooltip** — shipped 2026-06-15 (`tooltip-m1.md`). `advanced.tooltip { text, placement }`, pure-CSS `::after` (zero-JS, no runtime needed), injection-safe (`attr()` plain text). `tooltip.assertions.ts` (23).
2. ✅ **`until` sticky mode** — shipped 2026-06-15 (`sticky-behaviors-c3.md` §M1). `sticky.mode:"until"` + `untilId` sentinel; gated `runtime/sticky.js` (placeholder + fixed + scroll; reduced-motion bail; JS-off = plain flow). (`page` mode stays in M4 — renderer change.)
3. ✅ **Content-type archive routes** (`/<route_base>`) — shipped 2026-06-15 (`archive-routes-m1.md`). `app/[slug]` fallback → synthesized server-paginated listing of a content type's published entries (coupled to its single-template so card links never 404). New `getContentTypeById` helper; pure `archive-route.ts`; `archive-route.assertions.ts` (14).
4. ✅ **F4 CSV export** of submissions — shipped 2026-06-15 (`submissions-csv-export-m1.md`). `GET /admin/forms/submissions/export` (proxy-protected) + pure `serializeCsv`/`escapeCsvField` (CSV-injection-safe) + `buildSubmissionsCsv` (dynamic data columns). UTF-8 BOM for Excel/Hebrew. Viewer export button.
5. ✅ **B3 new condition type** — shipped 2026-06-15 (`dayofweek-condition-m1.md`). **`auth`/`language` were found to have no evaluation context** (no public member auth; single-language site) ⇒ would be dead code, so M1.5 shipped the context-having **`dayOfWeek`** condition instead (client-evaluated like `timeOfDay`, gated, fail-open SSR). `auth`/`language` stay deferred until a member-area / i18n exists.

### Milestone 2 — Forms completion (PDF unblocked)  *(F5 = `pdfmake`; email/file are gated)*
6. ✅ **F5 — submission PDF** via `pdfmake` — shipped 2026-06-15 (`submission-pdf-m2.md`). **`pdfmake` + `@types/pdfmake` installed (the one approved dep; server-only).** `GET /admin/forms/submissions/[id]/pdf`; pure docDef builder + real-render assertion (`%PDF-` bytes); hardened (local-`.ttf`-only + no URL fetch). **Owner input pending:** drop `assets/fonts/Hebrew.ttf` (OFL) for Hebrew glyphs — pipeline already valid for Latin.
7. ✅ **F1 email notification** — shipped 2026-06-15 (`email-notification-m2.md`). **Resend** via `fetch` (no package); best-effort, env-gated (`RESEND_API_KEY`/`FORMS_NOTIFY_TO`/`FORMS_NOTIFY_FROM`), never blocks the submission. Pure builder + `resolveEmailConfig` asserted. **Owner input:** set the 3 env vars to enable.
8. ✅ **F4 dynamic recipients** — complete 2026-06-15 (`dynamic-recipients-m2.md`). Foundation: migration `form_notify_rules` (owner-approved, applied; RLS service-role only, anon-denied — verified) + pure `resolveNotifyRecipient` + DAL + submit wiring + DB smoke. **Admin UI** (`/admin/forms/notify-rules`): pure `enumerateForms` (stored forms across published pages) + `form-directory` server bridge + native-form add/list/delete routes (authoritative `isValidRuleTarget` + `isLikelyEmail` validation) + sidebar entry/link. Asserted: `form-enumeration.assertions.ts`. **F1 `file` → Drive upload** still deferred — security-sensitive (public→Drive); its own scoped slice.

### Milestone 3 — Editor experience  *(pure code · highest user-visible value · sub-sliced)*
9. ✅ **E5 Direct manipulation**, in order: ✅ **inline text editing** (shipped 2026-06-15,
   `inline-text-editing-m3.md`: pure `editor-inline-text.ts` registry + sanitise + immutable apply, asserted 30×;
   thin `InlineTextEditable` contentEditable shell; double-click to edit `text`/`heading`/`button` in place) →
   ✅ **floating contextual toolbar** (shipped 2026-06-15, `floating-toolbar-m3.md`: pure `editor-widget-ops.ts`
   section-local duplicate/delete wrapping the canonical layout transforms + `getWidgetToolbarActions`, asserted
   17×; `WidgetFloatingToolbar` over the selected widget — edit-text/duplicate/delete; no parent prop-threading) →
   ✅ **canvas context menu** + ✅ **image drop/paste** (shipped 2026-06-15, `m3-editor-experience-batch.md`).
   **E5 COMPLETE.**
10. ✅ **E3 Zoom/viewport engine** — shipped 2026-06-15 (`m3-editor-experience-batch.md`). Pure `editor-zoom.ts`
    (continuous 25–200% clamp/step/fit, asserted 14×); `EditorZoom` widened to `number`; −/+/reset controls; pan
    via native scroll. (Page-height drag / component resize already exist via RGL.)
11. ✅ **C2-editor overlay authoring** — shipped 2026-06-15 (`m3-editor-experience-batch.md`). Pure
    `editor-overlay-ops.ts` (make/detach overlay across breakpoints + z-index nudges, asserted 23×) surfaced via
    the context menu. Renderer output unchanged.

### Milestone 4 — Thumbnails → presets, and the menu/modal runtime  *(one migration)*
12. ✅ **E4 live thumbnails** — shipped 2026-06-15 (`live-thumbnails-m4.md`). **Owner-approved migration
    `unit_snapshots` applied (RLS service-role only, anon-denied — verified).** Pure `unit-snapshot.ts` (layout
    hash + thumbnail-doc wrapper + `:root` token CSS, asserted 17×) + server `unit-snapshots.ts` (resolve layout →
    `GridPageRenderer` `renderToStaticMarkup` → cache) + lazy route `/admin/design-units/snapshot/[kind]/[id]` +
    `<iframe>` tile thumbnails. No package.
13. ✅ **W3 preset rollout** — shipped 2026-06-15 (`w3-preset-rollout-m4.md`). Token-only wrapper presets on 15
    more widget types (cta/video/embed/gallery/table/list/testimonial/pricing/map/socialLinks/logoStrip/
    featureList/faq/countdown/timeline) via shared CARD/BOXED/SHADOW/FRAMED/ROUNDED constants, reusing existing
    labelKeys. Pure data — renderer/validator/picker already generic. No package/migration/CSS/he strings.
14. ◐ **Modal + off-canvas** (`runtime/modal.js`) and **H2 menu animations + unit-panel references**.
    ✅ **H2 menu animations** shipped 2026-06-15 (`h2-menu-animations-m4.md`): CSS-only `vc-nav-reveal` open
    animation for nav dropdowns + mobile drawer, zero-JS, reduced-motion-safe.
    ✅ **Modal + off-canvas overlay sections** shipped 2026-06-15 (`modal-offcanvas-m4.md`): section
    `overlay:"modal"|"offCanvas"` → `:target`-driven page overlay (zero-JS open/close) + gated `runtime/modal.js`
    (ESC/scroll-lock/focus); top-level wrap in `GridPageRenderer` (editor/nested untouched), reduced-motion-safe,
    28 assertions. **Remaining (optional):** "unit-panel references" — referencing a design unit as the panel
    (already achievable via a `componentInstance` widget inside the overlay section; thin authoring nicety).
15. ✅ **`page` sticky mode** — shipped 2026-06-15 (`page-sticky-mode-m4.md`). `advanced.sticky.mode="page"` pins
    for the whole page (no release sentinel), reusing the `until` runtime; emits no CSS (JS-off ⇒ flow). Model +
    renderer helpers + runtime selector + inspector option + 13 new assertions. No package/migration.

### Milestone 5 — Decision-gated data/policy cleanups  *(each needs your explicit yes + a dry-run)*
16. ✅ **Legacy widget removal** (D7) — shipped 2026-06-16 (`legacy-widget-removal-m5.md`). **Full code removal**
    (owner: stored pages are disposable tryouts ⇒ no migration/backup). Deleted `hero`/`cta`/`cards` from the
    `WidgetType` union + props + renderers + editors + registry + defaults + palette; `tsc`-driven sweep across
    ~20 files; renderer `default` case degrades any leftover instance to nothing. Detection helper
    `legacy-widget-analysis.ts` retained. 130 assertion files green, build clean. No package/migration.
17. ✅ **D6 scoped custom CSS** — shipped 2026-06-15 (`scoped-css-m5.md`). Pure `scoped-css.ts` allowlist parser
    (declarations-only, ~40-property allowlist, unsafe-value rejection `url(`/`expression`/`javascript:`/brackets/
    braces/comments, bounded; canonicalised on store) → applied as wrapper inline style (no `<style>`, no
    selectors ⇒ no injection surface). `DesignAdvanced.customCss` + normalize/validate + renderer + inspector
    textarea. Asserted 32×. Zero package, no migration, NO stored-layout rewrite.
18. ✅ **C1b grid density 12→24** — COMPLETE 2026-06-16 (`grid-density-m5.md`). End-to-end: pure `grid-density.ts`
    (`rescaleDocumentDensity` cell-boundary ×2, idempotent via `gridDensity:24` marker; `colsForBreakpoint`) +
    density-aware public render (`.vc-grid-dense` 24/16/8, top-level only, base-12 byte-identical) + placement clamp
    + **editor canvas** (density threaded shell→GridVisualEditor→GridVisualSectionEditor, RGL cols via
    `colsForBreakpoint`) + **toggle** (PagesStrip → `setGridDensity` → `envSetGridDensity` → reload via tested
    `loadCanvas`). Asserted 26× + editor-document envelope test; 24-col drag/resize *feel* = owner hand-check. No
    package/migration. **Milestone 5 COMPLETE.**
19. ✅ **Listing-template kind** + **per-page OG image** — shipped 2026-06-16 (`per-page-og-image-m5.md`).
    Per-page OG image: owner-approved migration `pages.og_image` + pure `normalizeOgImage`/`buildPublicMetadata`
    (sanitised relative-or-http(s), relative→absolute; asserted 12×) threaded through DAL/action/route/admin form
    + `generateMetadata` (page & entry). Listing-template kind already present (`page_kind = template_listing`).

### Milestone 6 — Multi-canvas stretch + insertion polish  *(pure code)*
20. ✅ **Split-mode editor** — shipped 2026-06-15 (`split-editor-m6.md`). Draggable divider (pure `editor-split.ts`
    pointer→ratio + snap + step, asserted 17×; `SplitRatioControl` handle, ←/→ keys) replaces the discrete
    split-ratio picker; drives the existing `flow.splitRatio` continuously. Editor-only, no public-output change.
21. ✅ **L1 inline create-CPT dialog + nested-instance hosting** — shipped 2026-06-15 (`inline-create-cpt-m6.md`).
    Pure `prepareNewContentType` (normalise+validate, asserted 7×) + `InlineCreateContentType` dialog reusing the
    existing `/admin/content-engine/types` route (upsert DAL) wired into `ListingContentEditor`. Nested-instance
    hosting (editable local copy) already present via `onDropComponentCopy`. No package/migration.
22. ✅ **M3 keyframe timeline** — shipped 2026-06-15 (`keyframe-timeline-m6.md`). Pure self-contained
    `animation-timeline.ts` (normalize: clamp/sort/dedupe/cap/≥2-keyframes; `compileWidgetTimeline` → scoped
    `@keyframes` + class rule + reduced-motion override, bounded numeric CSS), wired to `WidgetAnimation.timeline`
    (normalize+validate) and emitted by `WidgetRenderer` as a scoped `<style>` (zero-JS, load-triggered,
    reduced-motion-safe; non-timeline widgets unchanged). Asserted 30× incl. renderer wiring. **Authoring UI
    shipped 2026-06-16**: `WidgetTimelineControl` (advanced tab — duration/easing/loop + per-keyframe
    at%/opacity/x/y/scale/rotate add/remove) over pure `editor-timeline.ts` (immutable transforms, asserted 19×).
    No package/migration.

### Milestone 7 — Multi-tenant, presence, production  *(2nd account / infra — owner-gated)*
23. **S1 full** owner-gating + RLS rewrite + project switcher + `/p/[projectSlug]`. *Verify needs a 2nd account.*
24. **S2b** teams/invites/claim + **S3b** presence (Realtime, no package) + read-only editor.
25. **P1 infra** (cloud Supabase / Vercel / prod OAuth / domains) → **P2 export→storage + serving-mode swap** →
    **P3-G4/G5** author the chamama set + live fidelity pass.

**Package footprint of this entire order: exactly one new dependency — `pdfmake` (Milestone 2, server-side
only).** Everything else stays zero-package, and the public output remains framework- and dependency-free for
every page that doesn't render a PDF (which is all of them — PDF is a server route, not page content).
