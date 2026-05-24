# AGENT_RULES — Grid CMS Platform

These rules are mandatory for all coding agents.

## 1. Read Before Acting

Before making code changes, read:

- `docs/state/PROJECT_STATE.md`
- `docs/state/COLLABORATION_MODEL.md`

For architecture tasks, also read:

- `docs/SYSTEM_SPEC.md`
- `docs/ROADMAP.md`

## 2. Do Not Reset Context

Do not ignore previous architecture decisions. Do not replace the project direction with a generic CMS, generic dashboard, or generic website template.

## 3. Internal Schema First

The canonical layout model must be internal and library-agnostic.

Do not persist raw React Grid Layout objects as the core data model.

Use adapters.

## 4. Public Renderer Separation

The public site renderer must not import editor-only libraries.

Editor dependencies must stay inside admin/editor components.

## 5. Incremental Development

Build small vertical slices.

Prefer:

- schema
- minimal UI
- save/load
- renderer
- validation

Avoid implementing broad future features too early.

## 6. No External CMS Without Approval

Do not add:

- WordPress
- Payload
- Sanity
- Strapi
- Directus
- Prisma
- Puck
- Plasmic

unless explicitly approved.

## 7. Hebrew and RTL

- Preserve UTF-8.
- Avoid mojibake.
- Keep Hebrew strings centralized where possible.
- UI must support RTL from the beginning.
- Do not hard-code Hebrew UI text inside TS/TSX files.
- All fixed Hebrew UI strings must be placed in `src/lib/i18n/he.ts`.
- If adding new UI text, first add a key to the translation object and import it.
- Do not “fix” Hebrew by transliteration or HTML entities unless explicitly required.

## 8. Supabase Safety

- Local Supabase only unless explicitly approved.
- No remote `supabase db push`.
- No destructive migrations without approval.
- No service role key in client code.
- Use RLS where relevant.

## 9. Validation

After meaningful changes, run:

```powershell
npx tsc --noEmit
npm run build
```

If build cannot be run, explain why in `PROJECT_STATE.md`.

## 10. Update State

At the end of a meaningful task, update:

- `docs/state/PROJECT_STATE.md`

Optionally update:

- `docs/state/MODEL_STATE.json`

## Project State Documentation Rules

`PROJECT_STATE.md` must remain concise and current-state focused. Future agents must be able to read it quickly to understand the project's current status.

**Do not append long historical session logs to `PROJECT_STATE.md`.**

After meaningful work, distribute updates across the correct files:

| What changed | Where to write it |
|---|---|
| Current phase, active routes, invariants, next step | `PROJECT_STATE.md` |
| Chronological implementation notes, per-session validation logs, manual test notes | `SESSION_ARCHIVE.md` |
| Recovery procedures, OAuth setup, schema mismatch fixes, local-only commands | `RECOVERY_NOTES.md` |
| Reusable build/scan/validation commands | `VALIDATION_COMMANDS.md` |

Specific rules:

- Do not copy long validation blocks (`npx next typegen`, `npx tsc --noEmit`, `npm run build`, Hebrew scan, RGL scan) into `PROJECT_STATE.md`. Those commands live in `VALIDATION_COMMANDS.md`. Record only the pass/fail result in the archive.
- Do not duplicate the same content across multiple files.
- When adding a session to `SESSION_ARCHIVE.md`, keep it chronological and complete (files created/updated, key decisions, validation result).
- `PROJECT_STATE.md` should remain under ~300 lines. If it grows beyond that, move historical content to `SESSION_ARCHIVE.md`.
- Keep `PROJECT_STATE.md` readable for the next agent arriving cold.

## 11. Do Not Over-polish the UI

The current admin and editor UI is **temporary functional scaffolding**. A major UX/UI redesign is expected later and may be radically different.

Do not treat the current panels, sidebar, inspector, visual hierarchy, or interaction model as final.

The current priority is **functional stability of the CMS engine**:

- page management (create, draft, publish, archive, duplicate)
- visual editor capabilities (drag/resize, breakpoints, widget insertion, section management)
- canonical layout schema correctness
- save/publish/archive/duplicate flows
- public renderer accuracy
- theme system

Rules for agents:

- Do not invest heavily in micro-polishing the current UI unless it directly improves testing or functional usability.
- Do not attempt a large UX redesign without explicit direction from the project owner.
- Keep UI components modular and loosely coupled to business logic so they can be replaced without touching schema, save/load paths, or the public renderer.
- Current priority: correct behavior, stable architecture, passing builds.

## 12. Do Not Overbuild

Do not implement school modules, CPT builder, advanced scroll, social posting, or newsletter automation before the core grid builder, renderer, save/load and widget registry are stable.

## 13. PowerShell Compatibility

Commands given to the user must be PowerShell-compatible.

Do not use Bash-only syntax such as:

- `&&`
- `||`
- heredoc `<<`
