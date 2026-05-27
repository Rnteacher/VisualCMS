"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { he } from "@/lib/i18n/he";

type InspectorTab = "content" | "design" | "advanced";

const TABS: InspectorTab[] = ["content", "design", "advanced"];

type Props = {
  children: ReactNode;
};

/**
 * Minimal inspector tab shell for the widget editor.
 *
 * Content tab: renders children (the existing widget-specific editor).
 * Design tab: placeholder — no controls yet.
 * Advanced tab: placeholder — no controls yet.
 *
 * Tab state resets to "content" when the parent remounts (i.e. on widget
 * selection change, because VisualPageEditorShell passes key={widget.id}).
 */
export function InspectorTabs({ children }: Props) {
  const [activeTab, setActiveTab] = useState<InspectorTab>("content");
  const t = he.admin.pages.detail.fullScreenEditor.inspectorTabs;

  return (
    <div>
      {/* Tab bar */}
      <div role="tablist" className="flex border-b border-zinc-200">
        {TABS.map((tab) => (
          <button
            key={tab}
            role="tab"
            type="button"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-2 text-xs font-medium transition-colors ${
              activeTab === tab
                ? "border-b-2 border-indigo-600 text-indigo-700"
                : "text-zinc-500 hover:text-zinc-700"
            }`}
          >
            {t[tab]}
          </button>
        ))}
      </div>

      {/* Tab panel */}
      <div role="tabpanel" className="mt-3">
        {activeTab === "content" ? (
          children
        ) : activeTab === "design" ? (
          <p className="rounded-md border border-dashed border-zinc-200 bg-zinc-50 px-3 py-4 text-xs leading-5 text-zinc-500">
            {t.designPlaceholder}
          </p>
        ) : (
          <p className="rounded-md border border-dashed border-zinc-200 bg-zinc-50 px-3 py-4 text-xs leading-5 text-zinc-500">
            {t.advancedPlaceholder}
          </p>
        )}
      </div>
    </div>
  );
}
