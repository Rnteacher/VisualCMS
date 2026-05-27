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
  GridSectionSettings,
  WidgetType,
} from "@/lib/grid-cms/schema";

export type SaveStatus = "idle" | "saving" | "success" | "error";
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

  async function saveDraft() {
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
        return;
      }

      setSaveStatus("success");
      setIsDirty(false);
      router.refresh();
    } catch {
      setSaveStatus("error");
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
    isDirty,
    layout,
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
