# Phase 6AE — Section Patterns: Next Direction Decision

**Date:** 2026-05-29
**Status:** Decision recorded — Option B selected
**Scope:** Docs-only. No application code changed.

---

## 1. Context

Phase 6AB–6AD delivered the full section-pattern foundation:

- **6AB** — DB table (`section_patterns`), pure types/mappers, `cloneSectionsForPatternInsert` helper
- **6AC** — "Save as Pattern" form in the right inspector (one section → pattern)
- **6AD** — "Insert Pattern" panel in the left sidebar (copy-on-insert, fresh IDs, marks layout dirty)

The infrastructure is now feature-complete for the MVP copy-on-insert workflow. The question is what to build next.

---

## 2. Decision Context

The CMS was always intended to serve a real school website (Chamama). The visual editor, widget registry, content engine, and section-pattern tooling exist to support that site — not as an end in themselves.

At this point the system can:
- Create pages, draft/publish/archive
- Add atomic widgets (heading, text, button, richText, image, dynamicField) to a section grid
- Bind widget props to content-type field values
- Save, reload, and publish layouts
- Save a section as a reusable pattern and insert copies of it into pages

What the system currently lacks:
- Any real Chamama content or pages
- Real patterns that reflect actual site sections (hero area, staff cards, announcement blocks, etc.)
- Validation of the editor UX and widget capabilities against real content requirements

---

## 3. Options Considered

### Option A — Pattern Management Polish

**What it means:** Build rename, archive, reorder, and category-filter UI for saved patterns before adding real content.

**Work involved:**
- `PATCH /admin/section-patterns/[patternId]` route — rename, re-categorize, change description
- `POST /admin/section-patterns/[patternId]/archive` route — soft-delete
- Pattern management screen (`/admin/section-patterns`) — list, rename inline, archive button
- Drag-to-reorder (`sort_order` column already in DB)
- Category filter in the Insert panel

**Advantages:**
- Keeps the pattern infrastructure clean and well-rounded
- Easier to reason about patterns once the library is curated

**Disadvantages:**
- Zero real content value — no Chamama section is created by this work
- The pattern library is empty; managing zero patterns adds no value
- Premature: it is unknown which categories or sort orders matter without actual patterns
- Blocks real site progress with tooling polish

**Verdict:** Premature. Build real patterns first; management UI follows once the library is non-empty.

---

### Option B — Build First Real Chamama Section Patterns ✅ Recommended

**What it means:** Use the current visual editor and atomic widget palette to build the first real Chamama site sections as saved section patterns.

**Work involved:**
- Open the editor on a scratch or staging page
- Build 3–5 representative Chamama sections using the atomic widget grid:
  - School hero (heading + subheading + button, dynamic-bindable)
  - Staff/team card row (heading + text + image)
  - Announcement/notice block (heading + richText)
  - Navigation footer strip (button row)
  - Dynamic content listing stub (heading + dynamicField)
- Save each as a named section pattern via the Phase 6AC "Save as Pattern" form
- Document the patterns in a seed file or comment for reproducibility
- Identify any capability gaps discovered during authoring (missing widget types, layout constraints, RTL issues, etc.)

**Advantages:**
- Produces real value: actual usable Chamama site sections
- Immediately tests the full editor UX against real content requirements
- Reveals capability gaps (missing widget types, constraint limits, RTL behavior) that pure tooling work would miss
- Populated pattern library makes Phase 6AE management features meaningful when built
- Aligns the CMS engine roadmap with actual site delivery

**Disadvantages:**
- Requires a browser session with the editor (Google OAuth)
- Reveals friction points in the editor UX — these become actionable bugfixes rather than hypothetical ones
- May expose missing widget capabilities (e.g. no `list` widget, no `divider`) that require Phase 6AF work

**Verdict:** ✅ **Best next step.** Maximum value: proves the engine works for its real purpose, produces shippable content building blocks, reveals gaps in the widget registry, and populates the pattern library before adding management UI.

---

### Option C — Pause CMS Engine, Use Current Capabilities on Real Site Pages

**What it means:** Stop developing the CMS engine and instead publish actual Chamama pages using only the current widget set and editor.

**Work involved:**
- Create real Chamama pages in the admin (`/admin/pages/create`)
- Build page layouts from scratch in the visual editor using existing widgets
- Publish pages and verify public rendering at real slugs
- Accept current limitations (no `list` widget, no navigation, no form widget) without fixing them

**Advantages:**
- Produces the most visible output: actual public-facing school web pages
- Forces a reality check on what is truly needed vs. what is nice-to-have
- Demonstrates the end-to-end CMS flow to stakeholders

**Disadvantages:**
- Site will be incomplete without a navigation widget, list/cards widget, and form widget — currently missing
- Publishing placeholder pages can create a poor first impression
- Without section patterns for common layouts, page creation is manual and repetitive
- Option B produces most of the same benefit (real sections, real content) with more flexibility (patterns reusable, not locked to one page)

**Verdict:** Valuable eventually, but premature before Option B. The site will be better served by Option B first (build reusable patterns) followed by Option C (assemble real pages from those patterns).

---

## 4. Recommendation

**Choose Option B first: build first real Chamama section patterns.**

Rationale:
1. The CMS engine is feature-stable. The section-pattern pipeline (save → insert → publish) is complete and tested. The next investment should produce real content value, not more tooling.
2. Option B populates the pattern library, discovers widget capability gaps, and validates the editor UX — all with a single authoring session.
3. Option A (management UI) is only worth building once there are patterns to manage. That condition is met after Option B.
4. Option C (full site pages) is the natural follow-on once representative patterns exist — assembling pages from patterns is faster and more consistent than building from scratch.

**Sequence:**
1. **Phase 6AF** — Build first real Chamama section patterns (Option B)
2. **Phase 6AG** — Address capability gaps found in 6AF (missing widget types, if any)
3. **Phase 6AH** — Pattern management UI (Option A), once library is populated
4. **Phase 6AI** — Assemble and publish first real Chamama pages (Option C)

---

## 5. Scope Constraints for Phase 6AF

The following are explicitly OUT OF SCOPE for Phase 6AF:

- New widget types (do not add `list`, `divider`, `nav`, or any other new type)
- Widget schema changes
- New DB migrations
- New packages
- New routes
- Public renderer changes
- Pattern management UI (rename, archive, reorder)
- Page management beyond what already exists

In scope:
- Editor sessions (browser) to build sections using existing atomic widgets
- "Save as Pattern" form (already built in Phase 6AC) for each completed section
- A short `docs/chamama-section-patterns-seed.md` documenting the patterns created (names, categories, widget composition) for reproducibility

---

## 6. Widget Capability Assessment

Before Phase 6AF, the current widget palette covers:

| Widget | Available | Good for |
|--------|-----------|----------|
| `heading` | ✅ | Section titles, page titles |
| `text` | ✅ | Short body copy, captions |
| `richText` | ✅ | Multi-paragraph content, formatted descriptions |
| `button` | ✅ | CTAs, links |
| `image` | ✅ | Photos, logos, illustrations |
| `dynamicField` | ✅ | Content-type-bound text values |
| `hero` (compound) | ✅ (temp) | Full hero sections until atomic replacement |
| `cta` (compound) | ✅ (temp) | Call-to-action sections until atomic replacement |

Likely gaps to discover in Phase 6AF:
- No `list` or `cards` widget — grid of items (e.g. staff, news) not representable
- No `divider` widget — horizontal rules must be done via section padding
- No `nav` or `menu` widget — navigation sections impossible
- No `form` widget — contact/enrollment forms impossible

These gaps should be documented in Phase 6AF output but NOT fixed in 6AF. They become the Phase 6AG backlog.

---

## 7. Success Criteria for Phase 6AF

Phase 6AF is complete when:

1. At least 3 named section patterns exist in the local `section_patterns` table, covering real Chamama content use cases.
2. Each pattern was built in the visual editor using existing atomic widgets.
3. Each pattern was saved via the Phase 6AC "Save as Pattern" form (name, category, description).
4. At least one pattern was inserted into a page via the Phase 6AD "Insert Pattern" panel, confirming the end-to-end save→insert flow works against real content.
5. A `docs/chamama-section-patterns-seed.md` document lists the created patterns (name, category, widget composition, purpose) for reproducibility.
6. Any capability gaps found during authoring are documented in the seed doc's "Gaps Found" section.

---

## 8. Risks

| Risk | Likelihood | Mitigation |
|------|-----------|-----------|
| Google OAuth session unavailable for browser QA | Medium | Auth can be refreshed; QA patterns can be verified via `supabase db query` as fallback |
| Atomic widget set insufficient for real Chamama sections | Medium | Documented in the gaps section; Phase 6AG follows |
| RTL layout issues discovered during real content authoring | Low–Medium | RGL canvas is already RTL-aware; issues become specific actionable bugs |
| Pattern category taxonomy unclear without real content | Low | Use: `hero`, `content`, `staff`, `cta`, `footer` — refine post-authoring |

---

## 9. Dependencies

Phase 6AF requires:
- Local Supabase running with `section_patterns` table (confirmed present from Phase 6AC-QA)
- Google OAuth session (required for visual editor at `/admin/pages/[pageId]/editor`)
- At least one page exists in the local DB (can be created via `/admin/pages`)

No new code dependencies. No DB migrations required.

---

## 10. Alignment with Product Goals

The product goal is a modern visual CMS for a school. That means:

- **Real content is the product**, not CMS engine features
- The CMS engine enables content creation; it is not the deliverable
- Adding more tooling before proving it works on real content inverts this priority

Option B directly advances the product goal. Options A and C each have their place but are better sequenced after B.

---

## 11. Decision Summary

| | Option A | Option B | Option C |
|--|---------|---------|---------|
| Real content value | None | High | Highest |
| Validates widget registry | No | Yes | Yes |
| Validates editor UX | No | Yes | Yes |
| Populates pattern library | No | Yes | Via pages |
| Ready to build now | Yes | Yes | Partially |
| **Recommended order** | 3rd | **1st ✅** | 2nd |

**Recommendation: Phase 6AF = Option B. Build first real Chamama section patterns.**
