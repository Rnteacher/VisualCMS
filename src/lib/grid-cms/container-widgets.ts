/**
 * container-widgets.ts — pure helpers for Container Widgets (X7L-B).
 *
 * A Container Widget (today: `tabs`) is one host `WidgetInstance` whose props
 * hold nested panels, each with its own canonical `GridSection[]` layout. These
 * helpers create, normalize, validate, mutate, and deep-clone that nested model.
 *
 * Rules (enforced here, asserted in container-widgets.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - Nested layouts use the canonical schema (`col/row/colSpan/rowSpan`); raw
 *     RGL keys (`x/y/w/h`) are stripped and never produced.
 *   - Only the restricted nested palette is allowed; disallowed types
 *     (componentInstance, tabs, accordion, dynamicField, hero, cta, cards, nav,
 *     …) are dropped/blocked so there is no recursion or unresolved linkage.
 *   - Empty panel lists repair to one panel; titles normalize; ids stay unique.
 *   - Caps: ≤ 8 panels, exactly one section per panel (MVP), ≤ 30 nested widgets.
 *
 * This module intentionally does NOT import editor-utils (editor-utils imports
 * this module for deep-clone on duplicate, so importing back would be a cycle).
 */

import { widgetRegistry } from "./widgets";
import { he } from "@/lib/i18n/he";
import { NESTED_PANEL_ALLOWED_WIDGET_TYPES } from "./containment-policy";
import {
  FORM_FIELD_WIDGET_TYPE,
  generateFormId,
  normalizeFormContainerProps,
  type FormContainerWidgetProps,
} from "./form-v2";
import { deepCloneCardsGridProps } from "./cardsgrid-widgets";
import type { DesignAdvanced, DesignStyle } from "./design-style";
import type {
  AccordionPanel,
  AccordionWidgetProps,
  BreakpointName,
  CarouselWidgetProps,
  ContainerPanel,
  FrameVariant,
  FrameWidgetProps,
  GridSection,
  GridSectionSettings,
  TabsWidgetProps,
  WidgetInstance,
  WidgetPlacement,
  WidgetType,
} from "./schema";

// NOTE: this module deliberately does NOT import `./defaults` — `defaults`
// imports `createDefaultTabsProps` from here for the tabs registry default, so
// importing back would create a cycle. The tiny local factories below mirror
// the canonical defaults (empty section / registry-default leaf widget).

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Widget types that are Container Widgets (own nested panels). */
export const CONTAINER_WIDGET_TYPES = ["tabs", "accordion", "cardsGrid", "carousel", "frame", "formContainer"] as const;

/** Curated Frame skin presets (CSS classes only). */
export const FRAME_VARIANTS = ["subtle", "elevated", "outline", "brutalist", "glass"] as const;
export type ContainerWidgetType = (typeof CONTAINER_WIDGET_TYPES)[number];

/** Accordion open-behavior values. */
export const ACCORDION_BEHAVIORS = ["single", "multiple"] as const;
export type AccordionBehavior = (typeof ACCORDION_BEHAVIORS)[number];

/**
 * Restricted nested palette shared by every Container Widget (X7L-B/C). Leaf
 * widgets only — no containers, no linked components, no dynamic/binding
 * widgets, no legacy compound widgets. This is what prevents recursion before
 * the X7N guard. Tabs and Accordion use the same allowlist.
 */
// Single source of truth lives in `containment-policy.ts` (X7N-A). This local
// alias keeps the nested palette and the central recursion/containment guard
// from ever drifting apart.
const SHARED_NESTED_ALLOWED_WIDGET_TYPES: WidgetType[] = [
  ...NESTED_PANEL_ALLOWED_WIDGET_TYPES,
];

export const MAX_TABS_PANELS = 8;
/** Alias — the same cap applies to every container widget. */
export const MAX_CONTAINER_PANELS = MAX_TABS_PANELS;
export const MAX_NESTED_WIDGETS_PER_CONTAINER = 30;
const DEFAULT_PANEL_COUNT = 2;

const BREAKPOINTS: BreakpointName[] = ["desktop", "tablet", "mobile"];
const BREAKPOINT_COLS: Record<BreakpointName, number> = {
  desktop: 12,
  tablet: 8,
  mobile: 4,
};

const tabsT = he.admin.pages.detail.structuredEditor.widgetEditor.tabs;
const accordionT = he.admin.pages.detail.structuredEditor.widgetEditor.accordion;
const carouselT = he.admin.pages.detail.structuredEditor.widgetEditor.carousel;
const frameT = he.admin.pages.detail.structuredEditor.widgetEditor.frame;

const FRAME_VARIANT_SET = new Set<FrameVariant>(FRAME_VARIANTS);
const DEFAULT_FRAME_VARIANT: FrameVariant = "subtle";

export const CAROUSEL_AUTOPLAY_SECONDS_MIN = 2;
export const CAROUSEL_AUTOPLAY_SECONDS_MAX = 30;
export const CAROUSEL_AUTOPLAY_SECONDS_DEFAULT = 5;

// ---------------------------------------------------------------------------
// Type guards / lookups
// ---------------------------------------------------------------------------

export function isContainerWidgetType(
  type: string | undefined,
): type is ContainerWidgetType {
  return (
    typeof type === "string" &&
    (CONTAINER_WIDGET_TYPES as readonly string[]).includes(type)
  );
}

/** Returns a fresh copy of the allowed nested widget types for a container. */
export function getAllowedNestedWidgetTypes(
  containerType: string,
): WidgetType[] {
  // Form v2: a form container additionally allows the field widget (only place
  // `formField` is insertable — enforced by the containment policy in form-v2.ts).
  if (containerType === "formContainer") {
    return [...SHARED_NESTED_ALLOWED_WIDGET_TYPES, FORM_FIELD_WIDGET_TYPE as WidgetType];
  }
  if (
    containerType === "tabs" ||
    containerType === "accordion" ||
    containerType === "cardsGrid" ||
    containerType === "carousel" ||
    containerType === "frame"
  ) {
    return [...SHARED_NESTED_ALLOWED_WIDGET_TYPES];
  }
  return [];
}

const SHARED_NESTED_ALLOWED_SET = new Set<WidgetType>(
  SHARED_NESTED_ALLOWED_WIDGET_TYPES,
);

function isAllowedNestedType(
  type: string,
  allowed: ReadonlySet<WidgetType>,
): boolean {
  return allowed.has(type as WidgetType);
}

// ---------------------------------------------------------------------------
// ID generation (unique within a process run; random suffix avoids clashes
// between an original and its deep clone)
// ---------------------------------------------------------------------------

let idCounter = 0;
function genId(prefix: string): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

// ---------------------------------------------------------------------------
// Local factories (mirror defaults.ts; kept here to avoid an import cycle)
// ---------------------------------------------------------------------------

const NESTED_SECTION_SETTINGS: GridSectionSettings = {
  maxWidth: "normal",
  background: "default",
  paddingY: "md",
};

function makeSection(): GridSection {
  return {
    id: genId("sec"),
    type: "gridSection",
    settings: { ...NESTED_SECTION_SETTINGS },
    layouts: { desktop: [], tablet: [], mobile: [] },
    widgets: [],
  };
}

function makeWidget(type: WidgetType): WidgetInstance {
  return {
    id: genId("w"),
    type,
    props: { ...widgetRegistry[type].defaultProps },
  } as WidgetInstance;
}

// ---------------------------------------------------------------------------
// Placement helpers (inlined; no editor-utils dependency)
// ---------------------------------------------------------------------------

function clampPlacement(p: WidgetPlacement, cols: number): WidgetPlacement {
  const colSpan = Math.max(1, Math.min(p.colSpan, cols));
  const col = Math.max(1, Math.min(p.col, cols - colSpan + 1));
  return { widgetId: p.widgetId, col, row: Math.max(1, p.row), colSpan, rowSpan: Math.max(1, p.rowSpan) };
}

/** Strips a placement to canonical fields only (drops any raw RGL x/y/w/h). */
function canonicalPlacement(raw: unknown, widgetId: string): WidgetPlacement | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;
  return {
    widgetId,
    col: Math.max(1, Math.round(num(r.col, 1))),
    row: Math.max(1, Math.round(num(r.row, 1))),
    colSpan: Math.max(1, Math.round(num(r.colSpan, 1))),
    rowSpan: Math.max(1, Math.round(num(r.rowSpan, 1))),
  };
}

function nextRow(placements: WidgetPlacement[]): number {
  if (placements.length === 0) return 1;
  return placements.reduce((max, p) => Math.max(max, p.row + p.rowSpan), 1);
}

function registryPlacement(widgetId: string, type: WidgetType): WidgetPlacement {
  const d = widgetRegistry[type].defaultPlacement;
  return { widgetId, col: d.col, row: d.row, colSpan: d.colSpan, rowSpan: d.rowSpan };
}

// ---------------------------------------------------------------------------
// Default panel / props
// ---------------------------------------------------------------------------

/** Creates one default panel: a single section with a starter heading/text/button. */
export function createDefaultContainerPanel(opts?: { title?: string }): ContainerPanel {
  const section = makeSection();
  const heading = makeWidget("heading");
  const text = makeWidget("text");
  const button = makeWidget("button");

  const widgets: WidgetInstance[] = [heading, text, button];
  const place = (widgetId: string, row: number, rowSpan: number, colSpan: number): WidgetPlacement => ({
    widgetId,
    col: 1,
    row,
    colSpan,
    rowSpan,
  });

  return {
    id: genId("panel"),
    title: (opts?.title ?? "").trim() || tabsT.panelTitlePrefix,
    sections: [
      {
        ...section,
        settings: { ...section.settings, maxWidth: "wide", paddingY: "md" },
        widgets,
        layouts: {
          desktop: [place(heading.id, 1, 2, 8), place(text.id, 3, 2, 8), place(button.id, 5, 1, 3)],
          tablet: [place(heading.id, 1, 2, 8), place(text.id, 3, 2, 8), place(button.id, 5, 1, 4)],
          mobile: [place(heading.id, 1, 2, 4), place(text.id, 3, 2, 4), place(button.id, 5, 1, 4)],
        },
      },
    ],
  };
}

/** Creates default Tabs props with two starter panels. */
export function createDefaultTabsProps(): TabsWidgetProps {
  const panels: ContainerPanel[] = [];
  for (let i = 0; i < DEFAULT_PANEL_COUNT; i++) {
    panels.push(createDefaultContainerPanel({ title: `${tabsT.panelTitlePrefix} ${i + 1}` }));
  }
  return { activePanelId: panels[0].id, panels };
}

/**
 * Creates default Accordion props with two starter panels. Behavior defaults to
 * "multiple" (independent native <details>). The first panel is `initiallyOpen`
 * so the published accordion shows content by default.
 */
export function createDefaultAccordionProps(): AccordionWidgetProps {
  const panels: AccordionPanel[] = [];
  for (let i = 0; i < DEFAULT_PANEL_COUNT; i++) {
    const panel = createDefaultContainerPanel({
      title: `${accordionT.panelTitlePrefix} ${i + 1}`,
    });
    panels.push({ ...panel, initiallyOpen: i === 0 });
  }
  return { behavior: "multiple", panels };
}

/** Creates default Carousel props with two starter slides. */
export function createDefaultCarouselProps(): CarouselWidgetProps {
  const panels: ContainerPanel[] = [];
  for (let i = 0; i < DEFAULT_PANEL_COUNT; i++) {
    panels.push(createDefaultContainerPanel({ title: `${carouselT.panelTitlePrefix} ${i + 1}` }));
  }
  return { activePanelId: panels[0].id, panels, autoplay: false, loop: true };
}

/** Creates default Frame props: a single panel with a curated skin. */
export function createDefaultFrameProps(): FrameWidgetProps {
  return {
    panels: [createDefaultContainerPanel({ title: frameT.panelTitle })],
    variant: DEFAULT_FRAME_VARIANT,
  };
}

// ---------------------------------------------------------------------------
// Normalization / validation
// ---------------------------------------------------------------------------

/**
 * Normalizes one nested section: drops disallowed widgets, strips raw RGL keys,
 * and guarantees complete desktop/tablet/mobile placements for every surviving
 * widget. Pure; returns a new section.
 */
export function normalizeNestedGridSection(
  section: GridSection,
  allowed: ReadonlySet<WidgetType>,
): GridSection {
  const base = section ?? makeSection();
  const widgets = (Array.isArray(base.widgets) ? base.widgets : []).filter((w) =>
    isAllowedNestedType(w.type, allowed),
  );
  const widgetIds = new Set(widgets.map((w) => w.id));

  const rawLayouts = (base.layouts ?? {}) as Record<string, unknown>;

  // Desktop first (source of truth for backfilling other breakpoints).
  const desktop = buildBreakpointPlacements(rawLayouts.desktop, widgets, widgetIds, "desktop", null);
  const tablet = buildBreakpointPlacements(rawLayouts.tablet, widgets, widgetIds, "tablet", desktop);
  const mobile = buildBreakpointPlacements(rawLayouts.mobile, widgets, widgetIds, "mobile", desktop);

  return {
    id: typeof base.id === "string" && base.id ? base.id : genId("sec"),
    type: "gridSection",
    settings: base.settings ?? makeSection().settings,
    widgets,
    layouts: { desktop, tablet, mobile },
  };
}

function buildBreakpointPlacements(
  raw: unknown,
  widgets: WidgetInstance[],
  widgetIds: Set<string>,
  breakpoint: BreakpointName,
  desktopFallback: WidgetPlacement[] | null,
): WidgetPlacement[] {
  const cols = BREAKPOINT_COLS[breakpoint];
  const incoming = Array.isArray(raw) ? raw : [];
  const byId = new Map<string, WidgetPlacement>();

  for (const entry of incoming) {
    const widgetId =
      typeof entry === "object" && entry !== null
        ? (entry as Record<string, unknown>).widgetId
        : undefined;
    if (typeof widgetId !== "string" || !widgetIds.has(widgetId)) continue;
    const canonical = canonicalPlacement(entry, widgetId);
    if (canonical) byId.set(widgetId, clampPlacement(canonical, cols));
  }

  // Backfill any widget missing a placement on this breakpoint.
  const result: WidgetPlacement[] = [];
  for (const widget of widgets) {
    let placement = byId.get(widget.id);
    if (!placement) {
      const fromDesktop = desktopFallback?.find((p) => p.widgetId === widget.id);
      const base = fromDesktop
        ? { ...fromDesktop }
        : { ...registryPlacement(widget.id, widget.type), row: nextRow(result) };
      placement = clampPlacement({ ...base, row: base.row }, cols);
    }
    result.push(placement);
  }
  return result;
}

/**
 * Validates/normalizes a panel's nested sections. MVP keeps the existing
 * section(s) but guarantees at least one, each normalized. Pure.
 */
export function validateNestedGridSections(
  sections: unknown,
  allowed: ReadonlySet<WidgetType>,
): GridSection[] {
  const arr = Array.isArray(sections) ? (sections as GridSection[]) : [];
  if (arr.length === 0) {
    return [normalizeNestedGridSection(makeSection(), allowed)];
  }
  return arr.map((s) => normalizeNestedGridSection(s, allowed));
}

/**
 * Normalizes a container's panels: repairs empty lists, clamps to the max,
 * normalizes titles, regenerates duplicate panel ids, validates nested sections,
 * and guarantees globally-unique nested widget ids within the container.
 */
export function normalizeContainerPanels(
  panels: unknown,
  containerType: string,
): ContainerPanel[] {
  const allowed = new Set(getAllowedNestedWidgetTypes(containerType));
  let arr = Array.isArray(panels) ? (panels as ContainerPanel[]) : [];
  if (arr.length === 0) {
    return [createDefaultContainerPanel({ title: `${tabsT.panelTitlePrefix} 1` })];
  }
  if (arr.length > MAX_TABS_PANELS) arr = arr.slice(0, MAX_TABS_PANELS);

  const seenPanelIds = new Set<string>();
  const seenWidgetIds = new Set<string>();

  return arr.map((panel, index) => {
    const rawId = typeof panel?.id === "string" ? panel.id : "";
    const id = rawId && !seenPanelIds.has(rawId) ? rawId : genId("panel");
    seenPanelIds.add(id);

    const title =
      typeof panel?.title === "string" && panel.title.trim()
        ? panel.title.trim()
        : `${tabsT.panelTitlePrefix} ${index + 1}`;

    const sections = validateNestedGridSections(panel?.sections, allowed).map(
      (section) => dedupeSectionWidgetIds(section, seenWidgetIds),
    );

    // Preserve an optional accordion `initiallyOpen` flag through normalization
    // (tabs panels simply never carry it). No other panel fields are persisted.
    const initiallyOpen = (panel as Partial<AccordionPanel> | undefined)
      ?.initiallyOpen;
    return {
      id,
      title,
      sections,
      ...(typeof initiallyOpen === "boolean" ? { initiallyOpen } : {}),
    };
  });
}

/** Regenerates any nested widget id that collides with an already-seen id. */
function dedupeSectionWidgetIds(
  section: GridSection,
  seen: Set<string>,
): GridSection {
  const idMap = new Map<string, string>();
  const widgets = section.widgets.map((w) => {
    let id = w.id;
    if (!id || seen.has(id)) id = genId("w");
    seen.add(id);
    if (id !== w.id) idMap.set(w.id, id);
    return id === w.id ? w : { ...w, id };
  });
  if (idMap.size === 0) return section;
  return { ...section, widgets, layouts: remapLayoutWidgetIds(section.layouts, idMap) };
}

function remapLayoutWidgetIds(
  layouts: GridSection["layouts"],
  idMap: Map<string, string>,
): GridSection["layouts"] {
  const next: GridSection["layouts"] = {};
  for (const bp of BREAKPOINTS) {
    const arr = layouts[bp];
    if (!arr) continue;
    next[bp] = arr.map((p) =>
      idMap.has(p.widgetId) ? { ...p, widgetId: idMap.get(p.widgetId)! } : p,
    );
  }
  return next;
}

/**
 * Normalizes full Tabs props: repairs panels and resolves activePanelId to an
 * existing panel (falling back to the first). Pure; safe on malformed input.
 */
export function normalizeTabsProps(props: unknown): TabsWidgetProps {
  const raw = (typeof props === "object" && props !== null ? props : {}) as Partial<TabsWidgetProps>;
  const panels = normalizeContainerPanels(raw.panels, "tabs");
  const activePanelId =
    typeof raw.activePanelId === "string" && panels.some((p) => p.id === raw.activePanelId)
      ? raw.activePanelId
      : panels[0].id;
  return { activePanelId, panels };
}

/**
 * Normalizes full Accordion props: repairs panels, normalizes `initiallyOpen`
 * (carried through `normalizeContainerPanels`), and falls back to behavior
 * "multiple" for any invalid value. Pure; safe on malformed input.
 */
export function normalizeAccordionProps(props: unknown): AccordionWidgetProps {
  const raw = (typeof props === "object" && props !== null ? props : {}) as Partial<AccordionWidgetProps>;
  const panels = normalizeContainerPanels(raw.panels, "accordion") as AccordionPanel[];
  const behavior: AccordionBehavior = raw.behavior === "single" ? "single" : "multiple";
  return { behavior, panels };
}

/**
 * Normalizes full Carousel props: repairs slides (panels), resolves
 * activePanelId, and clamps autoplay interval. Pure; safe on malformed input.
 */
export function normalizeCarouselProps(props: unknown): CarouselWidgetProps {
  const raw = (typeof props === "object" && props !== null ? props : {}) as Partial<CarouselWidgetProps>;
  const panels = normalizeContainerPanels(raw.panels, "carousel");
  const activePanelId =
    typeof raw.activePanelId === "string" && panels.some((p) => p.id === raw.activePanelId)
      ? raw.activePanelId
      : panels[0].id;
  const autoplay = raw.autoplay === true;
  const rawSeconds =
    typeof raw.autoplaySeconds === "number" && Number.isFinite(raw.autoplaySeconds)
      ? Math.round(raw.autoplaySeconds)
      : CAROUSEL_AUTOPLAY_SECONDS_DEFAULT;
  const autoplaySeconds = Math.max(
    CAROUSEL_AUTOPLAY_SECONDS_MIN,
    Math.min(CAROUSEL_AUTOPLAY_SECONDS_MAX, rawSeconds),
  );
  const loop = raw.loop !== false; // default true
  return { activePanelId, panels, autoplay, autoplaySeconds, loop };
}

/**
 * Normalizes full Frame props: forces exactly ONE panel (a frame is a single
 * decorative container) and falls back to the default skin for unknown variants.
 * Pure; safe on malformed input.
 */
export function normalizeFrameProps(props: unknown): FrameWidgetProps {
  const raw = (typeof props === "object" && props !== null ? props : {}) as Partial<FrameWidgetProps>;
  const panels = normalizeContainerPanels(raw.panels, "frame").slice(0, 1);
  const variant: FrameVariant = FRAME_VARIANT_SET.has(raw.variant as FrameVariant)
    ? (raw.variant as FrameVariant)
    : DEFAULT_FRAME_VARIANT;
  return { panels, variant };
}

export function setFrameVariant(
  props: FrameWidgetProps,
  variant: FrameVariant,
): FrameWidgetProps {
  const normalized = normalizeFrameProps(props);
  return {
    ...normalized,
    variant: FRAME_VARIANT_SET.has(variant) ? variant : DEFAULT_FRAME_VARIANT,
  };
}

// ---------------------------------------------------------------------------
// Collection helpers
// ---------------------------------------------------------------------------

/** All nested widget ids across all panels of a container. */
export function collectNestedWidgetIds(panels: ContainerPanel[]): string[] {
  const ids: string[] = [];
  for (const panel of panels) {
    for (const section of panel.sections) {
      for (const widget of section.widgets) ids.push(widget.id);
    }
  }
  return ids;
}

function countNestedWidgets(panels: ContainerPanel[]): number {
  return collectNestedWidgetIds(panels).length;
}

// ---------------------------------------------------------------------------
// Panel-level operations (pure; operate on TabsWidgetProps)
// ---------------------------------------------------------------------------

export function addTabsPanel(props: TabsWidgetProps): TabsWidgetProps {
  if (props.panels.length >= MAX_TABS_PANELS) return props;
  const panel = createDefaultContainerPanel({
    title: `${tabsT.panelTitlePrefix} ${props.panels.length + 1}`,
  });
  return { ...props, panels: [...props.panels, panel], activePanelId: panel.id };
}

export function renameTabsPanel(
  props: TabsWidgetProps,
  panelId: string,
  title: string,
): TabsWidgetProps {
  return {
    ...props,
    panels: props.panels.map((p) =>
      p.id === panelId ? { ...p, title } : p,
    ),
  };
}

export function removeTabsPanel(
  props: TabsWidgetProps,
  panelId: string,
): TabsWidgetProps {
  if (props.panels.length <= 1) return props; // cannot delete the last panel
  const panels = props.panels.filter((p) => p.id !== panelId);
  const activePanelId = panels.some((p) => p.id === props.activePanelId)
    ? props.activePanelId
    : panels[0].id;
  return { ...props, panels, activePanelId };
}

export function duplicateTabsPanel(
  props: TabsWidgetProps,
  panelId: string,
): TabsWidgetProps {
  if (props.panels.length >= MAX_TABS_PANELS) return props;
  const index = props.panels.findIndex((p) => p.id === panelId);
  if (index < 0) return props;
  const clone = clonePanelWithNewIds(props.panels[index]);
  clone.title = `${props.panels[index].title} (${tabsT.duplicateSuffix})`;
  const panels = [...props.panels];
  panels.splice(index + 1, 0, clone);
  return { ...props, panels, activePanelId: clone.id };
}

export function reorderTabsPanels(
  props: TabsWidgetProps,
  fromIndex: number,
  toIndex: number,
): TabsWidgetProps {
  const panels = [...props.panels];
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= panels.length ||
    toIndex >= panels.length
  ) {
    return props;
  }
  const [moved] = panels.splice(fromIndex, 1);
  panels.splice(toIndex, 0, moved);
  return { ...props, panels };
}

// ---------------------------------------------------------------------------
// Carousel slide-level operations (mirror the Tabs ops — same activePanelId +
// panels shape — but use the carousel title prefix and preserve carousel fields).
// ---------------------------------------------------------------------------

export function addCarouselSlide(props: CarouselWidgetProps): CarouselWidgetProps {
  if (props.panels.length >= MAX_CONTAINER_PANELS) return props;
  const panel = createDefaultContainerPanel({
    title: `${carouselT.panelTitlePrefix} ${props.panels.length + 1}`,
  });
  return { ...props, panels: [...props.panels, panel], activePanelId: panel.id };
}

export function renameCarouselSlide(
  props: CarouselWidgetProps,
  panelId: string,
  title: string,
): CarouselWidgetProps {
  return {
    ...props,
    panels: props.panels.map((p) => (p.id === panelId ? { ...p, title } : p)),
  };
}

export function removeCarouselSlide(
  props: CarouselWidgetProps,
  panelId: string,
): CarouselWidgetProps {
  if (props.panels.length <= 1) return props; // cannot delete the last slide
  const panels = props.panels.filter((p) => p.id !== panelId);
  const activePanelId = panels.some((p) => p.id === props.activePanelId)
    ? props.activePanelId
    : panels[0].id;
  return { ...props, panels, activePanelId };
}

export function duplicateCarouselSlide(
  props: CarouselWidgetProps,
  panelId: string,
): CarouselWidgetProps {
  if (props.panels.length >= MAX_CONTAINER_PANELS) return props;
  const index = props.panels.findIndex((p) => p.id === panelId);
  if (index < 0) return props;
  const clone = clonePanelWithNewIds(props.panels[index]);
  clone.title = `${props.panels[index].title} (${carouselT.duplicateSuffix})`;
  const panels = [...props.panels];
  panels.splice(index + 1, 0, clone);
  return { ...props, panels, activePanelId: clone.id };
}

export function reorderCarouselSlides(
  props: CarouselWidgetProps,
  fromIndex: number,
  toIndex: number,
): CarouselWidgetProps {
  const panels = [...props.panels];
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= panels.length ||
    toIndex >= panels.length
  ) {
    return props;
  }
  const [moved] = panels.splice(fromIndex, 1);
  panels.splice(toIndex, 0, moved);
  return { ...props, panels };
}

export function setCarouselActiveSlide(
  props: CarouselWidgetProps,
  panelId: string,
): CarouselWidgetProps {
  if (!props.panels.some((p) => p.id === panelId)) return props;
  return { ...props, activePanelId: panelId };
}

export function setCarouselOptions(
  props: CarouselWidgetProps,
  patch: Partial<Pick<CarouselWidgetProps, "autoplay" | "autoplaySeconds" | "loop">>,
): CarouselWidgetProps {
  const next: CarouselWidgetProps = { ...props };
  if (patch.autoplay !== undefined) next.autoplay = patch.autoplay === true;
  if (patch.loop !== undefined) next.loop = patch.loop === true;
  if (patch.autoplaySeconds !== undefined) {
    const n = Number.isFinite(patch.autoplaySeconds)
      ? Math.round(patch.autoplaySeconds)
      : CAROUSEL_AUTOPLAY_SECONDS_DEFAULT;
    next.autoplaySeconds = Math.max(
      CAROUSEL_AUTOPLAY_SECONDS_MIN,
      Math.min(CAROUSEL_AUTOPLAY_SECONDS_MAX, n),
    );
  }
  return next;
}

// ---------------------------------------------------------------------------
// Accordion panel-level operations (mirror the Tabs ops; no activePanelId, plus
// behavior + initiallyOpen). Kept small and explicit rather than over-genericized.
// ---------------------------------------------------------------------------

export function addAccordionPanel(props: AccordionWidgetProps): AccordionWidgetProps {
  if (props.panels.length >= MAX_CONTAINER_PANELS) return props;
  const panel: AccordionPanel = {
    ...createDefaultContainerPanel({
      title: `${accordionT.panelTitlePrefix} ${props.panels.length + 1}`,
    }),
    initiallyOpen: false,
  };
  return { ...props, panels: [...props.panels, panel] };
}

export function renameAccordionPanel(
  props: AccordionWidgetProps,
  panelId: string,
  title: string,
): AccordionWidgetProps {
  return {
    ...props,
    panels: props.panels.map((p) => (p.id === panelId ? { ...p, title } : p)),
  };
}

export function removeAccordionPanel(
  props: AccordionWidgetProps,
  panelId: string,
): AccordionWidgetProps {
  if (props.panels.length <= 1) return props; // cannot delete the last panel
  return { ...props, panels: props.panels.filter((p) => p.id !== panelId) };
}

export function duplicateAccordionPanel(
  props: AccordionWidgetProps,
  panelId: string,
): AccordionWidgetProps {
  if (props.panels.length >= MAX_CONTAINER_PANELS) return props;
  const index = props.panels.findIndex((p) => p.id === panelId);
  if (index < 0) return props;
  const clone = clonePanelWithNewIds(props.panels[index]) as AccordionPanel;
  clone.title = `${props.panels[index].title} (${accordionT.duplicateSuffix})`;
  const panels = [...props.panels];
  panels.splice(index + 1, 0, clone);
  return { ...props, panels };
}

export function reorderAccordionPanels(
  props: AccordionWidgetProps,
  fromIndex: number,
  toIndex: number,
): AccordionWidgetProps {
  const panels = [...props.panels];
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= panels.length ||
    toIndex >= panels.length
  ) {
    return props;
  }
  const [moved] = panels.splice(fromIndex, 1);
  panels.splice(toIndex, 0, moved);
  return { ...props, panels };
}

export function setAccordionBehavior(
  props: AccordionWidgetProps,
  behavior: AccordionBehavior,
): AccordionWidgetProps {
  return { ...props, behavior: behavior === "single" ? "single" : "multiple" };
}

export function setAccordionPanelInitiallyOpen(
  props: AccordionWidgetProps,
  panelId: string,
  open: boolean,
): AccordionWidgetProps {
  return {
    ...props,
    panels: props.panels.map((p) =>
      p.id === panelId ? { ...p, initiallyOpen: open } : p,
    ),
  };
}

// ---------------------------------------------------------------------------
// Nested-widget operations (operate on the panels of a container)
// ---------------------------------------------------------------------------

// These nested-widget operations are generic over any Container Widget props
// shape (`{ panels: ContainerPanel[] }`), so Tabs and Accordion share them. They
// only ever touch `panels[].sections[]`, preserving all other props fields.
type WithPanels = { panels: ContainerPanel[] };

export function setPanelSection<T extends WithPanels>(
  props: T,
  panelId: string,
  section: GridSection,
): T {
  return {
    ...props,
    panels: props.panels.map((p) =>
      p.id === panelId
        ? { ...p, sections: [section, ...p.sections.slice(1)] }
        : p,
    ),
  };
}

export function updateNestedWidgetProps<T extends WithPanels>(
  props: T,
  panelId: string,
  widgetId: string,
  nextProps: Record<string, unknown>,
): T {
  return mapPanelSections(props, panelId, (section) => ({
    ...section,
    widgets: section.widgets.map((w) =>
      w.id === widgetId
        ? ({ ...w, props: { ...w.props, ...nextProps } } as WidgetInstance)
        : w,
    ),
  }));
}

/**
 * Merges `nextStyle` into a nested widget's token-first style (or removes it
 * when `undefined`). Mirrors `editor-utils.updateWidgetStyle` merge semantics
 * (drop undefined keys, collapse an empty object away) so nested widgets share
 * the same Design/Advanced inspector contract as top-level widgets. Pure.
 */
export function updateNestedWidgetStyle<T extends WithPanels>(
  props: T,
  panelId: string,
  widgetId: string,
  nextStyle: Partial<DesignStyle> | undefined,
): T {
  return mapPanelSections(props, panelId, (section) => ({
    ...section,
    widgets: section.widgets.map((w) => {
      if (w.id !== widgetId) return w;
      const current = w.style ?? {};
      let merged =
        nextStyle === undefined
          ? undefined
          : ({ ...current, ...nextStyle } as DesignStyle);
      if (merged) {
        for (const key of Object.keys(merged) as (keyof DesignStyle)[]) {
          if (merged[key] === undefined) delete merged[key];
        }
        if (Object.keys(merged).length === 0) merged = undefined;
      }
      const next = { ...w } as WidgetInstance;
      if (merged === undefined) delete (next as { style?: unknown }).style;
      else next.style = merged;
      return next;
    }),
  }));
}

/**
 * Merges `nextAdvanced` into a nested widget's advanced settings (or removes it
 * when `undefined`). Mirrors `editor-utils.updateWidgetAdvanced`. Pure.
 */
export function updateNestedWidgetAdvanced<T extends WithPanels>(
  props: T,
  panelId: string,
  widgetId: string,
  nextAdvanced: Partial<DesignAdvanced> | undefined,
): T {
  return mapPanelSections(props, panelId, (section) => ({
    ...section,
    widgets: section.widgets.map((w) => {
      if (w.id !== widgetId) return w;
      const current = w.advanced ?? {};
      const merged =
        nextAdvanced === undefined
          ? undefined
          : { ...current, ...nextAdvanced };
      const next = { ...w } as WidgetInstance;
      if (merged === undefined) delete (next as { advanced?: unknown }).advanced;
      else next.advanced = merged;
      return next;
    }),
  }));
}

export function addNestedWidget<T extends WithPanels>(
  props: T,
  panelId: string,
  sectionId: string,
  type: WidgetType,
  /**
   * The host container type. When given, the per-container allowlist applies
   * (e.g. a `formContainer` also permits `formField`); omitted ⇒ the shared leaf
   * allowlist (back-compat for existing callers).
   */
  containerType?: string,
): T {
  const allowed = containerType
    ? new Set<WidgetType>(getAllowedNestedWidgetTypes(containerType))
    : SHARED_NESTED_ALLOWED_SET;
  if (!isAllowedNestedType(type, allowed)) return props;
  if (countNestedWidgets(props.panels) >= MAX_NESTED_WIDGETS_PER_CONTAINER) return props;

  const widget = makeWidget(type);
  return mapPanelSections(props, panelId, (section) => {
    if (section.id !== sectionId) return section;
    const desktop = section.layouts.desktop ?? [];
    const tablet = section.layouts.tablet ?? [];
    const mobile = section.layouts.mobile ?? [];
    const base = registryPlacement(widget.id, type);
    return {
      ...section,
      widgets: [...section.widgets, widget],
      layouts: {
        desktop: [...desktop, clampPlacement({ ...base, row: nextRow(desktop) }, 12)],
        tablet: [...tablet, clampPlacement({ ...base, row: nextRow(tablet) }, 8)],
        mobile: [...mobile, clampPlacement({ ...base, row: nextRow(mobile) }, 4)],
      },
    };
  });
}

export function removeNestedWidget<T extends WithPanels>(
  props: T,
  panelId: string,
  widgetId: string,
): T {
  return mapPanelSections(props, panelId, (section) => ({
    ...section,
    widgets: section.widgets.filter((w) => w.id !== widgetId),
    layouts: {
      desktop: (section.layouts.desktop ?? []).filter((p) => p.widgetId !== widgetId),
      tablet: (section.layouts.tablet ?? []).filter((p) => p.widgetId !== widgetId),
      mobile: (section.layouts.mobile ?? []).filter((p) => p.widgetId !== widgetId),
    },
  }));
}

export function duplicateNestedWidget<T extends WithPanels>(
  props: T,
  panelId: string,
  widgetId: string,
): T {
  if (countNestedWidgets(props.panels) >= MAX_NESTED_WIDGETS_PER_CONTAINER) return props;
  return mapPanelSections(props, panelId, (section) => {
    const source = section.widgets.find((w) => w.id === widgetId);
    if (!source) return section;
    const clone: WidgetInstance = {
      ...makeWidget(source.type),
      props: JSON.parse(JSON.stringify(source.props)),
      ...(source.style ? { style: JSON.parse(JSON.stringify(source.style)) } : {}),
      ...(source.advanced ? { advanced: JSON.parse(JSON.stringify(source.advanced)) } : {}),
    } as WidgetInstance;

    function dupPlacement(arr: WidgetPlacement[], cols: number): WidgetPlacement[] {
      const src = arr.find((p) => p.widgetId === widgetId);
      const base = src ?? registryPlacement(clone.id, source!.type);
      return [...arr, clampPlacement({ ...base, widgetId: clone.id, row: nextRow(arr) }, cols)];
    }

    return {
      ...section,
      widgets: [...section.widgets, clone],
      layouts: {
        desktop: dupPlacement(section.layouts.desktop ?? [], 12),
        tablet: dupPlacement(section.layouts.tablet ?? [], 8),
        mobile: dupPlacement(section.layouts.mobile ?? [], 4),
      },
    };
  });
}

function mapPanelSections<T extends WithPanels>(
  props: T,
  panelId: string,
  fn: (section: GridSection) => GridSection,
): T {
  return {
    ...props,
    panels: props.panels.map((p) =>
      p.id === panelId ? { ...p, sections: p.sections.map(fn) } : p,
    ),
  };
}

// ---------------------------------------------------------------------------
// Deep clone (used when duplicating a Tabs widget at the layout level)
// ---------------------------------------------------------------------------

function cloneSectionWithNewIds(section: GridSection): GridSection {
  const idMap = new Map<string, string>();
  const widgets = section.widgets.map((w) => {
    const newId = genId("w");
    idMap.set(w.id, newId);
    return {
      ...w,
      id: newId,
      props: JSON.parse(JSON.stringify(w.props)),
      ...(w.style ? { style: JSON.parse(JSON.stringify(w.style)) } : {}),
      ...(w.advanced ? { advanced: JSON.parse(JSON.stringify(w.advanced)) } : {}),
    } as WidgetInstance;
  });
  const layouts: GridSection["layouts"] = {};
  for (const bp of BREAKPOINTS) {
    const arr = section.layouts[bp];
    if (!arr) continue;
    layouts[bp] = arr
      .filter((p) => idMap.has(p.widgetId))
      .map((p) => ({ ...p, widgetId: idMap.get(p.widgetId)! }));
  }
  return { ...section, id: genId("sec"), widgets, layouts };
}

function clonePanelWithNewIds(panel: ContainerPanel): ContainerPanel {
  // Spread first so any extra panel fields (e.g. accordion `initiallyOpen`) are
  // preserved; then override the id + deep-clone the sections with fresh ids.
  return {
    ...panel,
    id: genId("panel"),
    sections: panel.sections.map(cloneSectionWithNewIds),
  };
}

/**
 * Deep-clones a container widget's props, regenerating every panel id, nested
 * section id, nested widget id, and placement widgetId so the clone shares NO
 * ids with the original. Used by `duplicateWidgetInLayout` for container types.
 */
export function deepCloneContainerWidgetProps(
  type: string,
  props: unknown,
): unknown {
  if (type === "tabs") {
    const normalized = normalizeTabsProps(props);
    const panels = normalized.panels.map(clonePanelWithNewIds);
    return { activePanelId: panels[0]?.id, panels } satisfies TabsWidgetProps;
  }
  if (type === "accordion") {
    const normalized = normalizeAccordionProps(props);
    const panels = normalized.panels.map(clonePanelWithNewIds) as AccordionPanel[];
    return { behavior: normalized.behavior, panels } satisfies AccordionWidgetProps;
  }
  if (type === "carousel") {
    const normalized = normalizeCarouselProps(props);
    const panels = normalized.panels.map(clonePanelWithNewIds);
    return {
      activePanelId: panels[0]?.id,
      panels,
      autoplay: normalized.autoplay,
      autoplaySeconds: normalized.autoplaySeconds,
      loop: normalized.loop,
    } satisfies CarouselWidgetProps;
  }
  if (type === "frame") {
    const normalized = normalizeFrameProps(props);
    const panels = normalized.panels.map(clonePanelWithNewIds);
    return { panels, variant: normalized.variant } satisfies FrameWidgetProps;
  }
  if (type === "formContainer") {
    // A duplicated form must be a DISTINCT form — regenerate the formId so the
    // copy captures its own submissions rather than colliding with the original.
    const normalized = normalizeFormContainerProps(props);
    const panels = normalized.panels.map(clonePanelWithNewIds);
    return { formId: generateFormId(), panels } satisfies FormContainerWidgetProps;
  }
  if (type === "cardsGrid") {
    return deepCloneCardsGridProps(props);
  }
  return JSON.parse(JSON.stringify(props));
}

// ---------------------------------------------------------------------------
// Media traversal
// ---------------------------------------------------------------------------

/** Collects nested image media-asset ids from a container widget's panels. */
export function collectContainerMediaAssetIds(props: unknown): string[] {
  const ids = new Set<string>();
  const raw = (typeof props === "object" && props !== null ? props : {}) as Partial<TabsWidgetProps>;
  for (const panel of raw.panels ?? []) {
    for (const section of panel.sections ?? []) {
      for (const widget of section.widgets ?? []) {
        if (widget.type === "image") {
          const wp = widget.props as { mediaAssetId?: string | null };
          if (wp.mediaAssetId) ids.add(wp.mediaAssetId);
        }
      }
    }
  }
  return Array.from(ids);
}
