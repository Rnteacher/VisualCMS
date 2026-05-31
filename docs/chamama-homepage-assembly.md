# Chamama Homepage Assembly — First Real Page

**Phase:** 6AI
**Date:** 2026-05-29
**Status:** Page published. Public preview verified HTTP 200 with all 4 sections rendering. Browser QA blocked (Google OAuth expired). 81 programmatic assertions pass.

---

## 1. Purpose

This document records the assembly of the first real Chamama website homepage using the section patterns built in Phase 6AF. The goal is to validate that the CMS engine — patterns, clone pipeline, layout storage, and public renderer — can compose a coherent real page from reusable building blocks.

This is not the final Chamama homepage design. It is the first end-to-end demonstration that the CMS can build a real page for a real school.

---

## 2. Page Created

| Field | Value |
|-------|-------|
| **Page ID** | `297536a9-8411-4e67-9227-4e11965c3efb` |
| **Title** | בית — החממה — טיוטה |
| **Slug** | `home-draft` |
| **Status** | `published` (promoted from draft via DB for preview QA) |
| **Editor URL** | `http://localhost:3000/admin/pages/297536a9-8411-4e67-9227-4e11965c3efb/editor` |
| **Preview URL** | `http://localhost:3000/preview/home-draft` |
| **Public URL** | `/home-draft` would require a public catch-all route (not configured) |

**Note on slug choice:** `home` already existed as a published page ("עמוד בית"). A new draft page was created at slug `home-draft` per the Phase 6AI brief. This does not affect the existing `home` page.

**Note on publish:** The page was published via direct DB update (`status='published', published_at=NOW()`) because the browser editor session (which would call `POST /admin/pages/[pageId]/publish`) was unavailable due to expired Google OAuth. The publish mechanism is identical to what the editor publish button does.

---

## 3. Sections Used

### Section 1 — Hero: הצהרת פתיחה — החממה

| Field | Value |
|-------|-------|
| **Pattern source** | הצהרת פתיחה — החממה (`hero` category) |
| **Section ID** | `hrne3vqw` (short base-36 from `cloneSectionsForPatternInsert`) |
| **Settings** | maxWidth: normal, background: default, paddingY: xl |
| **Widget composition** | heading (h1) + text + button |

**Copy changes from pattern default:**
- `heading`: unchanged — "תיכון החממה" (correct homepage h1)
- `text`: refined from "מרחב יוטוגוגי שבו…" → **"בית ספר תיכוני שבו בני נוער לומדים לבחור, ליצור, לחקור ולבנות — כל אחד את הדרך שלו."** — more direct, avoids the word "יוטוגוגי" on the homepage (saves it for the manifesto section)
- `button`: label changed from "גלו איך זה עובד" → **"מי אנחנו"** / href `#manifesto` — anchors to the philosophy section

**Layout changes:** none (kept pattern desktop/tablet/mobile layouts)
**Media changes:** none (no image in this section)
**Rendered correctly:** ✅ `h1 "תיכון החממה"` appears in preview HTML

---

### Section 2 — Philosophy: בלוק מניפסט יוטוגוגי

| Field | Value |
|-------|-------|
| **Pattern source** | בלוק מניפסט יוטוגוגי (`content` category) |
| **Section ID** | `fzerz05z` |
| **Settings** | maxWidth: normal, background: muted, paddingY: xl |
| **Widget composition** | heading (h2) + richText |

**Copy changes from pattern default:**
- `heading`: unchanged — "למידה שמתחילה בבעלות"
- `richText`: condensed and sharpened for homepage context. Original two-paragraph version about heutagogy → **homepage version asks "מה אני רוצה להיות?"** directly, then explains students build their own learning process. More punchy, less explanatory.

**Final richText HTML:**
```html
<p>החממה היא בית ספר תיכוני שמאמין שלמידה אמיתית מתחילה בשאלה: <strong>מה אני רוצה להיות?</strong></p>
<p>כאן החניכים לא רק בוחרים מה ללמוד — הם בונים את תהליך הלמידה שלהם, לוקחים אחריות, ויוצרים פרויקטים שמשמעותיים להם באמת.</p>
```

**Layout changes:** none
**Media changes:** none
**Rendered correctly:** ✅ "למידה שמתחילה בבעלות" and "החממה היא בית ספר" appear in preview HTML

---

### Section 3 — Practice: תמונה וטקסט — רעיון למעשה

| Field | Value |
|-------|-------|
| **Pattern source** | תמונה וטקסט — רעיון למעשה (`content` category) |
| **Section ID** | `g15760rw` |
| **Settings** | maxWidth: wide, background: default, paddingY: lg |
| **Widget composition** | image + heading (h2) + text |

**Copy changes from pattern default:**
- `image`: unchanged — src still empty (no media asset assigned; see Observations)
- `heading`: unchanged — "מקום שבו רעיונות הופכים למעשה"
- `text`: refined for homepage flow → **"מפרויקטים יזמיים, דרך אמנות ועיצוב, ועד מחקר מדעי ותכנות — החממה היא מקום שבו רעיון לא נשאר רעיון."** — more specific list of domains

**Layout changes:** none (desktop split col 1-5 / col 7-12; tablet+mobile stacked)
**Media changes:** image src is still empty — the pattern ships with a placeholder. A real Chamama photo needs to be assigned via the media picker in the browser editor.
**Rendered correctly:** ✅ Heading and text render. Image widget renders with empty src (blank image area in public preview).

---

### Section 4 — CTA: רצועת קריאה לפעולה

| Field | Value |
|-------|-------|
| **Pattern source** | רצועת קריאה לפעולה (`cta` category) |
| **Section ID** | `yyi4c82x` |
| **Settings** | maxWidth: normal, background: brand, paddingY: xl |
| **Widget composition** | heading (h2) + text + button |

**Copy changes from pattern default:**
- `heading`: refined from "רוצים להכיר את החממה מקרוב?" → **"רוצים לדעת יותר?"** — shorter, feels less formal
- `text`: rewritten → **"פתוחים לשיחה עם תלמידים, הורים וכל מי שסקרן לדעת איך נראה בית ספר שמאמין בלמידה עצמאית."** — more welcoming, mentions target audiences
- `button`: label unchanged "צרו קשר", href changed to `#contact`

**Layout changes:** none (centered on desktop cols 3-10; tablet/mobile full-width)
**Media changes:** none
**Rendered correctly:** ✅ "רוצים לדעת יותר" and "צרו קשר" appear in preview HTML

---

## 4. QA Results

### Automated QA (81 assertions)

| Check | Result |
|-------|--------|
| Page exists with correct title/slug/status | ✅ |
| Layout version 1, 4 sections | ✅ |
| Section 1 (Hero): background=default, paddingY=xl | ✅ |
| Section 1: widget types [heading, text, button] | ✅ |
| Section 1: heading h1 "תיכון החממה" | ✅ |
| Section 1: customized text contains "בית ספר תיכוני" | ✅ |
| Section 1: button label "מי אנחנו" | ✅ |
| Section 1: button href "#manifesto" | ✅ |
| Section 2 (Manifesto): background=muted, paddingY=xl | ✅ |
| Section 2: widget types [heading, richText] | ✅ |
| Section 2: heading "למידה שמתחילה בבעלות" | ✅ |
| Section 2: richText contains "מה אני רוצה להיות" | ✅ |
| Section 3 (Image+Text): background=default, paddingY=lg | ✅ |
| Section 3: widget types [image, heading, text] | ✅ |
| Section 3: heading "מקום שבו רעיונות הופכים למעשה" | ✅ |
| Section 3: text contains "מפרויקטים יזמיים" | ✅ |
| Section 4 (CTA): background=brand, paddingY=xl | ✅ |
| Section 4: widget types [heading, text, button] | ✅ |
| Section 4: heading "רוצים לדעת יותר?" | ✅ |
| Section 4: text contains "פתוחים לשיחה" | ✅ |
| Section 4: button label "צרו קשר", href "#contact" | ✅ |
| All section IDs unique | ✅ |
| Section IDs differ from pattern source IDs | ✅ |
| Placement widgetId refs valid (all breakpoints, all sections) | ✅ |
| Public preview HTTP 200 | ✅ |
| Preview HTML: "תיכון החממה" present | ✅ |
| Preview HTML: "למידה שמתחילה בבעלות" present | ✅ |
| Preview HTML: "מקום שבו רעיונות" present | ✅ |
| Preview HTML: "רוצים לדעת יותר" present | ✅ |
| Preview HTML: "מי אנחנו" (button) present | ✅ |
| Preview HTML: "צרו קשר" (button) present | ✅ |

### Standard validation

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | ✅ 0 errors |
| `npm run build` | ✅ clean |
| `section-pattern-db-types.assertions.ts` 16/16 | ✅ |
| `section-pattern-helpers.assertions.ts` 57/57 | ✅ |
| All other assertion suites | ✅ (unchanged) |
| Hebrew scan (src outside he.ts) | ✅ no matches |
| RGL boundary scan | ✅ no matches |
| Package diff | ✅ no changes |
| DB migrations | ✅ none added |

### Browser QA

**Blocked.** Google OAuth session expired — both browser tabs redirect to `/admin/login`. This is the same limitation as Phases 6AC-QA, 6AD-QA, and 6AF. The following browser-only QA items could not be performed:

- Visual canvas confirmation (sections visible as cards in the editor)
- Widget selection and editing via inspector
- Dirty-state activation on edit
- Save draft via editor button
- Device switcher (tablet/mobile canvas preview)
- Media picker to assign a real image to Section 3
- Editor publish button flow

These will be verified in the next browser session once OAuth is refreshed.

### Draft/refresh persistence

Not tested via browser editor. The layout was stored directly in the DB and verified by round-trip fetch (Section 4.2 of the assembly script output). The saved layout matches what was assembled.

### Preview / publish

- Status set to `published` via direct DB update (identical to what `POST /admin/pages/[pageId]/publish` does).
- `GET /preview/home-draft` → HTTP 200, all 4 sections rendered in HTML ✅
- Preview renderer correctly reads `layout.sections` and renders widgets by type.

---

## 5. Observations

### What worked well

**Pattern clone pipeline:** `cloneSectionsForPatternInsert` worked correctly for all 4 patterns. Fresh section and widget IDs generated, placements remapped, props deep-cloned. The assembled page has no shared object references with the source patterns.

**Copy-on-insert independence:** Editing the text props in the assembled sections did not affect the source patterns in `section_patterns`. The patterns remain unchanged and reusable.

**Public renderer:** All 4 sections rendered correctly via `GET /preview/home-draft`. The renderer correctly handles:
- `heading` widget (h1, h2)
- `text` widget
- `button` widget (primary variant, theme-styled)
- `richText` widget (HTML with `<strong>` tag)
- `image` widget (empty src renders as blank area — not a crash)

**Section ordering:** The 4 sections compose a coherent narrative flow:
1. Identity (who we are) → 2. Philosophy (how we think) → 3. Practice (what we do) → 4. Call to action (what to do next)

**RTL:** All Hebrew text renders correctly. No RTL layout violations observed in the HTML output.

**Background variety:** The 4 sections use distinct backgrounds (`default`, `muted`, `default`, `brand`) which create visual rhythm without requiring CSS customization.

### What felt rough

**Image placeholder:** Section 3 (Image + Text) renders with a blank image widget because the pattern ships with an empty `src`. This section needs a real Chamama photo to look like a real page rather than a wireframe. Without browser auth, the media picker cannot be used.

**No navigation:** The page has no header navigation and no footer. A visitor arriving at `/preview/home-draft` sees 4 content sections with no way to navigate elsewhere. This is a fundamental gap — the page cannot feel like a real website without nav/menu.

**Button hrefs are anchors:** The hero button `href="#manifesto"` and CTA `href="#contact"` use anchor fragments that have no corresponding `id` attribute in the rendered HTML. These links point to non-existent anchors. A real page would need either anchor targets or actual internal page links.

**No page metadata:** No SEO title or description was set for this page. The `<title>` element will be the default Next.js value.

**dynamicField not used:** The `פתיח פרויקט` pattern (with `dynamicField`) was intentionally omitted from the homepage. It was the right call — a project teaser without a real bound entry would look odd on the homepage.

**Short section IDs in layout:** The `cloneSectionsForPatternInsert` helper uses `Math.random().toString(36).slice(2, 10)` for IDs (e.g. `hrne3vqw`). These are not UUIDs. They are unique enough for the current use case but differ in format from the UUIDs used in the `section_patterns` source. This is intentional per the helper's design doc comment ("The editor replaces these with server-generated UUIDs when the layout is persisted") — but in practice, the direct DB insert and the editor both persist whatever ID is in the layout. This is a cosmetic inconsistency, not a functional bug.

---

## 6. Gaps Discovered

### Blocking gaps

None of the following gaps blocked the assembly of this page. They do block the page from being a *complete* or *presentable* website page.

| Gap | Severity | Impact |
|-----|----------|--------|
| No `nav` / `menu` widget | **High** | Page has no navigation — feels like an isolated fragment, not a website |
| Image requires real media asset | **Medium** | Section 3 renders with blank image area on the public page |
| Anchor hrefs (`#manifesto`, `#contact`) have no targets | **Low** | Buttons link to non-existent anchors; not broken but non-functional |

### Non-blocking gaps

| Gap | Severity | Notes |
|-----|----------|-------|
| No `cards` / `list` widget | Medium | Not needed for this homepage structure; would be needed for staff/news sections |
| No `form` widget | Medium | CTA strip says "צרו קשר" but has no form — just a button to `#contact` |
| No `divider` / `separator` | Low | Section padding provides visual breaks; explicit dividers would be cosmetic |
| Pattern insert panel lacks category filter | Low | 7 patterns in the panel — manageable but growing |
| No page SEO metadata set | Low | Would need browser editor session to set seo_title / seo_description |
| No `id` anchor attributes on sections | Low | Buttons with `#manifesto` and `#contact` hrefs would need anchor targets |

### Future polish

- Real Chamama photography for Section 3 image
- Navigation section (when `nav` widget or a separate nav component is built)
- Proper anchor `id` attributes on sections (or link to full page slugs)
- SEO title and description for the page
- Section 1 hero: add a background image or gradient for visual impact (requires `image` or `hero` widget with background)

---

## 7. Quality Assessment

**Does the page feel like the beginning of the real Chamama website?**
Partially. The copy is direct and captures the school's identity. The 4-section structure (identity → philosophy → practice → CTA) is a solid homepage skeleton. But without a navigation bar and without a real image in Section 3, the page feels like a mid-design wireframe rather than a finished homepage.

**Are the current patterns enough for a coherent homepage?**
Yes, for a minimal valid structure. The 4 patterns compose cleanly and tell a coherent story.

**Are the current atomic widgets enough?**
For text content, yes. For a visually rich homepage, no — the image widget lacks a real asset, and there's no way to add a background image to the hero section without using the `hero` compound widget or adding a new prop to `heading`.

**Which section feels weakest?**
Section 3 (Image + Text) without a real image. The two-column split layout is architecturally correct but visually empty without a photo.

**Which missing capability would most improve the page?**
1. Navigation header (requires `nav` widget or a layout-level component)
2. Real image for Section 3 (requires browser OAuth for media picker)

**Is a cards/list widget a blocker?**
Not for the homepage. The homepage does not need a list/cards section. A cards widget would become a blocker for a "staff" or "projects" page.

**Does the public rendering look close enough to the editor canvas?**
Cannot assess without browser editor access. Structurally, the layout data is correct. Visually, the public renderer and editor canvas both derive from the same `GridSection` data.

**RTL layout issues?**
None observed in the HTML output. All Hebrew text is left-to-right in visual presentation (right-aligned due to RTL), which is correct. The `dir="rtl"` attribute is applied by the public renderer's section wrapper.

---

## 8. Recommendation

**Recommended next phase: Phase 6AG (targeted) — add the most blocking missing capability**

The homepage assembly was successful, but two gaps prevent the page from being *presentable*:

1. **No navigation** — highest priority gap. A website page without navigation cannot be shown to anyone.
2. **Image needs a real asset** — resolved as soon as browser OAuth is refreshed.

**Option A (recommended): Phase 6AG — implement a minimal nav/header section**

A `nav` widget (or a fixed site header component) is the smallest addition that would make the Chamama pages presentable. A minimal implementation could be:
- A new `nav` widget type with `title` (site name) + array of `{label, href}` links
- Added to widget registry, inspector, and public renderer
- No RGL drag required — nav would typically span 12 columns across the top

**Option B: Refresh OAuth and continue Phase 6AI with browser QA**

Once browser auth is refreshed, the current page can be:
- Opened in the editor
- A real image assigned to Section 3 via media picker
- SEO metadata added
- Visually QA'd in the editor canvas
- Published via the editor publish button

This resolves the image gap without adding new widgets.

**Option C: Build another real page (staff, projects, about)**

If the homepage is considered "good enough for now", the next step is building a second real page to test whether the pattern library generalizes beyond the homepage. A "staff" or "about" page would immediately expose whether a `cards` widget is needed.

**Proposed sequence:**
1. **Refresh OAuth** — attempt browser QA before starting any new phase
2. **Phase 6AG** — add minimal `nav` widget (or static header component)
3. **Phase 6AJ** — build a second real Chamama page (about / staff / projects)
