"use client";

/**
 * EditorSectionsDock — Phase 7B
 *
 * Bottom dock of section thumbnail cards, matching the Claude Design mockup.
 * Shows all sections in the current layout as horizontally scrollable mini-cards.
 * Clicking a card selects that section in the editor.
 * "Add section" button wired to existing addSection behavior.
 *
 * Thumbnails are abstract SVG placeholders (no live rendering) — visual parity
 * with the mockup, not real thumbnails.
 *
 * All display strings come from he.ts — no Hebrew is hard-coded here.
 * Owns no local state; all data comes from props.
 */

import type { GridSection, WidgetType } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const t = he.admin.pages.detail.fullScreenEditor;
const dockT = t.sectionsDock;
const widgetLabels = he.admin.pages.detail.structuredEditor.widgetLabels;
const visualEditorT = he.admin.pages.detail.visualEditor;

// Accent colors cycling per section index
const ACCENT_COLORS = [
  "#6366f1", // indigo
  "#0ea5e9", // sky
  "#10b981", // emerald
  "#f97316", // orange
  "#ec4899", // pink
  "#8b5cf6", // violet
];

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  sections: GridSection[];
  selectedSectionId: string | null;
  onSelectSection: (sectionId: string) => void;
  onAddSection: () => void;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function EditorSectionsDock({
  sections,
  selectedSectionId,
  onSelectSection,
  onAddSection,
}: Props) {
  return (
    <div className="shrink-0 border-t border-gray-200 bg-white">
      {/* Dock header */}
      <div className="flex items-center justify-between px-4 py-2">
        <div className="flex items-center gap-2">
          <p className="text-[12.5px] font-bold text-slate-800">
            {dockT.title}
          </p>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-500">
            {sections.length} {dockT.sectionsCount}
          </span>
        </div>
        <button
          type="button"
          onClick={onAddSection}
          className="flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11.5px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
        >
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          {t.addSection}
        </button>
      </div>

      {/* Section thumbnails */}
      {sections.length === 0 ? (
        <p className="px-4 pb-3 text-[11.5px] text-slate-400">
          {t.noSectionSelected}
        </p>
      ) : (
        <div className="flex gap-3 overflow-x-auto px-4 pb-3">
          {sections.map((section, index) => {
            const isActive = section.id === selectedSectionId;
            const accent = ACCENT_COLORS[index % ACCENT_COLORS.length];
            return (
              <SectionThumb
                key={section.id}
                section={section}
                index={index}
                isActive={isActive}
                accent={accent}
                onClick={() => onSelectSection(section.id)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section thumbnail card
// ---------------------------------------------------------------------------

function SectionThumb({
  section,
  index,
  isActive,
  accent,
  onClick,
}: {
  section: GridSection;
  index: number;
  isActive: boolean;
  accent: string;
  onClick: () => void;
}) {
  // First widget type in the section (for icon hint)
  const firstWidgetType: WidgetType | null =
    section.widgets.length > 0 ? section.widgets[0].type : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group shrink-0 cursor-pointer"
    >
      {/* Thumbnail card */}
      <div
        className="relative overflow-hidden rounded-lg bg-white transition-all"
        style={{
          width: 120,
          height: 72,
          border: isActive
            ? `2px solid ${accent}`
            : "2px solid #e5e7eb",
          boxShadow: isActive
            ? `0 0 0 3px ${accent}33`
            : "0 1px 2px rgba(0,0,0,0.04)",
        }}
      >
        {/* Abstract mini-preview */}
        <MiniPreview
          accent={accent}
          widgetType={firstWidgetType}
          widgetCount={section.widgets.length}
        />

        {/* Index badge */}
        <div
          className="absolute start-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white"
          style={{ background: isActive ? accent : "rgba(0,0,0,0.45)" }}
        >
          {String(index + 1).padStart(2, "0")}
        </div>
      </div>

      {/* Label */}
      <p
        className="mt-1.5 text-center text-[11px] transition-colors"
        style={{
          color: isActive ? "#0f172a" : "#94a3b8",
          fontWeight: isActive ? 600 : 500,
        }}
      >
        {visualEditorT.sectionLabel} {index + 1}
        {firstWidgetType && section.widgets.length > 0 && (
          <span className="block text-[10px] text-slate-400">
            {widgetLabels[firstWidgetType]}
            {section.widgets.length > 1 &&
              ` +${section.widgets.length - 1}`}
          </span>
        )}
      </p>
    </button>
  );
}

// Abstract mini-preview inside the thumbnail
function MiniPreview({
  accent,
  widgetType,
  widgetCount,
}: {
  accent: string;
  widgetType: WidgetType | null;
  widgetCount: number;
}) {
  if (widgetType === "hero") {
    return (
      <div className="flex h-full gap-2 p-2">
        <div className="flex flex-1 flex-col justify-center gap-1">
          <div
            className="h-1 rounded-sm"
            style={{ width: "50%", background: accent }}
          />
          <div
            className="h-2 rounded-sm bg-slate-900"
            style={{ width: "90%" }}
          />
          <div
            className="h-2 rounded-sm bg-slate-900"
            style={{ width: "70%" }}
          />
          <div
            className="mt-1 h-1.5 w-6 rounded-sm"
            style={{ background: accent }}
          />
        </div>
        <div
          className="flex-1 rounded"
          style={{
            background: `repeating-linear-gradient(135deg, ${accent}33, ${accent}33 2px, ${accent}11 2px, ${accent}11 5px)`,
          }}
        />
      </div>
    );
  }

  if (widgetType === "richText") {
    return (
      <div className="flex flex-col justify-center gap-1 p-3">
        <div
          className="h-1.5 rounded-sm bg-slate-800"
          style={{ width: "55%" }}
        />
        <div className="h-1 rounded-sm bg-slate-300" />
        <div className="h-1 rounded-sm bg-slate-300" />
        <div className="h-1 rounded-sm bg-slate-200" style={{ width: "75%" }} />
      </div>
    );
  }

  if (widgetType === "heading") {
    return (
      <div className="flex flex-col justify-center gap-1.5 p-3">
        <div
          className="h-2 rounded-sm"
          style={{ width: "75%", background: accent }}
        />
        <div className="h-2 rounded-sm bg-slate-800" style={{ width: "90%" }} />
      </div>
    );
  }

  if (widgetType === "text") {
    return (
      <div className="flex flex-col justify-center gap-1 p-3">
        <div className="h-1 rounded-sm bg-slate-300" />
        <div className="h-1 rounded-sm bg-slate-300" />
        <div className="h-1 rounded-sm bg-slate-300" />
        <div className="h-1 rounded-sm bg-slate-200" style={{ width: "70%" }} />
      </div>
    );
  }

  if (widgetType === "image") {
    return (
      <div className="flex h-full items-center justify-center p-2">
        <div className="h-full w-full rounded bg-slate-100 flex items-center justify-center">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <path d="m21 15-5-5L5 21" />
          </svg>
        </div>
      </div>
    );
  }

  if (widgetType === "button") {
    return (
      <div className="flex h-full items-center justify-center p-3">
        <div
          className="h-5 w-16 rounded-full"
          style={{ background: accent }}
        />
      </div>
    );
  }

  if (widgetType === "cta") {
    return (
      <div className="flex flex-col items-center justify-center gap-1.5 p-3">
        <div
          className="h-1.5 rounded-sm bg-slate-800"
          style={{ width: "60%" }}
        />
        <div className="h-1 rounded-sm bg-slate-300" style={{ width: "80%" }} />
        <div
          className="h-4 w-14 rounded-sm"
          style={{ background: accent }}
        />
      </div>
    );
  }

  // Empty / generic: show widget count bars
  return (
    <div className="flex flex-col justify-center gap-1.5 p-3">
      {Array.from({ length: Math.min(widgetCount || 1, 3) }).map((_, i) => (
        <div
          key={i}
          className="h-2 rounded-sm bg-gray-200"
          style={{ width: `${90 - i * 15}%` }}
        />
      ))}
    </div>
  );
}
