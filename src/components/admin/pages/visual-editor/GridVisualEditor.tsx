"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { GridPageLayout, GridSection } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { GridVisualSectionEditor } from "./GridVisualSectionEditor";

type SaveStatus = "idle" | "saving" | "success" | "error";

type Props = {
  pageId: string;
  initialLayout: GridPageLayout;
};

export function GridVisualEditor({ pageId, initialLayout }: Props) {
  const router = useRouter();
  const [localLayout, setLocalLayout] =
    useState<GridPageLayout>(initialLayout);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const t = he.admin.pages.detail.visualEditor;
  const hasSections = localLayout.sections.length > 0;
  const totalWidgets = localLayout.sections.reduce(
    (count, section) => count + section.widgets.length,
    0,
  );

  useEffect(() => {
    setLocalLayout(initialLayout);
    setSaveStatus("idle");
  }, [initialLayout]);

  function handleSectionChange(sectionId: string, nextSection: GridSection) {
    setLocalLayout((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === sectionId ? nextSection : section,
      ),
    }));
    setSaveStatus("idle");
  }

  async function handleSave() {
    setSaveStatus("saving");

    try {
      const response = await fetch(`/admin/pages/${pageId}/layout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ layout: localLayout }),
      });
      const result = (await response.json()) as { ok?: boolean };

      if (!response.ok || !result.ok) {
        setSaveStatus("error");
        return;
      }

      setSaveStatus("success");
      router.refresh();
    } catch {
      setSaveStatus("error");
    }
  }

  return (
    <section
      dir="rtl"
      className="space-y-4 rounded-lg border border-sky-200 bg-sky-50 p-5"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-zinc-950">{t.title}</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-zinc-600">
            {t.dragResizeNote}
          </p>
          <p className="mt-1 text-sm font-medium text-sky-800">
            {t.allSectionsNote}
          </p>
          <p className="mt-1 text-sm font-medium text-sky-800">
            {t.desktopOnlyNote}
          </p>
          <p className="mt-2 text-sm text-zinc-700">
            {t.totalSections}: {localLayout.sections.length} /{" "}
            {t.totalWidgets}: {totalWidgets}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={saveStatus === "saving"}
            className="rounded-md border border-sky-700 bg-sky-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-600 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
          >
            {saveStatus === "saving" ? t.saving : t.saveDraft}
          </button>
          {saveStatus === "success" ? (
            <p className="text-sm font-medium text-emerald-700">{t.saved}</p>
          ) : null}
          {saveStatus === "error" ? (
            <p className="text-sm font-medium text-red-700">{t.saveFailed}</p>
          ) : null}
        </div>
      </div>

      {!hasSections ? (
        <div className="rounded-md border border-dashed border-zinc-300 bg-white py-8 text-center text-sm text-zinc-500">
          {t.emptyState}
        </div>
      ) : (
        <div className="space-y-4">
          {localLayout.sections.map((section, index) => (
            <GridVisualSectionEditor
              key={section.id}
              section={section}
              sectionIndex={index}
              onSectionChange={(nextSection) =>
                handleSectionChange(section.id, nextSection)
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
