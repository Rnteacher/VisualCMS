# Chamama Static Site — CMS Product Reference

**Phase:** 6AH (docs-only)
**Date:** 2026-05-31
**Scope:** Product/visual reference record. No application code changed.

---

## 1. Purpose

A separate static Chamama website exists at:

**https://chamama.netlify.app/**

This document records that site as the **long-term visual and product reference target** for the Grid CMS Platform. It is not code to be copied into the CMS, and it is not an implementation to reverse-engineer. It is a benchmark: a concrete picture of what a finished Chamama site should look and feel like, to be used when making capability and priority decisions about the CMS engine.

---

## 2. Product Role

Every time a new widget, pattern, design control, or renderer capability is proposed, the static site should inform whether it belongs in the near-term roadmap. The question to ask is:

> "Does this capability help the CMS eventually recreate the static Chamama site — without hard-coding anything specific to Chamama?"

The static site provides:

- **Visual language** — color palette, typography, spacing, density, Hebrew RTL layout conventions
- **Section structure** — hero, manifesto block, image+text, staff/card listings, CTA strips, footer, nav header
- **Interaction patterns** — scroll behavior, anchor links, nav active-state, any scroll scenes
- **Responsiveness** — how each section adapts from desktop to mobile
- **Content patterns** — how text, images, and data appear in recurring content types (projects, team members, announcements)
- **Overall quality bar** — the level of finish, typographic care, and visual coherence the CMS must be capable of producing

---

## 3. Important Distinction

**The CMS must remain general-purpose.**

Nothing in the CMS engine, schema, widgets, renderer, routes, or DB migrations should be hard-coded for Chamama. The CMS is intended to serve many different sites — other schools, organizations, or future clients — with different structures, colors, fonts, and content models.

The static site is a target *use case*, not a special mode. The goal is: a Chamama site owner should be able to build the equivalent of `chamama.netlify.app` using the CMS's general-purpose visual editor, widget library, section patterns, content engine, and theme/design system — without any Chamama-specific code path in the engine itself.

---

## 4. Migration Principle

When the CMS reaches sufficient capability, migrating the static site to a CMS-managed live site should translate to:

| Static site element | CMS equivalent |
|---------------------|----------------|
| Static HTML sections | Section patterns (reusable, copy-on-insert) |
| Text, headings, buttons | Atomic widgets (heading, text, button, richText) |
| Images and media | Media assets via Drive + image widget |
| Navigation header | `nav` atomic widget (or future global nav system) |
| Footer | Footer widget or section pattern |
| Staff/project cards | Cards/list widget + content entries |
| Contact form | Form widget (not yet built) |
| Color palette | Theme token system (`--cms-color-*`) |
| Typography | Font/typography token system |
| Section backgrounds | Section background settings (brand/muted/dark/default) |
| Anchor links | Section ID / anchor infrastructure (not yet built) |
| Scroll behavior | Animation/interaction support (not yet built) |

Migration should proceed incrementally — section by section — as each required CMS capability matures. The static site need not be retired all at once; it can serve as the live site while the CMS-managed version is built in parallel.

---

## 5. Capability Checklist

The following CMS capabilities are likely required to recreate the static site. Items marked ✅ are already present; items marked 🔲 are not yet built.

### Widgets and Patterns
- ✅ Heading, text, button, richText atomic widgets
- ✅ Image widget
- ✅ `nav` widget (flat link list, RTL-aware, no global system)
- ✅ Section patterns (hero, manifesto, image+text, CTA strip — Chamama seed patterns exist)
- 🔲 Cards / list section (staff, projects, announcements — high priority)
- 🔲 Footer widget or pattern
- 🔲 Form / contact widget
- 🔲 Divider / spacer widget

### Design and Layout Controls
- ✅ Section background settings (default/muted/dark/brand)
- ✅ Section max-width (narrow/normal/wide/full)
- ✅ Section paddingY (none/sm/md/lg/xl)
- ✅ Theme color tokens (primary, secondary, accent, background, surface, text, border, mutedText)
- ✅ Typography tokens (heading/body font family — Hebrew-compatible fonts)
- ✅ Button style and radius tokens
- 🔲 Per-widget typography controls (font-size, weight, line-height overrides)
- 🔲 Responsive controls per widget (hide on mobile, custom column span per breakpoint in inspector)
- 🔲 Section anchor IDs (so `#manifesto`, `#contact` links work)

### Content and Media
- ✅ Media assets via Google Drive (images, sync, upload, thumbnail proxy)
- ✅ Content engine (types, fields, entries, field values, bindings)
- ✅ Published content entries at public single URLs (`/[routeBase]/[entrySlug]`)
- 🔲 Entry listing/archive route (list of all projects, all staff, etc.)
- 🔲 Entry thumbnail/image in card layouts

### Interaction and Motion
- 🔲 Scroll scenes / reveal animations (low priority — may not be needed for MVP migration)
- 🔲 Active-route detection for nav links (not in current `nav` widget by design)
- 🔲 Mobile nav collapse / hamburger (not in current `nav` widget)

---

## 6. How to Use This Reference in Future Phases

When planning a new phase — whether a widget, design control, pattern, or renderer feature — consult the static site to:

1. **Prioritize:** If a capability visibly closes the gap between the CMS and the static site, it moves up. If it has no correspondence in the static site (or in likely future real sites), it moves down.

2. **Scope correctly:** Model each capability generically enough that it works on any site, not only Chamama. Example: the `nav` widget stores links as plain data, not by reading Chamama page slugs. Any site can use it.

3. **Avoid premature specialization:** Do not add section-type-specific rendering modes, hard-coded color palettes, or Chamama-branded copy into the CMS engine. Theme tokens and content entries exist precisely so these things are configurable.

4. **Use it as the visual QA bar:** When previewing a new widget or section pattern, compare the rendered output to the equivalent section on the static site. The visual quality should eventually converge.

---

## 7. Non-Goals

- **Do not import static site code** into the CMS codebase. The static site uses a different tech stack; its HTML/CSS is not the source of truth for widget implementations.
- **Do not make Chamama-specific hacks** in the CMS engine. If something only makes sense for Chamama, it is probably a theme token, section pattern, content entry, or future plugin — not a core engine feature.
- **Do not replace the general CMS architecture** with a static-site generator or Chamama-specific pipeline. The CMS must remain a general-purpose visual editor and content management system.
- **Do not rush migration** before the CMS is ready. The static site is live and serving real visitors. The CMS-managed replacement should only go live when it equals or exceeds the static site's quality, performance, and content completeness.

---

## 8. Near-Term Implication

The existence of this reference does not change the immediate CMS roadmap. The current priority remains building out the CMS engine capabilities incrementally, using the Chamama homepage and section patterns as real-world validation targets.

**Next functional step (as of Phase 6AH):** Phase 6AJ — build the "מי אנחנו" (About) page using existing patterns and the nav widget — or Phase 6AG2 (section anchor infrastructure for `#manifesto` / `#contact` links).

Keep `chamama.netlify.app` open as a reference when designing widgets, patterns, and design controls. Refer back to this document when proposing new phases to confirm they move the CMS closer to being capable of recreating it.
