# Chamama Benchmark — Gap Report (Phase P3, kickoff)

**Phase:** P3 (Master Implementation Plan Track P / vision §23) · **Date:** 2026-06-13
**Status:** **Gap report produced (P3 step 1).** The live rebuild + visual-fidelity acceptance pass
remains and is gated on the gaps below (chiefly **F1 contact form** and **H3 listing/templates**).

> Benchmark target: `https://chamama.netlify.app/` — "תיכון החממה — עצמאות בתוך מסגרת" (a Hebrew, RTL
> high-school site). The plan: *"The plan is not done until this page set ships pixel-faithful with no
> React-dependent content."*

## Methodology & limitation

The benchmark is a **client-rendered SPA**: a static fetch returns only the shell + the H1 title
(`תיכון החממה — עצמאות בתוך מסגרת`); the section content is injected by JavaScript and is not
machine-readable without executing the page. This report is therefore built from **(a)** the plan's
own benchmark mapping (Part 9) and **(b)** the current, verified platform capability inventory (this
session). A **live, in-browser visual pass** (DOM walk + screenshot diff) is the P3 **acceptance
gate** and is listed as the final task — it should run once the blocking gaps (F1, H3) land, so the
diff is meaningful rather than dominated by known-missing pieces.

## Capability inventory (what exists today)

- **Site chrome:** header/footer **design units** (H1 ✅), composed publicly by
  `SiteLayoutComposition`; header scroll behaviour `static | sticky | autoHide` (site-level); in-editor
  assignment (`DesignUnitAssignmentPanel`) + locked slot previews; `/admin/site-layout` retired.
- **Nav (H1+H2 ✅):** `nav` widget with mobile collapse (native `<details>` drawer), one-level
  **dropdowns** + **mega** panel — all zero-JS.
- **Widgets (39):** heading v2 (eyebrow/highlight/subtitle/rotate), text, richText, button v2, image
  v2 (rounded/focal), video, gallery, cardsGrid + **card units**, stats, logoStrip, testimonial,
  featureList, faq, timeline, map, table (sort/search), chart, countdown, **alert**, **pricing**,
  socialLinks, list, anchorMenu, badge, shape, frame, carousel, tabs, accordion, divider, spacer,
  icon, dynamicField, componentInstance, hero, cta, cards (legacy), embed (legacy).
- **Motion/logic:** entrance + hover + click + time animations (B2), visibility conditions incl.
  timeOfDay (B3), widget **presets** (W3), wrapper-link, section **anchors** (`anchorId`).
- **Content engine:** content types / fields / entries / publish / **bindings** + `dynamicField`
  widget (data can be bound into widgets today).
- **Public output:** HTML/CSS + tiny vanilla-JS runtimes only; RTL Hebrew throughout; all strings via
  `he.ts`.

## Benchmark element → capability map

| # | Benchmark element | Mechanism | Status | Notes |
|---|---|---|---|---|
| 1 | Sticky header + nav + mobile menu | H1 header unit + `nav` (H1 collapse, H2 dropdown/mega) + `headerBehavior:"sticky"` | ✅ **Buildable now** | Authoring only — assemble a header unit. |
| 2 | Hero with animated entrance | heading v2 + section background (B1) + entrance animation (B2) | ✅ **Buildable now** | M3 multi-scene hero is optional polish. |
| 3 | Manifesto / content sections | heading/text/richText/image/featureList/quote + presets | ✅ **Buildable now** | Pure authoring. |
| 4 | Staff cards | `cardsGrid` + card units + W3 presets | ✅ **Buildable now** | |
| 5 | Footer | H1 footer unit (+ socialLinks, nav, logo) | ✅ **Buildable now** | |
| 6 | Anchors / in-page scroll | section `anchorId` + `anchorMenu`/nav `#` links + B2 scroll animations | ✅ **Buildable now** | |
| 7 | **Projects grid + project pages** | content engine (✅) + **H3 listing widget + single template** | ✅ **Unblocked** | The `listing` widget now ships (server-resolved card grid, SSR, JS-off page 1) — `listing-widget-h3.md`; the **single-entry route** (`/[routeBase]/[entrySlug]`) already exists. Projects index (listing) + detail (single route) are both authoring-ready. Pagination/search runtime deferred. |
| 8 | **Contact section + form** | **F1 form unit** | ✅ **Unblocked (MVP)** | The `form` widget now ships (native HTML, validation, honeypot, **Netlify-Forms compatible**, zero JS) — `contact-form-widget-f1.md`. Authoring-ready. A first-party submissions store/inbox (migration) remains deferred. |
| 9 | Exact visual fidelity | P3 acceptance gate | ⏸ **Pending** | Live DOM walk + screenshot diff after #7/#8 land. |

## Gaps → fix tasks

Each gap below is a concrete, independently-shippable task (P3 turns gaps into tasks):

- **P3-G1 — Contact form (depends: F1).** ✅ **DONE (MVP, 2026-06-13).** The `form` widget ships:
  field types (text/email/tel/textarea/select/checkbox), required validation, honeypot,
  author-configured action (Netlify-Forms compatible), RTL, zero JS / JS-off submit. See
  `contact-form-widget-f1.md`. *Remaining:* first-party submissions store + inbox (needs a migration →
  owner approval).
- **P3-G2 — Projects listing (depends: H3).** ✅ **DONE (MVP, 2026-06-13).** The `listing` widget
  ships: content-type + sort/limit/columns + field mapping, server-resolved cards, **SSR / JS-off page
  1**. See `listing-widget-h3.md`. *Remaining:* `/api/listing` endpoint + pagination/search runtime
  (pages 2+/live filter).
- **P3-G3 — Project detail / single template.** ✅ **Already present.** The single-entry route
  `/[routeBase]/[entrySlug]` renders one entry per request via the binding pipeline; listing cards
  link to it through the author `linkBase`. No new engineering.
- **P3-G4 — Author the chamama page set.** With #1–#6 (ready now) + G1–G3, assemble the actual
  header/footer units, home sections, projects index/detail, and contact page as real content.
- **P3-G5 — Visual-fidelity pass (acceptance gate).** Live in-browser DOM walk + screenshot diff vs.
  `chamama.netlify.app`; every visual delta becomes its own fix task. Verify **no React-dependent
  content** (disable JS → content still present).

## Recommended order

~~`P3-G1 (F1 form)` → `P3-G2/G3 (H3 listing + single)`~~ ✅ **both done (2026-06-13).** All
**engineering** blockers are now cleared — every benchmark element (#1–#8) is authoring-ready. The
remaining items are **authoring + QA**, not engineering:
- **P3-G4 — author the chamama page set** (header/footer units, home/manifesto sections, staff cards,
  contact form, projects listing + a "projects" content type with a few entries, project detail via
  the single route).
- **P3-G5 — live visual-fidelity gate** (in-browser DOM walk + screenshot diff vs.
  `chamama.netlify.app`; verify no React-dependent content). Each visual delta → its own fix task.

## Next
**P3-G4 — author the chamama page set.** With G1 (contact form) and G2/G3 (listing + single route)
done, the build is unblocked end-to-end. The optional engineering follow-ups (`/api/listing` +
pagination/search runtime; media-asset image fields in listings; restyle-on-scroll header modes) can
land alongside or after the authoring pass.

---

# P3 readiness RE-AUDIT (2026-06-14)

Since the kickoff report, several pieces that were "deferred follow-ups" or open acceptance criteria
landed. This re-audit re-confirms readiness against the **current** platform and turns P3-G4 into an
actionable recipe.

## What changed since kickoff (all green)

- **F4 — first-party submissions store DONE.** The form's "remaining: submissions store + inbox" gap is
  closed: `form_submissions` (unit-keyed), `POST /api/forms/submit` (authoritative-schema validation +
  honeypot + rate-limit), `/admin/forms/submissions` viewer, and optional submission→content-entry
  mapping. The contact form is now end-to-end first-party (not just Netlify-compatible).
- **P2 — "no React-dependent content" is now PROVABLY satisfied.** This was P3-G5's deepest acceptance
  criterion. Every public widget renderer is now server-renderable: icons render as inline SVG (no
  lucide), `tabs` is runtime-driven (TabsClient removed). The renderer tree is **scan-verified
  client-component-free AND lucide-free**, and the static export produces **framework-free HTML**
  (`__next_f`/`/_next/`/`lucide` absent) for real pages — verified live. The JS-off invariant is no longer
  a hope; it's machine-checked.
- **M3 — animated hero is first-class.** Section **scenes** auto-stagger a hero's elements into a
  sequenced entrance (zero-JS), so the benchmark's animated hero is a setting, not hand-tuned per-widget
  delays.
- **P1 — real root-served site.** The homepage renders at `/` (was create-next-app), pages at `/<slug>`,
  entries at `/<route_base>/<entry_slug>`; sitemap/robots/canonical/OG/security-headers all shipped.

## Capability re-confirmation (verified this audit)

| Element | Verified | Note |
|---|---|---|
| Project **detail** page | ✅ | `/[slug]/[entrySlug]` route + `content_template`/binding pipeline present. |
| Listing **card images** | ✅ | `listing-data-resolver` resolves `mediaAssetId` → best image URL. |
| Hero **background image** | ✅ | `hero` widget (`backgroundImageUrl`/`backgroundMediaAssetId`) + per-canvas background image (M2). |
| **Section** full-bleed background image | ✅ **CLOSED (2026-06-14)** | Now a native section setting: `backgroundImage` (sanitised) + `backgroundOverlay` → cover/center with an optional dark overlay. See `section-background-image-b1.md`. |

**Conclusion: zero code gaps.** Every benchmark element is authoring-ready, the framework-free acceptance
criterion is proven, and the one minor section-background-image nicety is now shipped natively too.

## P3-G4 — authoring recipe (actionable)

To assemble the chamama page set in the current platform:

1. **Theme** — set brand colours/fonts in `/admin/design` (chamama greens; Hebrew display + body fonts).
2. **Header unit** — create a `header` design unit: logo (image) + `nav` widget (top links + any
   dropdown/mega); set site `headerBehavior: "sticky"`. Assign it in the unit's settings.
3. **Footer unit** — a `footer` design unit: logo, `nav`/links, `socialLinks`, contact line.
4. **Home page** (`slug: home`) sections:
   - **Hero** — a section with a `hero` (or heading v2 + image background) + a `button`; turn on the
     section **scene** (e.g. `slideUp`, stagger ~120ms) for the animated entrance.
   - **Manifesto / about** — heading/text/richText sections; add `anchorId`s for in-page nav.
   - **Staff** — a `cardsGrid` (or card units) section for staff cards (image + name + role).
   - **Projects preview** — a `listing` widget bound to a `projects` content type (limit a few, link to
     detail).
   - **Contact** — a `form` widget (name/email/message) with **store submissions** on (F4) + optionally
     map to a "leads" content type.
5. **Projects** — create a `projects` content type + a few published entries; create a
   `template_single` page + a `content_template` with `route_base: "projects"` so entries serve at
   `/projects/<slug>`; add a `listing` index (its own page or the home preview).
6. **Other pages** — additional `/<slug>` pages as needed; each is a published page.
7. **Anchors / nav** — wire header/anchor-menu `#` links to the section `anchorId`s.

## P3-G5 — visual-fidelity gate (the remaining owner step)

A live in-browser DOM walk + screenshot diff vs. `chamama.netlify.app` (a JS SPA — needs a real browser
to render, so this is an owner/manual or browser-automation step, not unit-testable). The **JS-off / no-
framework-bytes** half of this gate is **already verifiable** via `/debug/export/<slug>` (returns the
framework-free static HTML) and the renderer-tree scans. Each visual delta found becomes its own fix task.

**Net:** P3 is **engineering-complete**; what remains is **authoring (G4)** against the recipe above and
the **owner visual-fidelity pass (G5)**.
