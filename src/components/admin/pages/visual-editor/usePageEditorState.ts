"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
  updateWidgetProps,
  updateWidgetStyle,
  type WidgetPartialProps,
} from "@/lib/grid-cms/editor-utils";
import type {
  BreakpointName,
  GridPageLayout,
  GridSection,
  GridSectionSettings,
  WidgetType,
} from "@/lib/grid-cms/schema";
import type { DesignAdvanced, DesignStyle } from "@/lib/grid-cms/design-style";
import { cardsGridSaveErrorMessage } from "@/lib/grid-cms/cardsgrid-widgets";
import type { EditorUnitConfig } from "./shell/design-unit-editor-context";

export type SaveStatus = "idle" | "saving" | "success" | "error";
export type PublishStatus = "idle" | "publishing" | "success" | "error";
export type EditorZoom = 100 | 75 | 50;

export type ConfirmMessages = {
  deleteWidget: string;
  leaveWithoutSaving: string;
  removeSection: string;
  responsiveCopy: string;
};

type UsePageEditorStateInput = {
  /** Page id — used only to derive the default page `unit` when none is given. */
  pageId?: string;
  initialLayout: GridPageLayout;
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

  const [layout, setLayout] = useState<GridPageLayout>(initialLayout);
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
    setLayout(initialLayout);
    setSelectedWidgetId(null);
    setSelectedSectionId(
      unit.initialSelectFirstSection
        ? (initialLayout.sections.at(0)?.id ?? null)
        : null,
    );
    setSaveStatus("idle");
    setIsDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLayout]);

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

  function updateLayout(nextLayout: GridPageLayout) {
    setLayout(nextLayout);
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

  function addWidget(widgetType: WidgetType, targetSectionId = selectedSectionId) {
    const result = addWidgetToTargetSection(layout, targetSectionId, widgetType);

    setLayout(result.layout);
    setSelectedSectionId(result.sectionId);
    setSelectedWidgetId(result.widgetId);
    markDirty();
  }

  function appendSection() {
    const nextLayout = addSection(layout);
    const newSection = nextLayout.sections[nextLayout.sections.length - 1];

    setLayout(nextLayout);
    setSelectedSectionId(newSection?.id ?? null);
    setSelectedWidgetId(null);
    markDirty();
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
    setLayout(nextLayout);
    const insertedSection = sections.at(0);
    if (insertedSection) {
      setSelectedSectionId(insertedSection.id);
      setSelectedWidgetId(null);
    }
    markDirty();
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

    setLayout(withProps);
    setSelectedSectionId(result.sectionId);
    setSelectedWidgetId(result.widgetId);
    markDirty();

    return { sectionId: result.sectionId, widgetId: result.widgetId };
  }

  function updateSelectedSectionSettings(
    nextSettings: Partial<GridSectionSettings>,
  ) {
    if (!selectedSectionId) return;

    setLayout((current) =>
      updateSectionSettings(current, selectedSectionId, nextSettings),
    );
    markDirty();
  }

  function removeSelectedSection() {
    if (!selectedSectionId || layout.sections.length <= 1) return;
    if (!window.confirm(confirmMessages.removeSection)) return;

    const remainingSections = layout.sections.filter(
      (section) => section.id !== selectedSectionId,
    );
    const nextLayout = removeSection(layout, selectedSectionId);

    setLayout(nextLayout);
    setSelectedSectionId(remainingSections.at(0)?.id ?? null);
    setSelectedWidgetId(null);
    markDirty();
  }

  function copyBreakpoint(from: BreakpointName, to: BreakpointName) {
    if (!window.confirm(confirmMessages.responsiveCopy)) return;

    const nextLayout = copyBreakpointLayout({ layout, from, to });
    setLayout(nextLayout);
    setActiveBreakpoint(to);
    markDirty();
  }

  function updateSelectedWidgetProps(nextProps: WidgetPartialProps) {
    if (!selectedWidgetId) return;

    setLayout((current) =>
      updateWidgetProps(current, selectedWidgetId, nextProps),
    );
    markDirty();
  }

  function updateSelectedWidgetStyle(nextStyle: Partial<DesignStyle> | undefined) {
    if (!selectedWidgetId) return;

    setLayout((current) =>
      updateWidgetStyle(current, selectedWidgetId, nextStyle),
    );
    markDirty();
  }

  function updateSelectedWidgetAdvanced(
    nextAdvanced: Partial<DesignAdvanced> | undefined,
  ) {
    if (!selectedWidgetId) return;

    setLayout((current) =>
      updateWidgetAdvanced(current, selectedWidgetId, nextAdvanced),
    );
    markDirty();
  }

  function duplicateSelectedWidget() {
    if (!selectedWidgetId) return;

    const result = duplicateWidgetInLayout(layout, selectedWidgetId);
    if (!result) return;

    setLayout(result.layout);
    setSelectedSectionId(result.sectionId);
    setSelectedWidgetId(result.widgetId);
    markDirty();
  }

  function deleteSelectedWidget() {
    if (!selectedWidgetId) return;
    const match = findWidgetById(layout, selectedWidgetId);
    if (!match) {
      setSelectedWidgetId(null);
      return;
    }
    if (!window.confirm(confirmMessages.deleteWidget)) return;

    setLayout(removeWidgetFromLayout(layout, selectedWidgetId));
    setSelectedSectionId(match.sectionId);
    setSelectedWidgetId(null);
    markDirty();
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
        body: JSON.stringify(unit.buildLayoutBody(layout)),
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

  return {
    activeBreakpoint,
    addSection: appendSection,
    addWidget,
    backToSettings,
    clearSelection,
    copyBreakpointLayout: copyBreakpoint,
    deleteSelectedWidget,
    duplicateSelectedWidget,
    insertComponentInstance,
    insertSectionsFromPattern,
    isDirty,
    layout,
    publishPage,
    publishStatus,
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
    updateLayout,
    updateSelectedSectionSettings,
    updateSelectedWidgetAdvanced,
    updateSelectedWidgetProps,
    updateSelectedWidgetStyle,
    zoom,
  };
}
