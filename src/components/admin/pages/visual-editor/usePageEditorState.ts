"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  initHistory,
  commitHistory,
  undoHistory,
  redoHistory,
  type HistoryState,
} from "@/lib/grid-cms/editor-history";
import {
  addSection,
  addWidgetToTargetSection,
  copyBreakpointLayout,
  duplicateWidgetInLayout,
  findWidgetById,
  removeSection,
  removeWidgetFromLayout,
  updateSectionSettings,
  updateWidgetAdvanced,
  updateWidgetAnimation,
  updateWidgetPreset,
  updateWidgetProps,
  updateWidgetStyle,
  type WidgetDropCell,
  type WidgetPartialProps,
} from "@/lib/grid-cms/editor-utils";
import type {
  BreakpointName,
  GridPageLayout,
  GridSection,
  GridSectionSettings,
  WidgetType,
} from "@/lib/grid-cms/schema";
import {
  activeLayout as envActiveLayout,
  createEnvelope,
  envAddCanvas,
  envDuplicateActiveCanvas,
  envMoveCanvas,
  envRemoveCanvas,
  envSetBackgroundTransition,
  envSetFlowMode,
  envSetSplitRatio,
  envSetGridDensity,
  envUpdateCanvasSettings,
  serializeForSave,
  setActiveCanvas,
  type EditorDocumentEnvelope,
} from "@/lib/grid-cms/editor-document";
import { getGridDensity } from "@/lib/grid-cms/grid-density";
import {
  getDocumentBackgroundTransition,
  getDocumentFlowMode,
  getSplitRatio,
  type CanvasSettings,
  type DocumentBackgroundTransition,
  type FlowMode,
  type GridDocument,
} from "@/lib/grid-cms/document-model";
import type { DesignAdvanced, DesignStyle } from "@/lib/grid-cms/design-style";
import type { WidgetAnimation } from "@/lib/grid-cms/animation";
import { cardsGridSaveErrorMessage } from "@/lib/grid-cms/cardsgrid-widgets";
import type { EditorUnitConfig } from "./shell/design-unit-editor-context";

export type SaveStatus = "idle" | "saving" | "success" | "error";
export type PublishStatus = "idle" | "publishing" | "success" | "error";
/**
 * Editor zoom as a continuous integer percent (E3). Clamped to
 * [`ZOOM_MIN`, `ZOOM_MAX`] by `editor-zoom`; the controls step / fit it.
 */
export type EditorZoom = number;

export type ConfirmMessages = {
  deleteWidget: string;
  leaveWithoutSaving: string;
  removeSection: string;
  responsiveCopy: string;
};

/** A layout commit accepts either the next layout or an updater of the current. */
type LayoutUpdater =
  | GridPageLayout
  | ((prev: GridPageLayout) => GridPageLayout);

type HistoryAction =
  | { type: "commit"; updater: LayoutUpdater; coalesceKey?: string }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset"; layout: GridPageLayout };

/**
 * Reducer over the layout history. `present` is the live layout. All layout
 * mutations dispatch `commit`; undo/redo walk the stack; `reset` re-seeds it
 * (e.g. after a fresh server load / publish refresh) so history never spans a
 * reload.
 */
function layoutHistoryReducer(
  state: HistoryState<GridPageLayout>,
  action: HistoryAction,
): HistoryState<GridPageLayout> {
  switch (action.type) {
    case "commit": {
      const next =
        typeof action.updater === "function"
          ? action.updater(state.present)
          : action.updater;
      return commitHistory(state, next, { coalesceKey: action.coalesceKey });
    }
    case "undo":
      return undoHistory(state);
    case "redo":
      return redoHistory(state);
    case "reset":
      return initHistory(action.layout);
    default:
      return state;
  }
}

/** Whether keyboard undo/redo should defer to native text editing. */
function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable === true
  );
}

type UsePageEditorStateInput = {
  /** Page id — used only to derive the default page `unit` when none is given. */
  pageId?: string;
  /** The active canvas's layout (== first canvas for a freshly loaded document). */
  initialLayout: GridPageLayout;
  /**
   * M1b: the full multi-canvas document to load (pages). When given, the editor
   * edits the ACTIVE canvas (`initialLayout`) while the other canvases + flow ride
   * along in an envelope. Omitted (components) ⇒ a single-canvas envelope derived
   * from `initialLayout`.
   */
  initialDocument?: GridDocument;
  confirmMessages: ConfirmMessages;
  /**
   * Context-specific save/publish/back behaviour (Phase X5.10). When omitted,
   * a page `unit` is derived from `pageId`, so existing page-editor callers are
   * unchanged.
   */
  unit?: EditorUnitConfig;
};

export function usePageEditorState({
  pageId,
  initialLayout,
  initialDocument,
  confirmMessages,
  unit: inputUnit,
}: UsePageEditorStateInput) {
  const router = useRouter();

  // Default page unit keeps the page editor byte-for-byte identical to before.
  const unit: EditorUnitConfig = inputUnit ?? {
    kind: "page",
    backHref: `/admin/pages/${pageId ?? ""}`,
    layoutSaveUrl: `/admin/pages/${pageId ?? ""}/layout`,
    buildLayoutBody: (nextLayout) => ({ layout: nextLayout }),
    publishUrl: `/admin/pages/${pageId ?? ""}/publish`,
  };

  const [history, dispatch] = useReducer(
    layoutHistoryReducer,
    initialLayout,
    initHistory,
  );
  const layout = history.present;

  // M1b: the multi-canvas envelope. `history.present` (above) is always the
  // ACTIVE canvas's layout — the entire existing editing machinery is untouched.
  // The envelope carries the OTHER canvases + flow; its active canvas is synced
  // from `layout` at every canvas op + at save time (see `serializeForSave`).
  const [envelope, setEnvelope] = useState<EditorDocumentEnvelope>(() =>
    createEnvelope(initialDocument ?? initialLayout),
  );
  // Live mirror so the global keyboard listener (registered once) can read the
  // current undo/redo availability without re-subscribing each render.
  const historyRef = useRef(history);
  historyRef.current = history;

  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    unit.initialSelectFirstSection
      ? (initialLayout.sections.at(0)?.id ?? null)
      : null,
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [publishStatus, setPublishStatus] = useState<PublishStatus>("idle");
  const [isDirty, setIsDirty] = useState(false);
  const [activeBreakpoint, setActiveBreakpoint] =
    useState<BreakpointName>("desktop");
  const [zoom, setZoom] = useState<EditorZoom>(100);

  const selectedWidgetMatch = selectedWidgetId
    ? findWidgetById(layout, selectedWidgetId)
    : null;
  const selectedSection = selectedSectionId
    ? layout.sections.find((section) => section.id === selectedSectionId) ??
      null
    : null;
  const selectedSectionIndex = selectedSectionId
    ? layout.sections.findIndex((section) => section.id === selectedSectionId)
    : -1;

  useEffect(() => {
    dispatch({ type: "reset", layout: initialLayout });
    setEnvelope(createEnvelope(initialDocument ?? initialLayout));
    setSelectedWidgetId(null);
    setSelectedSectionId(
      unit.initialSelectFirstSection
        ? (initialLayout.sections.at(0)?.id ?? null)
        : null,
    );
    setSaveStatus("idle");
    setIsDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLayout, initialDocument]);

  // Keyboard undo/redo (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y). Registered once;
  // defers to native editing when focus is in an input/textarea/contenteditable.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;
      const key = event.key.toLowerCase();
      const isUndo = key === "z" && !event.shiftKey;
      const isRedo = (key === "z" && event.shiftKey) || key === "y";
      if (!isUndo && !isRedo) return;
      if (isEditableTarget(event.target)) return;
      event.preventDefault();
      if (isRedo) {
        if (historyRef.current.future.length > 0) {
          dispatch({ type: "redo" });
          setIsDirty(true);
          setSaveStatus("idle");
        }
      } else if (historyRef.current.past.length > 0) {
        dispatch({ type: "undo" });
        setIsDirty(true);
        setSaveStatus("idle");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!isDirty) return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  function markDirty() {
    setIsDirty(true);
    setSaveStatus("idle");
  }

  /**
   * The single layout-write entry point: records history (with optional
   * coalescing) and marks the editor dirty. Every mutation below goes through
   * this so undo/redo covers them all.
   */
  function commitLayout(updater: LayoutUpdater, coalesceKey?: string) {
    dispatch({ type: "commit", updater, coalesceKey });
    markDirty();
  }

  /** Generic canvas layout change (RGL drag/resize/move, nested edits). Rapid
   *  changes during one gesture coalesce into a single undo step. */
  function updateLayout(nextLayout: GridPageLayout) {
    commitLayout(nextLayout, "canvas-layout");
  }

  function undo() {
    if (historyRef.current.past.length === 0) return;
    dispatch({ type: "undo" });
    markDirty();
  }

  function redo() {
    if (historyRef.current.future.length === 0) return;
    dispatch({ type: "redo" });
    markDirty();
  }

  function selectWidget(widgetId: string) {
    const match = findWidgetById(layout, widgetId);
    setSelectedWidgetId(widgetId);
    setSelectedSectionId(match?.sectionId ?? null);
  }

  function selectSection(sectionId: string) {
    setSelectedSectionId(sectionId);
    setSelectedWidgetId(null);
  }

  function clearSelection() {
    setSelectedSectionId(null);
    setSelectedWidgetId(null);
  }

  function addWidget(
    widgetType: WidgetType,
    targetSectionId = selectedSectionId,
    dropCell?: WidgetDropCell,
  ) {
    const result = addWidgetToTargetSection(
      layout,
      targetSectionId,
      widgetType,
      dropCell,
    );

    commitLayout(result.layout);
    setSelectedSectionId(result.sectionId);
    setSelectedWidgetId(result.widgetId);
  }

  function appendSection() {
    const nextLayout = addSection(layout);
    const newSection = nextLayout.sections[nextLayout.sections.length - 1];

    commitLayout(nextLayout);
    setSelectedSectionId(newSection?.id ?? null);
    setSelectedWidgetId(null);
  }

  /**
   * Appends pre-cloned sections (from cloneSectionsForPatternInsert) to the
   * current layout, marks the layout dirty, and selects the first inserted
   * section.  Callers are responsible for cloning — this function does NOT
   * clone IDs itself.
   *
   * Phase 6AD — pattern insertion.
   */
  function insertSectionsFromPattern(sections: GridSection[]) {
    const nextLayout: GridPageLayout = {
      ...layout,
      sections: [...layout.sections, ...sections],
    };
    commitLayout(nextLayout);
    const insertedSection = sections.at(0);
    if (insertedSection) {
      setSelectedSectionId(insertedSection.id);
      setSelectedWidgetId(null);
    }
  }

  /**
   * Inserts an existing reusable component into the page as a single SEALED
   * `componentInstance` widget (Phase X5.7).
   *
   * This is NOT pattern insertion:
   *   - It does NOT clone the component's layout into the page.
   *   - It adds one outer grid item whose props reference the component by id.
   *   - The component's internal widgets are sealed/read-only in the host page.
   *
   * Placement reuses `addWidgetToTargetSection` so the new widget gets the
   * standard componentInstance default placement across all breakpoints, then
   * `updateWidgetProps` writes the `componentId` + `label` reference.
   */
  function insertComponentInstance(
    componentId: string,
    label: string,
    targetSectionId: string | null = selectedSectionId,
  ) {
    const trimmedId = componentId.trim();
    if (!trimmedId) return null;

    const result = addWidgetToTargetSection(
      layout,
      targetSectionId,
      "componentInstance",
    );
    const withProps = updateWidgetProps(result.layout, result.widgetId, {
      componentId: trimmedId,
      label: label.trim() || undefined,
    });

    commitLayout(withProps);
    setSelectedSectionId(result.sectionId);
    setSelectedWidgetId(result.widgetId);

    return { sectionId: result.sectionId, widgetId: result.widgetId };
  }

  function updateSelectedSectionSettings(
    nextSettings: Partial<GridSectionSettings>,
  ) {
    if (!selectedSectionId) return;
    const sectionId = selectedSectionId;

    commitLayout(
      (current) => updateSectionSettings(current, sectionId, nextSettings),
      `section:${sectionId}`,
    );
  }

  function removeSelectedSection() {
    if (!selectedSectionId || layout.sections.length <= 1) return;
    if (!window.confirm(confirmMessages.removeSection)) return;

    const remainingSections = layout.sections.filter(
      (section) => section.id !== selectedSectionId,
    );
    const nextLayout = removeSection(layout, selectedSectionId);

    commitLayout(nextLayout);
    setSelectedSectionId(remainingSections.at(0)?.id ?? null);
    setSelectedWidgetId(null);
  }

  function copyBreakpoint(from: BreakpointName, to: BreakpointName) {
    if (!window.confirm(confirmMessages.responsiveCopy)) return;

    const nextLayout = copyBreakpointLayout({ layout, from, to });
    commitLayout(nextLayout);
    setActiveBreakpoint(to);
  }

  function updateSelectedWidgetProps(nextProps: WidgetPartialProps) {
    if (!selectedWidgetId) return;
    const widgetId = selectedWidgetId;

    commitLayout(
      (current) => updateWidgetProps(current, widgetId, nextProps),
      `props:${widgetId}`,
    );
  }

  /**
   * Update a specific widget's props by id (Phase B on-canvas editing — e.g.
   * picking an image on the canvas). Undoable; coalesced per widget so rapid
   * edits of the same widget collapse into one step.
   */
  function updateWidgetPropsById(widgetId: string, nextProps: WidgetPartialProps) {
    commitLayout(
      (current) => updateWidgetProps(current, widgetId, nextProps),
      `props:${widgetId}`,
    );
  }

  /**
   * Phase C — id-based style / preset updates for the contextual design toolbar.
   * Undoable; coalesced per widget so dragging through swatches is one undo step.
   */
  function updateWidgetStyleById(
    widgetId: string,
    nextStyle: Partial<DesignStyle> | undefined,
  ) {
    commitLayout(
      (current) => updateWidgetStyle(current, widgetId, nextStyle),
      `style:${widgetId}`,
    );
  }
  function updateWidgetPresetById(widgetId: string, nextPresetId: string | undefined) {
    commitLayout(
      (current) => updateWidgetPreset(current, widgetId, nextPresetId),
      `preset:${widgetId}`,
    );
  }

  function updateSelectedWidgetStyle(nextStyle: Partial<DesignStyle> | undefined) {
    if (!selectedWidgetId) return;
    const widgetId = selectedWidgetId;

    commitLayout(
      (current) => updateWidgetStyle(current, widgetId, nextStyle),
      `style:${widgetId}`,
    );
  }

  function updateSelectedWidgetAdvanced(
    nextAdvanced: Partial<DesignAdvanced> | undefined,
  ) {
    if (!selectedWidgetId) return;
    const widgetId = selectedWidgetId;

    commitLayout(
      (current) => updateWidgetAdvanced(current, widgetId, nextAdvanced),
      `advanced:${widgetId}`,
    );
  }

  function updateSelectedWidgetAnimation(
    nextAnimation: WidgetAnimation | undefined,
  ) {
    if (!selectedWidgetId) return;
    const widgetId = selectedWidgetId;

    commitLayout(
      (current) => updateWidgetAnimation(current, widgetId, nextAnimation),
      `animation:${widgetId}`,
    );
  }

  function updateSelectedWidgetPreset(nextPresetId: string | undefined) {
    if (!selectedWidgetId) return;
    const widgetId = selectedWidgetId;

    commitLayout(
      (current) => updateWidgetPreset(current, widgetId, nextPresetId),
      `preset:${widgetId}`,
    );
  }

  /**
   * Duplicate a specific widget by id (canvas toolbar / context menu). DISCRETE
   * history step (no coalesceKey — never merges with an adjacent drag), and it
   * selects the NEW copy. Selection is set from `result.layout` (the layout that
   * WILL be committed) rather than the pre-commit `layout`, so the new id resolves
   * correctly and selection never lands on `null`/the section.
   */
  function duplicateWidgetById(widgetId: string) {
    const result = duplicateWidgetInLayout(layout, widgetId);
    if (!result) return;

    commitLayout(result.layout);
    setSelectedSectionId(result.sectionId);
    setSelectedWidgetId(result.widgetId);
  }

  /**
   * Delete a specific widget by id (canvas toolbar / context menu). Immediate —
   * NO confirm dialog — because it is a DISCRETE undo step and Ctrl/Cmd+Z
   * restores it (owner direction). Reselects the host section.
   */
  function deleteWidgetById(widgetId: string) {
    const match = findWidgetById(layout, widgetId);
    if (!match) return;

    commitLayout(removeWidgetFromLayout(layout, widgetId));
    setSelectedSectionId(match.sectionId);
    setSelectedWidgetId(null);
  }

  function duplicateSelectedWidget() {
    if (!selectedWidgetId) return;
    duplicateWidgetById(selectedWidgetId);
  }

  // Delete is immediate everywhere now (no confirm) — undo restores it.
  function deleteSelectedWidget() {
    if (!selectedWidgetId) return;
    deleteWidgetById(selectedWidgetId);
  }

  function backToSettings() {
    if (!isDirty || window.confirm(confirmMessages.leaveWithoutSaving)) {
      router.push(unit.backHref);
    }
  }

  async function saveDraft(): Promise<boolean> {
    setSaveStatus("saving");

    try {
      const response = await fetch(unit.layoutSaveUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // M1b: serialize the whole document. Single-canvas + vertical flow yields
        // a v1 `{version:1,sections}` (byte-identical to before); multi-canvas /
        // non-vertical flow yields the v2 document.
        body: JSON.stringify(unit.buildLayoutBody(serializeForSave(envelope, layout))),
      });
      const result = (await response.json()) as { ok?: boolean; error?: string };

      if (!response.ok || !result.ok) {
        // X7N-E: surface a specific Hebrew message for CardsGrid linked-Card
        // validation failures; other failures fall back to the generic chip.
        setSaveErrorMessage(cardsGridSaveErrorMessage(result?.error));
        setSaveStatus("error");
        return false;
      }

      setSaveErrorMessage(null);
      // Lets the caller read the save response (e.g. component version bump)
      // without a router.refresh() that would reset selection.
      unit.onSaveSuccessJson?.(result);
      setSaveStatus("success");
      setIsDirty(false);
      // Note: router.refresh() is intentionally NOT called here.
      // Draft saves do not change any server-visible state (title, status,
      // published layout). Calling router.refresh() after every save would
      // trigger the [initialLayout] useEffect unnecessarily, resetting the
      // user's widget/section selection mid-session.
      // router.refresh() is called by publishPage() after a successful publish
      // so the status chip ("draft" → "published") updates at the right time.
      return true;
    } catch {
      setSaveStatus("error");
      return false;
    }
  }

  async function publishPage() {
    // Publish only exists for contexts that provide a publish endpoint (pages).
    if (!unit.publishUrl) return;

    // Save draft first if there are unsaved changes.
    // saveDraft() does NOT call router.refresh(), so there is no premature
    // state reset or double-refresh during the publish flow.
    if (isDirty) {
      const saved = await saveDraft();
      if (!saved) {
        // Save failed — stop. publishStatus stays "idle" so the button
        // returns to normal and the save-error state is visible.
        return;
      }
    }

    setPublishStatus("publishing");
    try {
      const response = await fetch(unit.publishUrl, {
        method: "POST",
      });
      const result = (await response.json()) as { ok?: boolean };

      if (!response.ok || !result.ok) {
        setPublishStatus("error");
        return;
      }

      setPublishStatus("success");
      // Single router.refresh() at the end of the publish flow.
      // This updates the status chip ("draft" → "published") and re-syncs
      // server data without the double-refresh that caused stuck states.
      router.refresh();
    } catch {
      setPublishStatus("error");
    }
  }

  // ── Multi-canvas (M1b) ────────────────────────────────────────────────────
  // Each op syncs the current active layout into the envelope first (via the
  // env* helpers), then resets history to the new active canvas. Undo history is
  // intentionally scoped to a single canvas (it does not span a canvas switch).
  function loadCanvas(next: EditorDocumentEnvelope, markDirty: boolean) {
    setEnvelope(next);
    dispatch({ type: "reset", layout: envActiveLayout(next) });
    setSelectedWidgetId(null);
    setSelectedSectionId(null);
    if (markDirty) setIsDirty(true);
  }
  function switchCanvas(index: number) {
    if (index === envelope.activeIndex) return;
    loadCanvas(setActiveCanvas(envelope, layout, index), false);
  }
  function addCanvas() {
    loadCanvas(envAddCanvas(envelope, layout), true);
  }
  function duplicateActiveCanvas() {
    loadCanvas(envDuplicateActiveCanvas(envelope, layout), true);
  }
  function removeCanvas(canvasId: string) {
    loadCanvas(envRemoveCanvas(envelope, layout, canvasId), true);
  }
  function moveCanvas(index: number, delta: number) {
    loadCanvas(envMoveCanvas(envelope, layout, index, delta), true);
  }
  // Settings / flow do not change the active layout, so they keep the current
  // editing + history state (no reset) — just sync the envelope and mark dirty.
  function updateActiveCanvasSettings(patch: Partial<CanvasSettings>) {
    const id = envelope.document.canvases[envelope.activeIndex].id;
    setEnvelope(envUpdateCanvasSettings(envelope, layout, id, patch));
    setIsDirty(true);
  }
  function setFlowMode(mode: FlowMode) {
    setEnvelope(envSetFlowMode(envelope, layout, mode));
    setIsDirty(true);
  }
  function setBackgroundTransition(value: "none" | DocumentBackgroundTransition) {
    setEnvelope(envSetBackgroundTransition(envelope, layout, value));
    setIsDirty(true);
  }
  function setSplitRatio(ratio: number) {
    setEnvelope(envSetSplitRatio(envelope, layout, ratio));
    setIsDirty(true);
  }
  // C1b (#18): rescaling density changes the ACTIVE canvas's placements, so it
  // reloads (re-seeds editor + history) via loadCanvas — like the canvas ops.
  function setGridDensity(target: 12 | 24) {
    loadCanvas(envSetGridDensity(envelope, layout, target), true);
  }

  return {
    activeBreakpoint,
    addSection: appendSection,
    addWidget,
    backToSettings,
    // Multi-canvas (M1b)
    canvases: envelope.document.canvases.map((c) => ({
      id: c.id,
      name: c.settings?.name,
      heightMode: c.settings?.heightMode,
      fixedPx: c.settings?.fixedPx,
      background: c.settings?.background,
      backgroundImage: c.settings?.backgroundImage,
      entrance: c.settings?.entrance,
      entranceTrigger: c.settings?.entranceTrigger,
    })),
    activeCanvasIndex: envelope.activeIndex,
    flowMode: getDocumentFlowMode(envelope.document),
    backgroundTransition: getDocumentBackgroundTransition(envelope.document),
    splitRatio: getSplitRatio(envelope.document),
    gridDensity: getGridDensity(envelope.document),
    switchCanvas,
    addCanvas,
    duplicateActiveCanvas,
    removeCanvas,
    moveCanvas,
    updateActiveCanvasSettings,
    setFlowMode,
    setBackgroundTransition,
    setSplitRatio,
    setGridDensity,
    canRedo: history.future.length > 0,
    canUndo: history.past.length > 0,
    clearSelection,
    copyBreakpointLayout: copyBreakpoint,
    deleteSelectedWidget,
    duplicateSelectedWidget,
    deleteWidgetById,
    duplicateWidgetById,
    updateWidgetPropsById,
    updateWidgetStyleById,
    updateWidgetPresetById,
    insertComponentInstance,
    insertSectionsFromPattern,
    isDirty,
    layout,
    publishPage,
    publishStatus,
    redo,
    removeSelectedSection,
    saveDraft,
    saveStatus,
    saveErrorMessage,
    selectedSection,
    selectedSectionId,
    selectedSectionIndex,
    selectedWidgetId,
    selectedWidgetMatch,
    selectSection,
    selectWidget,
    setActiveBreakpoint,
    setZoom,
    undo,
    updateLayout,
    updateSelectedSectionSettings,
    updateSelectedWidgetAdvanced,
    updateSelectedWidgetAnimation,
    updateSelectedWidgetPreset,
    updateSelectedWidgetProps,
    updateSelectedWidgetStyle,
    zoom,
  };
}
