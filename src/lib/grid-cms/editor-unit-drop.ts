/**
 * editor-unit-drop — pure resolution core for the unified insert flow (Phase L1).
 *
 * A library "design unit" (a published reusable component, or a section pattern)
 * can be dropped onto the page canvas in one of two modes:
 *
 *   - **local** ("copy" 📄): the unit's sections are cloned with fresh ids and
 *     inserted as editable content (via `cloneSectionsForPatternInsert`).
 *   - **global** ("link" 🔗): a sealed `componentInstance` referencing the unit's
 *     source is inserted — gated by the recursion guard
 *     (`canInsertComponentInstance`) so a link can never create a cycle or exceed
 *     the linked-depth cap.
 *
 * This module is the single place those two existing engines meet. It is pure
 * (no React, no Supabase, no `server-only`, no Hebrew, no DOM): the editor's drag
 * handler and the click-to-insert fallback both funnel through `resolveUnitDrop`,
 * and `getUnitDropCapabilities` tells the UI which modes to OFFER for a unit.
 *
 * Fail-closed: an impossible/blocked request returns `{ ok: false, code }`, never
 * a partial mutation.
 */

import type { GridSection } from "./schema";
import {
  cloneSectionsForPatternInsert,
  type SectionPatternIdFactory,
} from "@/lib/content-engine/section-pattern-helpers";
import {
  canInsertComponentInstance,
  type ComponentReferenceGraph,
  type ContainmentHostKind,
  type ContainmentScope,
} from "./containment-policy";
import { isPageLinkedComponentCategory } from "./linked-component-insertion-policy";
import type { DesignUnitSource } from "@/lib/cms/design-unit-mappers";

// ---------------------------------------------------------------------------
// Modes + capabilities
// ---------------------------------------------------------------------------

export type UnitDropMode = "local" | "global";

/** Which insert modes are valid for a given unit (drives which buttons show). */
export type UnitDropCapabilities = {
  /** Clone-on-insert (editable copy). */
  local: boolean;
  /** Insert as a sealed `componentInstance` link. */
  global: boolean;
};

/**
 * Capabilities for a unit, derived from its source + (for components) category:
 *   - pattern   → local only (patterns have no linkable source record).
 *   - component → local always; global only for a page-linkable category
 *     (general/hero/cta — header/footer/card are not page-level links).
 *   - page / unknown → neither (pages are insert destinations, not units).
 */
export function getUnitDropCapabilities(input: {
  source: DesignUnitSource;
  category?: string | null;
}): UnitDropCapabilities {
  if (input.source === "pattern") return { local: true, global: false };
  if (input.source === "component") {
    return { local: true, global: isPageLinkedComponentCategory(input.category) };
  }
  return { local: false, global: false };
}

// ---------------------------------------------------------------------------
// Request / host / result
// ---------------------------------------------------------------------------

export type UnitDropRequest = {
  mode: UnitDropMode;
  source: DesignUnitSource;
  /** Component category (reusable components only) — gates global capability. */
  category?: string | null;
  /** The unit's reusable-component id. Required for a global link. */
  componentId?: string;
  /** Display name carried onto the inserted instance. */
  name?: string;
  /** Resolved source sections to clone. Required for a local copy. */
  documentSections?: GridSection[];
};

export type UnitDropHostContext = {
  hostKind: ContainmentHostKind;
  /** Set only when the host layout IS a reusable component (cycle/self checks). */
  hostComponentId?: string;
  scope: ContainmentScope;
  /** Current component reference graph (for the global recursion check). */
  graph: ComponentReferenceGraph;
  /** Optional linked-depth cap override. */
  maxDepth?: number;
};

export type UnitDropResult =
  | { ok: true; mode: "local"; sections: GridSection[] }
  | { ok: true; mode: "global"; componentId: string; name: string }
  | { ok: false; code: string; reason: string };

/**
 * Resolve a unit drop into a concrete, ready-to-apply mutation:
 *   - local  → freshly-cloned sections (ids remapped; insert-twice safe).
 *   - global → a validated component id + name to attach to a `componentInstance`.
 *
 * Pure; never throws; fails closed. The caller applies the result through the
 * existing insert paths (`onInsertSections` / `onInsertComponent`).
 */
export function resolveUnitDrop(
  req: UnitDropRequest,
  host: UnitDropHostContext,
  idFactory?: SectionPatternIdFactory,
): UnitDropResult {
  const caps = getUnitDropCapabilities({
    source: req.source,
    category: req.category,
  });

  if (req.mode === "local") {
    if (!caps.local) {
      return {
        ok: false,
        code: "local_unavailable",
        reason: `A "${req.source}" unit cannot be inserted as a local copy.`,
      };
    }
    const sections = Array.isArray(req.documentSections)
      ? req.documentSections
      : [];
    if (sections.length === 0) {
      return {
        ok: false,
        code: "missing_document",
        reason: "No source sections to clone for a local copy.",
      };
    }
    return {
      ok: true,
      mode: "local",
      sections: cloneSectionsForPatternInsert(sections, idFactory),
    };
  }

  // --- global ---
  if (!caps.global) {
    return {
      ok: false,
      code: "global_unavailable",
      reason: `A "${req.source}"${req.category ? ` (category "${req.category}")` : ""} unit cannot be inserted as a linked instance.`,
    };
  }
  const componentId =
    typeof req.componentId === "string" ? req.componentId.trim() : "";
  if (!componentId) {
    return {
      ok: false,
      code: "missing_source",
      reason: "No component id for a linked instance.",
    };
  }

  const decision = canInsertComponentInstance(
    componentId,
    {
      hostKind: host.hostKind,
      hostComponentId: host.hostComponentId,
      scope: host.scope,
      maxDepth: host.maxDepth,
    },
    host.graph,
  );
  if (!decision.allowed) {
    return {
      ok: false,
      code: decision.code ?? "blocked",
      reason: decision.reason ?? "Insertion blocked by the containment guard.",
    };
  }

  return {
    ok: true,
    mode: "global",
    componentId,
    name: (req.name ?? "").trim() || componentId,
  };
}
