"use client";

import { useState } from "react";
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { StructuredLayoutEditor } from "./StructuredLayoutEditor";
import { GridVisualEditor } from "./visual-editor/GridVisualEditor";

type EditorMode = "structured" | "visual";

type Props = {
  pageId: string;
  initialLayout: GridPageLayout;
};

export function PageLayoutEditorTabs({ pageId, initialLayout }: Props) {
  const [mode, setMode] = useState<EditorMode>("structured");
  const t = he.admin.pages.detail.editorTabs;

  const tabs: Array<{
    mode: EditorMode;
    label: string;
    description: string;
  }> = [
    {
      mode: "structured",
      label: t.structuredTab,
      description: t.structuredDescription,
    },
    {
      mode: "visual",
      label: t.visualTab,
      description: t.visualDescription,
    },
  ];

  return (
    <section
      dir="rtl"
      className="space-y-4 rounded-lg border border-zinc-200 bg-white p-5 shadow-sm"
    >
      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-950">{t.title}</h2>
        <p className="max-w-3xl text-sm leading-6 text-zinc-600">{t.note}</p>
        <p className="text-sm font-medium text-amber-700">
          {t.unsavedChangesNote}
        </p>
      </div>

      <div
        className="grid gap-2 rounded-lg bg-zinc-100 p-1 sm:grid-cols-2"
        role="tablist"
        aria-label={t.title}
      >
        {tabs.map((tab) => {
          const isSelected = mode === tab.mode;

          return (
            <button
              key={tab.mode}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setMode(tab.mode)}
              className={`rounded-md border px-4 py-3 text-right transition-colors ${
                isSelected
                  ? "border-zinc-900 bg-white text-zinc-950 shadow-sm"
                  : "border-transparent text-zinc-600 hover:bg-white/70 hover:text-zinc-950"
              }`}
            >
              <span className="block text-sm font-semibold">{tab.label}</span>
              <span className="mt-1 block text-xs leading-5">
                {tab.description}
              </span>
            </button>
          );
        })}
      </div>

      {mode === "structured" ? (
        <StructuredLayoutEditor pageId={pageId} initialLayout={initialLayout} />
      ) : (
        <GridVisualEditor pageId={pageId} initialLayout={initialLayout} />
      )}
    </section>
  );
}
