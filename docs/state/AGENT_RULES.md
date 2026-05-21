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

## 11. Do Not Overbuild

Do not implement school modules, CPT builder, advanced scroll, social posting, or newsletter automation before the core grid builder, renderer, save/load and widget registry are stable.

## 12. PowerShell Compatibility

Commands given to the user must be PowerShell-compatible.

Do not use Bash-only syntax such as:

- `&&`
- `||`
- heredoc `<<`
