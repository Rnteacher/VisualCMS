"use client";

/**
 * InsertSectionPatternPanel — Phase 6AD
 *
 * Fetches saved section patterns via GET /admin/section-patterns and renders
 * a compact list with per-pattern Insert buttons.
 *
 * On insert:
 *   1. Calls cloneSectionsForPatternInsert to generate fresh section/widget IDs.
 *   2. Passes the cloned sections to onInsertSections (caller handles layout mutation).
 *
 * Constraints:
 *   - Does NOT mutate layout directly — that is the caller's responsibility.
 *   - Does NOT mark the page draft dirty — handled by insertSectionsFromPattern in the hook.
 *   - Does NOT call the pattern POST endpoint (save only happens in SaveSectionPatternForm).
 *   - All display strings come from he.ts — no Hebrew is hard-coded here.
 *   - No packages added.
 *
 * Fetch lifecycle:
 *   Data is fetched on mount and whenever the user clicks the Refresh button
 *   (implemented via a `refreshKey` integer so the effect dependency changes).
 *   A cancellation flag prevents stale setState calls after unmount.
 */

import { useEffect, useState } from "react";
import type { GridSection } from "@/lib/grid-cms/schema";
import type { SectionPattern } from "@/lib/content-engine/section-pattern-db-types";
import { cloneSectionsForPatternInsert } from "@/lib/content-engine/section-pattern-helpers";
import { he } from "@/lib/i18n/he";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export type InsertSectionPatternPanelProps = {
  /** Called with a cloned copy of the pattern's sections ready to insert. */
  onInsertSections: (sections: GridSection[]) => void;
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type LoadStatus = "loading" | "ready" | "error";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const t = he.admin.pages.detail.fullScreenEditor.sectionPattern;

export function InsertSectionPatternPanel({
  onInsertSections,
}: InsertSectionPatternPanelProps) {
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [patterns, setPatterns] = useState<SectionPattern[]>([]);
  const [insertingId, setInsertingId] = useState<string | null>(null);
  // Incrementing refreshKey triggers a re-fetch without changing the component tree.
  const [refreshKey, setRefreshKey] = useState(0);

  // ---------------------------------------------------------------------------
  // Fetch patterns — inline async function following the VisualPageEditorShell
  // pattern to avoid react-hooks/set-state-in-effect lint errors.
  // ---------------------------------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    async function fetchPatterns() {
      setLoadStatus("loading");
      try {
        const response = await fetch("/admin/section-patterns");
        const result = (await response.json()) as {
          ok?: boolean;
          patterns?: SectionPattern[];
        };
        if (cancelled) return;

        if (!response.ok || !result.ok) {
          setLoadStatus("error");
          return;
        }

        setPatterns(result.patterns ?? []);
        setLoadStatus("ready");
      } catch {
        if (!cancelled) setLoadStatus("error");
      }
    }

    void fetchPatterns();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  // ---------------------------------------------------------------------------
  // Insert handler
  // ---------------------------------------------------------------------------

  function handleInsert(pattern: SectionPattern) {
    if (insertingId !== null) return;

    setInsertingId(pattern.id);
    try {
      // cloneSectionsForPatternInsert generates fresh section + widget IDs.
      // This is the correct call site — NOT SaveSectionPatternForm.
      const cloned = cloneSectionsForPatternInsert(pattern.sectionJson);
      onInsertSections(cloned);
    } finally {
      setInsertingId(null);
    }
  }

  // ---------------------------------------------------------------------------
  // Render helpers
  // ---------------------------------------------------------------------------

  const refreshButton = (
    <button
      type="button"
      onClick={() => setRefreshKey((k) => k + 1)}
      className="text-[11px] text-slate-400 underline-offset-2 hover:text-slate-600 hover:underline"
    >
      {t.refreshPatterns}
    </button>
  );

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (loadStatus === "loading") {
    return (
      <p className="py-2 text-[11.5px] text-slate-400">{t.loadingPatterns}</p>
    );
  }

  if (loadStatus === "error") {
    return (
      <div className="space-y-2">
        <p className="text-[11.5px] text-red-500">{t.failedToLoadPatterns}</p>
        {refreshButton}
      </div>
    );
  }

  if (patterns.length === 0) {
    return (
      <div className="space-y-2">
        <p className="text-[11.5px] text-slate-400">{t.noPatterns}</p>
        {refreshButton}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {/* Contextual hint */}
      <p className="text-[10.5px] leading-4 text-slate-400">
        {t.patternInsertHint}
      </p>

      {/* Pattern list */}
      <div className="space-y-1.5">
        {patterns.map((pattern) => (
          <div
            key={pattern.id}
            className="flex items-start justify-between gap-2 rounded-md border border-gray-200 bg-gray-50 px-2.5 py-2"
          >
            {/* Pattern meta */}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium text-slate-800">
                {pattern.name}
              </p>
              {pattern.description && (
                <p className="truncate text-[10.5px] text-slate-400">
                  {pattern.description}
                </p>
              )}
              <p className="text-[10px] text-slate-400">
                {t.patternCategory} {pattern.category}
              </p>
            </div>

            {/* Insert button */}
            <button
              type="button"
              onClick={() => handleInsert(pattern)}
              disabled={insertingId !== null}
              className="shrink-0 rounded bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {insertingId === pattern.id
                ? t.insertingPattern
                : t.insertPattern}
            </button>
          </div>
        ))}
      </div>

      {/* Refresh link */}
      {refreshButton}
    </div>
  );
}
