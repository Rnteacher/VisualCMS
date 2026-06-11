/**
 * cardsgrid-widgets.ts - pure helpers for the local CardsGrid Container Widget.
 *
 * CardsGrid is one host widget whose `props.cards[]` hold local editable card
 * slots. Each slot owns nested canonical `GridSection[]` content. There are no
 * linked Card design units and no nested component instances in the MVP.
 */

import { he } from "@/lib/i18n/he";
import { NESTED_PANEL_ALLOWED_WIDGET_TYPES } from "./containment-policy";
import { widgetRegistry } from "./widgets";
import type {
  BreakpointName,
  CardsGridCard,
  CardsGridCardAspect,
  CardsGridCardMode,
  CardsGridColumns,
  CardsGridGap,
  CardsGridWidgetProps,
  GridSection,
  GridSectionSettings,
  WidgetInstance,
  WidgetPlacement,
  WidgetType,
} from "./schema";

export const CARDS_GRID_COLUMNS = [2, 3, 4] as const;
export const CARDS_GRID_GAPS = ["sm", "md", "lg"] as const;
export const CARDS_GRID_CARD_ASPECTS = ["auto", "equal"] as const;
export const CARDS_GRID_CARD_MODES = ["local", "linkedCard"] as const;
export const DEFAULT_CARDS_GRID_CARD_COUNT = 3;
export const MAX_CARDS_GRID_CARDS = 12;

const BREAKPOINTS: BreakpointName[] = ["desktop", "tablet", "mobile"];
const BREAKPOINT_COLS: Record<BreakpointName, number> = {
  desktop: 12,
  tablet: 8,
  mobile: 4,
};
const ALLOWED_NESTED_SET = new Set<WidgetType>(
  NESTED_PANEL_ALLOWED_WIDGET_TYPES,
);
const cardsGridT =
  he.admin.pages.detail.structuredEditor.widgetEditor.cardsGrid;

let idCounter = 0;
function genId(prefix: string): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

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

function clampPlacement(p: WidgetPlacement, cols: number): WidgetPlacement {
  const colSpan = Math.max(1, Math.min(p.colSpan, cols));
  const col = Math.max(1, Math.min(p.col, cols - colSpan + 1));
  return {
    widgetId: p.widgetId,
    col,
    row: Math.max(1, p.row),
    colSpan,
    rowSpan: Math.max(1, p.rowSpan),
  };
}

function canonicalPlacement(
  raw: unknown,
  widgetId: string,
): WidgetPlacement | null {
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
  return {
    widgetId,
    col: d.col,
    row: d.row,
    colSpan: d.colSpan,
    rowSpan: d.rowSpan,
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

function normalizeCardsGridSection(section: GridSection): GridSection {
  const base = section ?? makeSection();
  const widgets = (Array.isArray(base.widgets) ? base.widgets : []).filter((w) =>
    ALLOWED_NESTED_SET.has(w.type),
  );
  const widgetIds = new Set(widgets.map((w) => w.id));
  const rawLayouts = (base.layouts ?? {}) as Record<string, unknown>;
  const desktop = buildBreakpointPlacements(
    rawLayouts.desktop,
    widgets,
    widgetIds,
    "desktop",
    null,
  );
  const tablet = buildBreakpointPlacements(
    rawLayouts.tablet,
    widgets,
    widgetIds,
    "tablet",
    desktop,
  );
  const mobile = buildBreakpointPlacements(
    rawLayouts.mobile,
    widgets,
    widgetIds,
    "mobile",
    desktop,
  );

  return {
    id: typeof base.id === "string" && base.id ? base.id : genId("sec"),
    type: "gridSection",
    settings: base.settings ?? makeSection().settings,
    widgets,
    layouts: { desktop, tablet, mobile },
  };
}

function validateCardsGridSections(sections: unknown): GridSection[] {
  const arr = Array.isArray(sections) ? (sections as GridSection[]) : [];
  if (arr.length === 0) return [normalizeCardsGridSection(makeSection())];
  return [normalizeCardsGridSection(arr[0])];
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
  return {
    ...section,
    widgets,
    layouts: remapLayoutWidgetIds(section.layouts, idMap),
  };
}

export function createDefaultCardsGridCard(opts?: {
  title?: string;
}): CardsGridCard {
  const section = makeSection();
  const heading = makeWidget("heading");
  const text = makeWidget("text");
  const button = makeWidget("button");

  const p = (
    widgetId: string,
    row: number,
    rowSpan: number,
    colSpan: number,
  ): WidgetPlacement => ({ widgetId, col: 1, row, colSpan, rowSpan });

  return {
    id: genId("card"),
    title: (opts?.title ?? "").trim() || cardsGridT.cardTitlePrefix,
    mode: "local",
    sections: [
      {
        ...section,
        settings: { ...section.settings, maxWidth: "full", paddingY: "sm" },
        widgets: [heading, text, button],
        layouts: {
          desktop: [
            p(heading.id, 1, 2, 12),
            p(text.id, 3, 2, 12),
            p(button.id, 5, 1, 6),
          ],
          tablet: [
            p(heading.id, 1, 2, 8),
            p(text.id, 3, 2, 8),
            p(button.id, 5, 1, 4),
          ],
          mobile: [
            p(heading.id, 1, 2, 4),
            p(text.id, 3, 2, 4),
            p(button.id, 5, 1, 4),
          ],
        },
      },
    ],
  };
}

/**
 * X7N-G: factory for a NEW CardsGrid card in the Card-source-only direction — an
 * unresolved linked slot (no `componentId` yet) that prompts the author to choose
 * or create a Card source. Carries empty `sections` (linked cards never hold
 * local content). Distinct from `createDefaultCardsGridCard`, which remains the
 * backward-compatible LOCAL starter used when switching a card back to local.
 */
export function createUnresolvedLinkedCard(opts?: {
  title?: string;
}): CardsGridCard {
  return {
    id: genId("card"),
    title: (opts?.title ?? "").trim() || cardsGridT.cardTitlePrefix,
    mode: "linkedCard",
    componentId: undefined,
    sections: [],
  };
}

export function createDefaultCardsGridProps(): CardsGridWidgetProps {
  return {
    cards: Array.from({ length: DEFAULT_CARDS_GRID_CARD_COUNT }, (_, i) =>
      createDefaultCardsGridCard({
        title: `${cardsGridT.cardTitlePrefix} ${i + 1}`,
      }),
    ),
    columns: 3,
    gap: "md",
    cardAspect: "auto",
  };
}

export function normalizeCardsGridCards(cards: unknown): CardsGridCard[] {
  let arr = Array.isArray(cards) ? (cards as CardsGridCard[]) : [];
  if (arr.length === 0) {
    return createDefaultCardsGridProps().cards;
  }
  if (arr.length > MAX_CARDS_GRID_CARDS) {
    arr = arr.slice(0, MAX_CARDS_GRID_CARDS);
  }

  const seenCardIds = new Set<string>();
  const seenWidgetIds = new Set<string>();

  return arr.map((card, index) => {
    const rawId = typeof card?.id === "string" ? card.id : "";
    const id = rawId && !seenCardIds.has(rawId) ? rawId : genId("card");
    seenCardIds.add(id);
    const title =
      typeof card?.title === "string" && card.title.trim()
        ? card.title.trim()
        : `${cardsGridT.cardTitlePrefix} ${index + 1}`;

    // X7N-E: dual-mode. Missing/invalid mode repairs to "local".
    const rawMode = (card as { mode?: unknown } | undefined)?.mode;
    const mode: CardsGridCardMode = rawMode === "linkedCard" ? "linkedCard" : "local";

    if (mode === "linkedCard") {
      // Linked cards reference a published Card source and never carry editable
      // local sections — drop any persisted sections so the source is the single
      // content of truth. An invalid/missing componentId is preserved as
      // undefined (renders a safe placeholder until a source is chosen).
      const rawComponentId = (card as { componentId?: unknown } | undefined)
        ?.componentId;
      const componentId =
        typeof rawComponentId === "string" && rawComponentId.trim()
          ? rawComponentId.trim()
          : undefined;
      return { id, title, mode, componentId, sections: [] };
    }

    const sections = validateCardsGridSections(card?.sections).map((section) =>
      dedupeSectionWidgetIds(section, seenWidgetIds),
    );
    return { id, title, mode, sections };
  });
}

export function normalizeCardsGridProps(
  props: unknown,
): CardsGridWidgetProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<CardsGridWidgetProps>)
      : {};
  const columns: CardsGridColumns = CARDS_GRID_COLUMNS.includes(
    raw.columns as CardsGridColumns,
  )
    ? (raw.columns as CardsGridColumns)
    : 3;
  const gap: CardsGridGap = CARDS_GRID_GAPS.includes(raw.gap as CardsGridGap)
    ? (raw.gap as CardsGridGap)
    : "md";
  const cardAspect: CardsGridCardAspect = CARDS_GRID_CARD_ASPECTS.includes(
    raw.cardAspect as CardsGridCardAspect,
  )
    ? (raw.cardAspect as CardsGridCardAspect)
    : "auto";

  return {
    cards: normalizeCardsGridCards(raw.cards),
    columns,
    gap,
    cardAspect,
  };
}

export function addCardsGridCard(
  props: CardsGridWidgetProps,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  if (normalized.cards.length >= MAX_CARDS_GRID_CARDS) return normalized;
  // X7N-G: new cards default to an unresolved linked Card slot (source-selection
  // flow), not a local card — Card-source-only direction. Existing local cards
  // stay editable; switching a card back to local re-seeds local content.
  const card = createUnresolvedLinkedCard({
    title: `${cardsGridT.cardTitlePrefix} ${normalized.cards.length + 1}`,
  });
  return { ...normalized, cards: [...normalized.cards, card] };
}

export function removeCardsGridCard(
  props: CardsGridWidgetProps,
  cardId: string,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  if (normalized.cards.length <= 1) return normalized;
  return {
    ...normalized,
    cards: normalized.cards.filter((card) => card.id !== cardId),
  };
}

export function renameCardsGridCard(
  props: CardsGridWidgetProps,
  cardId: string,
  title: string,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  return {
    ...normalized,
    cards: normalized.cards.map((card) =>
      card.id === cardId ? { ...card, title } : card,
    ),
  };
}

export function reorderCardsGridCards(
  props: CardsGridWidgetProps,
  fromIndex: number,
  toIndex: number,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  const cards = [...normalized.cards];
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= cards.length ||
    toIndex >= cards.length
  ) {
    return normalized;
  }
  const [moved] = cards.splice(fromIndex, 1);
  cards.splice(toIndex, 0, moved);
  return { ...normalized, cards };
}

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
      ...(w.advanced
        ? { advanced: JSON.parse(JSON.stringify(w.advanced)) }
        : {}),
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

function cloneCardWithNewIds(card: CardsGridCard): CardsGridCard {
  // Spread first so `mode` + linked `componentId` survive duplication, then
  // regenerate the card id and (for local cards) deep-clone the sections with
  // fresh ids. Linked cards keep their `componentId` and empty `sections`, so a
  // duplicated/pattern-inserted linked card still points at the same source.
  return {
    ...card,
    id: genId("card"),
    sections: card.sections.map(cloneSectionWithNewIds),
  };
}

export function duplicateCardsGridCard(
  props: CardsGridWidgetProps,
  cardId: string,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  if (normalized.cards.length >= MAX_CARDS_GRID_CARDS) return normalized;
  const index = normalized.cards.findIndex((card) => card.id === cardId);
  if (index < 0) return normalized;
  const clone = cloneCardWithNewIds(normalized.cards[index]);
  clone.title = `${normalized.cards[index].title ?? cardsGridT.cardTitlePrefix} (${cardsGridT.duplicateSuffix})`;
  const cards = [...normalized.cards];
  cards.splice(index + 1, 0, clone);
  return { ...normalized, cards };
}

export function setCardsGridColumns(
  props: CardsGridWidgetProps,
  columns: CardsGridColumns,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  return {
    ...normalized,
    columns: CARDS_GRID_COLUMNS.includes(columns) ? columns : 3,
  };
}

export function setCardsGridGap(
  props: CardsGridWidgetProps,
  gap: CardsGridGap,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  return { ...normalized, gap: CARDS_GRID_GAPS.includes(gap) ? gap : "md" };
}

export function setCardsGridCardAspect(
  props: CardsGridWidgetProps,
  cardAspect: CardsGridCardAspect,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  return {
    ...normalized,
    cardAspect: CARDS_GRID_CARD_ASPECTS.includes(cardAspect)
      ? cardAspect
      : "auto",
  };
}

export function updateCardsGridCardSection(
  props: CardsGridWidgetProps,
  cardId: string,
  section: GridSection,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  return {
    ...normalized,
    cards: normalized.cards.map((card) =>
      card.id === cardId
        ? { ...card, sections: [section, ...card.sections.slice(1)] }
        : card,
    ),
  };
}

export function deepCloneCardsGridProps(
  props: unknown,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  return {
    ...normalized,
    cards: normalized.cards.map(cloneCardWithNewIds),
  };
}

/**
 * Switches a card between local and linkedCard mode (X7N-E).
 *
 * - To `"linkedCard"`: clears local `sections` (the linked source becomes the
 *   single content of truth) and clears any stale `componentId` so the owner
 *   must explicitly choose a source. Does NOT delete or create any Card source.
 * - To `"local"`: drops the linked `componentId` and seeds a fresh default local
 *   card section (the previously linked source is left untouched).
 */
export function setCardsGridCardMode(
  props: CardsGridWidgetProps,
  cardId: string,
  mode: CardsGridCardMode,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  const safeMode: CardsGridCardMode = mode === "linkedCard" ? "linkedCard" : "local";
  return {
    ...normalized,
    cards: normalized.cards.map((card) => {
      if (card.id !== cardId || card.mode === safeMode) return card;
      if (safeMode === "linkedCard") {
        return {
          id: card.id,
          title: card.title,
          mode: "linkedCard",
          componentId: undefined,
          sections: [],
        };
      }
      const fresh = createDefaultCardsGridCard({ title: card.title });
      return {
        id: card.id,
        title: card.title,
        mode: "local",
        sections: fresh.sections,
      };
    }),
  };
}

/**
 * Sets (or clears) the linked Card source id for a linkedCard slot. A blank id
 * clears the reference (the card renders a placeholder until one is chosen).
 * No-op for cards that are not in linkedCard mode.
 */
export function setCardsGridCardComponent(
  props: CardsGridWidgetProps,
  cardId: string,
  componentId: string | null | undefined,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  const trimmed =
    typeof componentId === "string" && componentId.trim()
      ? componentId.trim()
      : undefined;
  return {
    ...normalized,
    cards: normalized.cards.map((card) =>
      card.id === cardId && card.mode === "linkedCard"
        ? { ...card, componentId: trimmed }
        : card,
    ),
  };
}

/**
 * X7N-H: links a card slot to a Card source — used by both inline create-source
 * (an unresolved linked slot receives its new `componentId`) and legacy-local →
 * source conversion (a `mode: "local"` card becomes a linked source card). The
 * target card is set to `mode: "linkedCard"` with the given `componentId` and
 * empty `sections`. Non-destructive at the data layer: callers invoke this ONLY
 * after the Card source already exists, so the local content lives in the source.
 * A blank `componentId` is a no-op (never strands a card with no content path).
 */
export function linkCardsGridCardToSource(
  props: CardsGridWidgetProps,
  cardId: string,
  componentId: string,
): CardsGridWidgetProps {
  const normalized = normalizeCardsGridProps(props);
  const trimmed = typeof componentId === "string" ? componentId.trim() : "";
  if (!trimmed) return normalized;
  return {
    ...normalized,
    cards: normalized.cards.map((card) =>
      card.id === cardId
        ? {
            id: card.id,
            title: card.title,
            mode: "linkedCard",
            componentId: trimmed,
            sections: [],
          }
        : card,
    ),
  };
}

/**
 * Distinct published-Card source ids referenced by linkedCard slots in a
 * CardsGrid props bag. Used to resolve linked Card layouts for rendering and to
 * build the component reference graph. Pure; ignores local cards.
 */
export function collectCardsGridLinkedComponentIds(props: unknown): string[] {
  const ids = new Set<string>();
  const normalized = normalizeCardsGridProps(props);
  for (const card of normalized.cards) {
    if (card.mode === "linkedCard" && card.componentId) {
      ids.add(card.componentId);
    }
  }
  return Array.from(ids);
}

/**
 * Maps a CardsGrid linked-Card save/publish validation error code to a Hebrew
 * message (from `he.ts`). Returns `null` for unknown codes so callers can fall
 * back to a generic save-failure label. Pure.
 */
export function cardsGridSaveErrorMessage(
  code: string | undefined | null,
): string | null {
  if (!code) return null;
  const map = cardsGridT.saveErrors as Record<string, string>;
  return map[code] ?? null;
}

export function collectCardsGridMediaAssetIds(props: unknown): string[] {
  const ids = new Set<string>();
  const normalized = normalizeCardsGridProps(props);
  for (const card of normalized.cards) {
    for (const section of card.sections) {
      for (const widget of section.widgets) {
        if (widget.type !== "image") continue;
        const mediaAssetId = (widget.props as { mediaAssetId?: string | null })
          .mediaAssetId;
        if (mediaAssetId) ids.add(mediaAssetId);
      }
    }
  }
  return Array.from(ids);
}

