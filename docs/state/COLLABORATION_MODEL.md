# COLLABORATION_MODEL — Work Distribution Between Models

## Purpose

This document defines how to divide work between Claude, Codex, Gemini and smaller/local models.

## General Principle

Use each model for the kind of work it is best suited for. Do not let any model redesign the whole system unless that is the explicit task.

---

## Claude Code

### Best For

- Architecture.
- Large refactors.
- Schema design.
- Complex UI structure.
- Editor architecture.
- Reviewing whether a change fits the long-term system.

### Use Claude For

- Designing the internal grid schema.
- Defining widget registry architecture.
- Splitting editor and renderer concerns.
- Designing CPT and template architecture.
- Reviewing Supabase schema.
- Major UI/editor restructuring.

### Instructions To Claude

Claude must read:

- `docs/state/PROJECT_STATE.md`
- `docs/state/AGENT_RULES.md`
- `docs/SYSTEM_SPEC.md`
- `docs/ROADMAP.md`

Claude must not:

- Replace the architecture with an external CMS.
- Couple public renderer to React Grid Layout.
- Overbuild future modules before MVP.

---

## Codex

### Best For

- Heavy implementation.
- Creating files.
- Wiring components.
- Writing migrations.
- Fixing TypeScript errors.
- Implementing well-specified tasks.

### Use Codex For

- Setting up Next.js foundations.
- Implementing admin shell.
- Implementing grid editor spike.
- Writing adapters.
- Building widget registry.
- Writing Supabase services.
- Running typecheck/build and fixing errors.

### Instructions To Codex

Codex should receive narrow tasks with explicit files and constraints.

Codex must update `PROJECT_STATE.md` after meaningful changes.

---

## Gemini

### Best For

- Alternative review.
- UI polish suggestions.
- Copy/text refinements.
- Small isolated fixes.
- Comparing approaches.
- Finding edge cases in plans.

### Use Gemini For

- Reviewing whether UI is understandable.
- Suggesting widget props.
- Improving admin UX wording.
- Reviewing documentation.
- Small single-file changes.

### Avoid Using Gemini For

- Large architecture changes.
- DB schema redesign without review.
- Broad autonomous implementation.

---

## Small / Local Models

### Best For

- Repetitive transformations.
- Simple copy variants.
- Translating labels.
- Generating seed content.
- Formatting JSON.
- Small component variants.

### Use For

- Widget label lists.
- Form field examples.
- Dummy content.
- Theme preset drafts.
- Documentation cleanup.

### Do Not Use For

- Security-sensitive code.
- Supabase RLS.
- Auth.
- Architecture.
- Migration design.

---

## Recommended Work Rhythm

1. ChatGPT plans the task and writes a precise prompt.
2. Claude handles architecture-heavy design when needed.
3. Codex implements the defined task.
4. Gemini reviews or polishes small parts.
5. User runs build/typecheck.
6. ChatGPT interprets errors and writes the next prompt.
7. Commit after each stable slice.

---

## Commit Strategy

Use small commits:

- `docs: add initial system specification`
- `chore: initialize next app`
- `feat: add admin shell`
- `feat: add grid schema`
- `feat: add grid editor spike`
- `feat: add public grid renderer`
- `feat: add widget registry`

---

## First Implementation Sequence

1. Codex: initialize project foundation.
2. Claude: review and refine architecture skeleton.
3. Codex: implement schema and admin shell.
4. Codex: implement grid editor spike.
5. Claude: review editor/renderer separation.
6. Codex: connect to Supabase local.
7. Gemini: review UI language and usability.

