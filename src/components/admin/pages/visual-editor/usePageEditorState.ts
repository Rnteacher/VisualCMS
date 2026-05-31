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
  updateWidgetProps,
  type WidgetPartialProps,
} from "@/lib/grid-cms/editor-utils";
import type {
  BreakpointName,
  GridPageLayout,
  GridSection,
  GridSectionSettings,
  WidgetType,
} from "@/lib/grid-cms/schema";

export type SaveStatus = "idle" | "saving" | "success" | "error";
export type PublishStatus = "idle" | "publishing" | "success" | "error";
export type EditorZoom = 100 | 75 | 50;

type ConfirmMessages = {
  deleteWidget: string;
  leaveWithoutSaving: string;
  removeSection: string;
  responsiveCopy: string;
};

type UsePageEditorStateInput = {
  pageId: string;
  initialLayout: GridPageLayout;
  confirmMessages: ConfirmMessages;
};

export function usePageEditorState({
  pageId,
  initialLayout,
  confirmMessages,
}: UsePageEditorStateInput) {
  const router = useRouter();
  const [layout, setLayout] = useState<GridPageLayout>(initialLayout);
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null,
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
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
    setSelectedSectionId(null);
    setSaveStatus("idle");
    setIsDirty(false);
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
    const firstInserted = sections[0];
    if (firstInserted) {
      setSelectedSectionId(firstInserted.id);
      setSelectedWidgetId(null);
    }
    markDirty();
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
    setSelectedSectionId(remainingSections[0]?.id ?? null);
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
      router.push(`/admin/pages/${pageId}`);
    }
  }

  async function saveDraft(): Promise<boolean> {
    setSaveStatus("saving");

    try {
      const response = await fetch(`/admin/pages/${pageId}/layout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ layout }),
      });
      const result = (await response.json()) as { ok?: boolean };

      if (!response.ok || !result.ok) {
        setSaveStatus("error");
        return false;
      }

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
      const response = await fetch(`/admin/pages/${pageId}/publish`, {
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
    insertSectionsFromPattern,
    isDirty,
    layout,
    publishPage,
    publishStatus,
    removeSelectedSection,
    saveDraft,
    saveStatus,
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
    updateSelectedWidgetProps,
    zoom,
  };
}
