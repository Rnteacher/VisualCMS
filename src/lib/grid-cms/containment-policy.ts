/**
 * containment-policy.ts — pure containment / recursion guard foundation (X7N-A).
 *
 * This module is the SINGLE source of truth for "what may be placed where" with
 * respect to recursion and containment. It is framework-free: no React, no DB,
 * no RGL, no browser APIs. It imports only TYPES from `./schema`, so it can be
 * consumed by pure helpers (e.g. `container-widgets.ts`), the editor, route
 * handlers, the renderer, and assertions without creating an import cycle.
 *
 * ---------------------------------------------------------------------------
 * Terminology (Part A)
 * ---------------------------------------------------------------------------
 *   - Host layout: the page/component/header/footer/hero/cta layout currently
 *     being edited or rendered.
 *   - Widget node: a widget in any layout, top-level OR nested.
 *   - Container widget: a widget that owns nested panel layouts — today `tabs`
 *     and `accordion` (future: slider, modal, mega-menu, card/cards-grid).
 *   - Linked component instance: a `componentInstance` widget that points to a
 *     reusable component / design unit by `componentId`.
 *   - Source component: the `reusable_components` record a componentInstance
 *     links to.
 *   - Containment edge (three kinds):
 *       1. layout → widget                (a section holds a widget)
 *       2. container widget → nested      (panel sections/widgets inside it)
 *       3. componentInstance → source     (a link to another component layout)
 *   - Depth:
 *       - local nested depth   = how deep container panels nest (structural)
 *       - linked component depth = length of a componentInstance → source chain
 *       - combined depth        = both together (not separately capped here)
 *
 * The "guard" has two independent jobs:
 *   (a) decide whether a widget type may be INSERTED in a given context, and
 *   (b) decide whether a componentInstance link is SAFE (no self-reference, no
 *       cycle, within the linked-depth cap).
 *
 * Fail-closed: malformed input (bad graph shape, missing ids) yields a DENY.
 */

import type {
  GridPageLayout,
  GridSection,
  WidgetInstance,
  WidgetType,
} from "./schema";

// ---------------------------------------------------------------------------
// Host kinds / scopes / decisions
// ---------------------------------------------------------------------------

export type ContainmentHostKind =
  | "page"
  | "component"
  | "header"
  | "footer"
  | "hero"
  | "cta";

/**
 * Where a candidate widget would be inserted:
 *   - "top-level"    → directly into the host layout's own sections.
 *   - "nested-panel" → inside a Container Widget panel section (tabs/accordion).
 */
export type ContainmentScope = "top-level" | "nested-panel";

export type ContainmentContext = {
  hostKind: ContainmentHostKind;
  /** Set only when the host layout IS a reusable component (cycle/self checks). */
  hostComponentId?: string;
  scope: ContainmentScope;
  /** Container type when `scope === "nested-panel"` (tabs | accordion). */
  containerType?: WidgetType;
  /** Override the policy linked-depth cap (defaults to the policy value). */
  maxDepth?: number;
  /** Optional stable path for debugging/telemetry. Never affects the decision. */
  targetPath?: string;
};

export type ContainmentDecision = {
  allowed: boolean;
  /** Stable machine code (e.g. "nested_widget_not_allowed", "cycle_detected"). */
  code?: string;
  /** Developer-facing English reason. NOT a UI string. */
  reason?: string;
};

/** A component reference graph: component id → ids it directly references. */
export type ComponentReferenceGraph = Record<string, string[]>;

// ---------------------------------------------------------------------------
// Widget-type classification (policy-local; asserted to match the registry +
// container-widgets in containment-policy.assertions.ts)
// ---------------------------------------------------------------------------

/** Container widgets own nested panel layouts. */
export const CONTAINER_WIDGET_TYPES_POLICY: readonly WidgetType[] = [
  "tabs",
  "accordion",
  "cardsGrid",
  "carousel",
  "frame",
  "formContainer",
] as const;

/** Widgets that link to another layout/source by reference. */
export const LINKED_WIDGET_TYPES: readonly WidgetType[] = [
  "componentInstance",
] as const;

/**
 * Widget types that can carry nested layouts OR links and therefore could, in
 * principle, recurse. The recursion guard pays special attention to these.
 */
export const RECURSIVE_WIDGET_TYPES: readonly WidgetType[] = [
  "tabs",
  "accordion",
  "cardsGrid",
  "carousel",
  "frame",
  "formContainer",
  "componentInstance",
] as const;

/**
 * The ONLY widget types allowed inside a Container Widget nested panel today.
 * This is the single source of truth — `container-widgets.ts` consumes it so the
 * nested palette and this policy can never drift apart. Leaf widgets only: no
 * containers, no links, no dynamic/binding, no legacy compound, no media.
 */
export const NESTED_PANEL_ALLOWED_WIDGET_TYPES: readonly WidgetType[] = [
  "heading",
  "text",
  "richText",
  "image",
  "button",
  "divider",
  "spacer",
  "icon",
] as const;

const NESTED_PANEL_ALLOWED_SET = new Set<WidgetType>(
  NESTED_PANEL_ALLOWED_WIDGET_TYPES,
);

export function isContainerWidgetType(type: string | undefined): boolean {
  return (
    typeof type === "string" &&
    (CONTAINER_WIDGET_TYPES_POLICY as readonly string[]).includes(type)
  );
}

export function isLinkedWidgetType(type: string | undefined): boolean {
  return (
    typeof type === "string" &&
    (LINKED_WIDGET_TYPES as readonly string[]).includes(type)
  );
}

export function isPotentiallyRecursiveWidgetType(
  type: string | undefined,
): boolean {
  return (
    typeof type === "string" &&
    (RECURSIVE_WIDGET_TYPES as readonly string[]).includes(type)
  );
}

// ---------------------------------------------------------------------------
// Policy
// ---------------------------------------------------------------------------

export type ContainmentPolicy = {
  /** Max nodes in a linked componentInstance chain (default 3). */
  maxLinkedDepth: number;
  /** Host kinds where a top-level componentInstance may be inserted. */
  componentInstanceTopLevelHostKinds: readonly ContainmentHostKind[];
  /** Whether nested panels may contain a componentInstance (default false). */
  allowComponentInstanceInNestedPanels: boolean;
  /** Whether nested panels may contain another container widget (default false). */
  allowContainerInNestedPanels: boolean;
  /** Allowed nested-panel widget types. */
  nestedPanelAllowed: ReadonlySet<WidgetType>;
};

export const DEFAULT_MAX_LINKED_DEPTH = 3;

/**
 * Conservative default policy for X7N-A. Current production behavior:
 *   - componentInstance only at PAGE top-level.
 *   - container widgets allowed at top level (per-kind palette still governed
 *     by design-unit profiles — this policy is the recursion gate, not the
 *     palette gate for leaf/container widgets).
 *   - nested panels: leaf widgets only; NO componentInstance, NO nested
 *     containers, NO dynamicField/cards/nav/media/legacy-hero/cta.
 *   - linked component chains capped at 3 nodes deep; cycles denied.
 */
export function getDefaultContainmentPolicy(): ContainmentPolicy {
  return {
    maxLinkedDepth: DEFAULT_MAX_LINKED_DEPTH,
    componentInstanceTopLevelHostKinds: ["page"],
    allowComponentInstanceInNestedPanels: false,
    allowContainerInNestedPanels: false,
    nestedPanelAllowed: NESTED_PANEL_ALLOWED_SET,
  };
}

// ---------------------------------------------------------------------------
// Insertion decisions
// ---------------------------------------------------------------------------

/**
 * Decide whether `widgetType` may be inserted in `context`. Pure; never throws.
 *
 * NOTE: this is the RECURSION/CONTAINMENT gate. Per-kind palette allow-lists for
 * ordinary leaf/container widgets continue to live in the design-unit profiles;
 * this function only enforces the containment-sensitive rules (links + nesting).
 */
export function canInsertWidgetInContext(
  widgetType: WidgetType,
  context: ContainmentContext,
  policy: ContainmentPolicy = getDefaultContainmentPolicy(),
): ContainmentDecision {
  // --- Nested panel scope -------------------------------------------------
  if (context.scope === "nested-panel") {
    if (isLinkedWidgetType(widgetType) && !policy.allowComponentInstanceInNestedPanels) {
      return {
        allowed: false,
        code: "nested_component_instance_disallowed",
        reason: "componentInstance is not allowed inside container panels.",
      };
    }
    if (isContainerWidgetType(widgetType) && !policy.allowContainerInNestedPanels) {
      return {
        allowed: false,
        code: "nested_container_disallowed",
        reason: "A container widget cannot be nested inside a container panel.",
      };
    }
    if (!policy.nestedPanelAllowed.has(widgetType)) {
      return {
        allowed: false,
        code: "nested_widget_not_allowed",
        reason: `Widget type "${widgetType}" is not in the nested-panel allowlist.`,
      };
    }
    return { allowed: true };
  }

  // --- Top-level scope ----------------------------------------------------
  if (isLinkedWidgetType(widgetType)) {
    if (!policy.componentInstanceTopLevelHostKinds.includes(context.hostKind)) {
      return {
        allowed: false,
        code: "linked_not_allowed_in_host",
        reason: `componentInstance cannot be inserted at top level of a "${context.hostKind}" unit.`,
      };
    }
    return { allowed: true };
  }

  // Container + leaf widgets are allowed at top level by the recursion guard
  // (design-unit profiles separately restrict the per-kind palette).
  return { allowed: true };
}

/**
 * Decide whether a `componentInstance` linking to `sourceComponentId` is safe to
 * insert in `context`, given the current component reference `graph`. Pure;
 * fails CLOSED on malformed graphs or missing ids.
 */
export function canInsertComponentInstance(
  sourceComponentId: string | undefined,
  context: ContainmentContext,
  graph: ComponentReferenceGraph,
  policy: ContainmentPolicy = getDefaultContainmentPolicy(),
): ContainmentDecision {
  // First the contextual rule (page-top-level-only by default).
  const base = canInsertWidgetInContext("componentInstance", context, policy);
  if (!base.allowed) return base;

  if (typeof sourceComponentId !== "string" || sourceComponentId.trim() === "") {
    return {
      allowed: false,
      code: "missing_source",
      reason: "componentInstance has no source component id.",
    };
  }
  if (!isValidComponentReferenceGraph(graph)) {
    return {
      allowed: false,
      code: "malformed_graph",
      reason: "Component reference graph is malformed; failing closed.",
    };
  }

  // Self-reference: the host component links to itself, or the source links to
  // itself directly.
  if (context.hostComponentId && context.hostComponentId === sourceComponentId) {
    return { allowed: false, code: "self_reference", reason: "Component references itself." };
  }
  if (detectSelfReference(sourceComponentId, graph)) {
    return { allowed: false, code: "self_reference", reason: "Source component references itself." };
  }

  // Build the effective graph including the new edge when the host is itself a
  // component (so host → source → … cycles are caught). For a page host there is
  // no component node, so the source subgraph is validated as-is.
  let effective = graph;
  let root = sourceComponentId;
  if (context.hostComponentId) {
    effective = {
      ...graph,
      [context.hostComponentId]: [
        ...(graph[context.hostComponentId] ?? []),
        sourceComponentId,
      ],
    };
    root = context.hostComponentId;
  }

  if (detectCycleFrom(root, effective)) {
    return { allowed: false, code: "cycle_detected", reason: "Insertion would create a reference cycle." };
  }

  const maxDepth = context.maxDepth ?? policy.maxLinkedDepth;
  const depth = computeContainmentDepth(root, effective);
  if (depth > maxDepth) {
    return {
      allowed: false,
      code: "depth_exceeded",
      reason: `Linked component chain depth ${depth} exceeds the cap of ${maxDepth}.`,
    };
  }

  return { allowed: true };
}

// ---------------------------------------------------------------------------
// Graph primitives (pure)
// ---------------------------------------------------------------------------

/** A graph is valid iff it is a plain object of string → string[]. */
export function isValidComponentReferenceGraph(
  graph: unknown,
): graph is ComponentReferenceGraph {
  if (typeof graph !== "object" || graph === null || Array.isArray(graph)) {
    return false;
  }
  for (const value of Object.values(graph as Record<string, unknown>)) {
    if (!Array.isArray(value)) return false;
    if (!value.every((v) => typeof v === "string")) return false;
  }
  return true;
}

/** Direct self-reference: `id` lists itself among its references. */
export function detectSelfReference(
  id: string,
  graph: ComponentReferenceGraph,
): boolean {
  return Array.isArray(graph[id]) && graph[id].includes(id);
}

/** True if any cycle is reachable starting from `start`. */
export function detectCycleFrom(
  start: string,
  graph: ComponentReferenceGraph,
): boolean {
  const stack = new Set<string>();
  const visited = new Set<string>();
  function dfs(node: string): boolean {
    if (stack.has(node)) return true;
    if (visited.has(node)) return false;
    stack.add(node);
    for (const next of graph[node] ?? []) {
      if (dfs(next)) return true;
    }
    stack.delete(node);
    visited.add(node);
    return false;
  }
  return dfs(start);
}

/** True if the graph contains ANY cycle. */
export function detectCycle(graph: ComponentReferenceGraph): boolean {
  if (!isValidComponentReferenceGraph(graph)) return false;
  return Object.keys(graph).some((node) => detectCycleFrom(node, graph));
}

/**
 * Number of nodes in the LONGEST simple linked chain starting at `start`
 * (the start node counts as 1). Returns `Infinity` if a cycle is encountered on
 * the path. A leaf (no refs) has depth 1; A→B has depth 2; A→B→C has depth 3.
 */
export function computeContainmentDepth(
  start: string,
  graph: ComponentReferenceGraph,
  _stack: Set<string> = new Set(),
): number {
  if (_stack.has(start)) return Infinity;
  const refs = graph[start];
  if (!Array.isArray(refs) || refs.length === 0) return 1;
  _stack.add(start);
  let max = 0;
  for (const ref of refs) {
    const d = computeContainmentDepth(ref, graph, _stack);
    if (d === Infinity) {
      _stack.delete(start);
      return Infinity;
    }
    if (d > max) max = d;
  }
  _stack.delete(start);
  return 1 + max;
}

/**
 * Whole-graph validation: deny on malformed input, any cycle, or any root whose
 * linked chain exceeds the depth cap. Pure; fails closed.
 */
export function validateContainmentGraph(
  graph: ComponentReferenceGraph,
  policy: ContainmentPolicy = getDefaultContainmentPolicy(),
): ContainmentDecision {
  if (!isValidComponentReferenceGraph(graph)) {
    return { allowed: false, code: "malformed_graph", reason: "Graph is not string → string[]." };
  }
  if (detectCycle(graph)) {
    return { allowed: false, code: "cycle_detected", reason: "Graph contains a reference cycle." };
  }
  for (const root of Object.keys(graph)) {
    const depth = computeContainmentDepth(root, graph);
    if (depth > policy.maxLinkedDepth) {
      return {
        allowed: false,
        code: "depth_exceeded",
        reason: `Chain from "${root}" has depth ${depth} > ${policy.maxLinkedDepth}.`,
      };
    }
  }
  return { allowed: true };
}

// ---------------------------------------------------------------------------
// Graph extraction from layouts (Part D) — pure, deterministic, never throws
// ---------------------------------------------------------------------------

export type ContainmentEdge = {
  /** Stable, debuggable path, e.g.
   *  `section:<id>/widget:<id>` or
   *  `section:<id>/widget:<tabs>/panel:<pid>/section:<sid>/widget:<nwid>`. */
  path: string;
  widgetType: WidgetType;
  scope: ContainmentScope;
  /** Present only for componentInstance widgets (the linked source id). */
  componentId?: string;
};

/** Defensive cap on nested traversal so pathological data can never loop. */
const MAX_EXTRACTION_DEPTH = 8;

function collectFromSection(
  section: unknown,
  prefix: string,
  scope: ContainmentScope,
  depth: number,
  out: ContainmentEdge[],
): void {
  if (typeof section !== "object" || section === null) return;
  const sec = section as Partial<GridSection>;
  const sid = typeof sec.id === "string" ? sec.id : "?";
  const widgets = Array.isArray(sec.widgets) ? sec.widgets : [];

  for (const raw of widgets) {
    if (typeof raw !== "object" || raw === null) continue;
    const widget = raw as WidgetInstance;
    const wid = typeof widget.id === "string" ? widget.id : "?";
    const wtype = widget.type as WidgetType;
    const path = `${prefix}section:${sid}/widget:${wid}`;

    let componentId: string | undefined;
    if (wtype === "componentInstance") {
      const cid = (widget.props as { componentId?: unknown } | undefined)?.componentId;
      if (typeof cid === "string" && cid.trim()) componentId = cid;
    }

    out.push({ path, widgetType: wtype, scope, ...(componentId ? { componentId } : {}) });

    // Descend into tabs/accordion container panels (one structural level per
    // call), capped.
    if (
      (wtype === "tabs" ||
        wtype === "accordion" ||
        wtype === "carousel" ||
        wtype === "frame") &&
      depth < MAX_EXTRACTION_DEPTH
    ) {
      const panels = (widget.props as { panels?: unknown } | undefined)?.panels;
      const panelArr = Array.isArray(panels) ? panels : [];
      for (const panel of panelArr) {
        if (typeof panel !== "object" || panel === null) continue;
        const pid = typeof (panel as { id?: unknown }).id === "string"
          ? (panel as { id: string }).id
          : "?";
        const psections = (panel as { sections?: unknown }).sections;
        const psectionArr = Array.isArray(psections) ? psections : [];
        for (const ps of psectionArr) {
          collectFromSection(ps, `${path}/panel:${pid}/`, "nested-panel", depth + 1, out);
        }
      }
    }

    // Descend into CardsGrid card sections. Cards are local slots, not linked
    // Card design units, but they are still nested container content.
    if (wtype === "cardsGrid" && depth < MAX_EXTRACTION_DEPTH) {
      const cards = (widget.props as { cards?: unknown } | undefined)?.cards;
      const cardArr = Array.isArray(cards) ? cards : [];
      for (const card of cardArr) {
        if (typeof card !== "object" || card === null) continue;
        const cid =
          typeof (card as { id?: unknown }).id === "string"
            ? (card as { id: string }).id
            : "?";
        const csections = (card as { sections?: unknown }).sections;
        const csectionArr = Array.isArray(csections) ? csections : [];
        for (const cs of csectionArr) {
          collectFromSection(
            cs,
            `${path}/card:${cid}/`,
            "nested-panel",
            depth + 1,
            out,
          );
        }
      }
    }
  }
}

/** Collect containment edges from an array of sections. Pure; never throws. */
export function collectContainmentEdgesFromSections(
  sections: unknown,
): ContainmentEdge[] {
  const out: ContainmentEdge[] = [];
  const arr = Array.isArray(sections) ? sections : [];
  for (const section of arr) collectFromSection(section, "", "top-level", 0, out);
  return out;
}

/**
 * Collect containment edges from a layout. Accepts either a full page layout
 * (`{ sections }`) or a bare `GridSection[]` (a reusable component's
 * `layout_json`). Pure; never throws.
 */
export function collectContainmentEdgesFromLayout(
  layout: unknown,
): ContainmentEdge[] {
  return collectContainmentEdgesFromSections(sectionsOf(layout));
}

/**
 * Convenience: distinct componentInstance source ids referenced anywhere in the
 * given sections (top-level OR nested). Useful for building a
 * `ComponentReferenceGraph` from resolved reusable-component layouts.
 */
export function collectComponentInstanceIdsFromSections(
  sections: unknown,
): string[] {
  const ids = new Set<string>();
  for (const edge of collectContainmentEdgesFromSections(sections)) {
    if (edge.componentId) ids.add(edge.componentId);
  }
  return Array.from(ids);
}

/**
 * Edges that the default policy DISALLOWS in their current position — handy for
 * validation/telemetry (e.g. detecting an illegal nested componentInstance that
 * somehow reached persisted data). Pure.
 */
export function findDisallowedContainmentEdges(
  layout: unknown,
  hostKind: ContainmentHostKind,
  policy: ContainmentPolicy = getDefaultContainmentPolicy(),
): ContainmentEdge[] {
  return collectContainmentEdgesFromLayout(layout).filter((edge) => {
    const decision = canInsertWidgetInContext(
      edge.widgetType,
      { hostKind, scope: edge.scope, targetPath: edge.path },
      policy,
    );
    return !decision.allowed;
  });
}

// ---------------------------------------------------------------------------
// X7N-E — reusable component reference graph + linked-Card insertion validation
// ---------------------------------------------------------------------------
//
// The CardsGrid linked-Card slot is the ONE place where a layout may reference
// another reusable component from inside a container. It is NOT a generic
// `componentInstance` widget — it is a controlled `cardsGrid.cards[].componentId`
// reference. The helpers below build a component → referenced-component graph
// (including both ordinary componentInstance references and CardsGrid linked
// Card references) and validate a candidate insertion against it for cycles and
// depth. They are pure: no React, no DB.

/** Returns the section array of a layout (GridSection[] or { sections }). */
function sectionsOf(layout: unknown): unknown[] {
  if (Array.isArray(layout)) return layout;
  if (typeof layout === "object" && layout !== null) {
    const s = (layout as { sections?: unknown }).sections;
    if (Array.isArray(s)) return s;
  }
  return [];
}

function collectReferenceIdsFromSection(
  section: unknown,
  depth: number,
  out: Set<string>,
): void {
  if (typeof section !== "object" || section === null) return;
  const widgets = (section as { widgets?: unknown }).widgets;
  if (!Array.isArray(widgets)) return;

  for (const raw of widgets) {
    if (typeof raw !== "object" || raw === null) continue;
    const widget = raw as WidgetInstance;
    const wtype = widget.type as WidgetType;
    const props = widget.props as Record<string, unknown> | undefined;

    if (wtype === "componentInstance") {
      const cid = props?.componentId;
      if (typeof cid === "string" && cid.trim()) out.add(cid.trim());
      continue;
    }

    if (
      (wtype === "tabs" ||
        wtype === "accordion" ||
        wtype === "carousel" ||
        wtype === "frame") &&
      depth < MAX_EXTRACTION_DEPTH
    ) {
      const panels = Array.isArray(props?.panels) ? (props!.panels as unknown[]) : [];
      for (const panel of panels) {
        const psections = (panel as { sections?: unknown })?.sections;
        if (Array.isArray(psections)) {
          for (const ps of psections) collectReferenceIdsFromSection(ps, depth + 1, out);
        }
      }
      continue;
    }

    if (wtype === "cardsGrid" && depth < MAX_EXTRACTION_DEPTH) {
      const cards = Array.isArray(props?.cards) ? (props!.cards as unknown[]) : [];
      for (const card of cards) {
        if (typeof card !== "object" || card === null) continue;
        const mode = (card as { mode?: unknown }).mode;
        const cid = (card as { componentId?: unknown }).componentId;
        if (mode === "linkedCard" && typeof cid === "string" && cid.trim()) {
          out.add(cid.trim());
        }
        // Local card sections are traversed too (future-safe; they should never
        // legally hold a componentInstance, but a smuggled one is still recorded
        // for the graph so cycle/depth checks fail closed).
        const csections = (card as { sections?: unknown }).sections;
        if (Array.isArray(csections)) {
          for (const cs of csections) collectReferenceIdsFromSection(cs, depth + 1, out);
        }
      }
    }
  }
}

/**
 * Distinct reusable-component ids referenced anywhere in `sections` — via
 * ordinary `componentInstance` widgets (top-level or nested) AND via CardsGrid
 * linked Card slots. Deterministic; never throws.
 */
export function collectReusableComponentReferenceIdsFromSections(
  sections: unknown,
): string[] {
  const out = new Set<string>();
  for (const section of sectionsOf(sections)) {
    collectReferenceIdsFromSection(section, 0, out);
  }
  return Array.from(out);
}

/** Same as above but accepts a full page layout (`{ sections }`). */
export function collectReusableComponentReferenceIdsFromLayout(
  layout: unknown,
): string[] {
  return collectReusableComponentReferenceIdsFromSections(sectionsOf(layout));
}

export type ComponentLayoutInput = {
  id: string;
  /** Source layout: a GridSection[] or a `{ sections }` object. */
  layout: unknown;
};

/**
 * Builds a `ComponentReferenceGraph` (source id → referenced ids) from a set of
 * reusable component source layouts. Deterministic and fail-closed: malformed
 * entries simply contribute an empty edge list. Includes both componentInstance
 * and CardsGrid linked-Card references.
 */
export function buildComponentReferenceGraph(
  components: readonly ComponentLayoutInput[],
): ComponentReferenceGraph {
  const graph: ComponentReferenceGraph = {};
  if (!Array.isArray(components)) return graph;
  for (const entry of components) {
    if (typeof entry !== "object" || entry === null) continue;
    const id = typeof entry.id === "string" ? entry.id.trim() : "";
    if (!id) continue;
    graph[id] = collectReusableComponentReferenceIdsFromLayout(entry.layout);
  }
  return graph;
}

/**
 * Edges inside a Card SOURCE layout that the platform forbids: a Card source may
 * never contain a `componentInstance` or a `cardsGrid` (no Card→Card nesting, no
 * generic linked component inside a Card). Pure; returns the offending edges.
 */
export function findDisallowedCardSourceEdges(layout: unknown): ContainmentEdge[] {
  return collectContainmentEdgesFromLayout(layout).filter(
    (edge) => edge.widgetType === "componentInstance" || edge.widgetType === "cardsGrid",
  );
}

/**
 * Validates inserting a linked Card (`candidateComponentId`) into a host's
 * CardsGrid, given the current component reference `graph`.
 *
 * Fails CLOSED for: missing candidate, malformed graph, self-reference, any
 * reference cycle, or a linked chain that exceeds the depth cap. When the host
 * layout is itself a reusable component (`hostComponentId` set), the new
 * host→candidate edge is included so host-rooted cycles are caught. For a page
 * host, the candidate's own subgraph is validated.
 *
 * This does NOT enforce the page-top-level-only `componentInstance` rule — a
 * linked Card is a controlled CardsGrid card reference, not a generic
 * componentInstance widget, so the widget-context gate does not apply.
 */
export function validateComponentGraphForInsertion(args: {
  hostComponentId?: string;
  candidateComponentId: string;
  graph: ComponentReferenceGraph;
  maxDepth?: number;
  policy?: ContainmentPolicy;
}): ContainmentDecision {
  const policy = args.policy ?? getDefaultContainmentPolicy();
  const candidate =
    typeof args.candidateComponentId === "string"
      ? args.candidateComponentId.trim()
      : "";

  if (!candidate) {
    return { allowed: false, code: "missing_source", reason: "No candidate Card source id." };
  }
  if (!isValidComponentReferenceGraph(args.graph)) {
    return { allowed: false, code: "malformed_graph", reason: "Reference graph is malformed; failing closed." };
  }

  const host = args.hostComponentId?.trim();
  if (host && host === candidate) {
    return { allowed: false, code: "self_reference", reason: "Card source references itself." };
  }
  if (detectSelfReference(candidate, args.graph)) {
    return { allowed: false, code: "self_reference", reason: "Candidate Card source references itself." };
  }

  let effective = args.graph;
  let root = candidate;
  if (host) {
    effective = {
      ...args.graph,
      [host]: [...(args.graph[host] ?? []), candidate],
    };
    root = host;
  }

  if (detectCycleFrom(root, effective)) {
    return { allowed: false, code: "cycle_detected", reason: "Insertion would create a reference cycle." };
  }

  const maxDepth = args.maxDepth ?? policy.maxLinkedDepth;
  const depth = computeContainmentDepth(root, effective);
  if (depth > maxDepth) {
    return {
      allowed: false,
      code: "depth_exceeded",
      reason: `Linked chain depth ${depth} exceeds the cap of ${maxDepth}.`,
    };
  }

  return { allowed: true };
}
