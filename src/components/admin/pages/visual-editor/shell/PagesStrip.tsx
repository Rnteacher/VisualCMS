"use client";

/**
 * PagesStrip — the canvas-pages strip (Phase M1b-editor).
 *
 * A bottom strip of canvas chips for a multi-canvas page: select / add /
 * duplicate / remove / reorder canvases + pick the page flow mode. Pure +
 * props-driven (all state lives in `usePageEditorState`'s envelope). Pages only;
 * a single-canvas page shows just the add button + one chip.
 */

import { CANVAS_ENTRANCES, DOCUMENT_BACKGROUND_TRANSITIONS, FLOW_MODES, type CanvasEntrance, type CanvasEntranceTrigger, type CanvasSettings, type DocumentBackgroundTransition, type FlowMode } from "@/lib/grid-cms/document-model";
import { he } from "@/lib/i18n/he";
import { SplitRatioControl } from "./SplitRatioControl";

type CanvasChip = {
  id: string;
  name?: string;
  heightMode?: "auto" | "fixed";
  fixedPx?: number;
  background?: string;
  backgroundImage?: string;
  entrance?: CanvasEntrance;
  entranceTrigger?: CanvasEntranceTrigger;
};

type Props = {
  canvases: CanvasChip[];
  activeIndex: number;
  flowMode: FlowMode;
  onSelect: (index: number) => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onRemove: (canvasId: string) => void;
  onMove: (index: number, delta: number) => void;
  onFlowMode: (mode: FlowMode) => void;
  backgroundTransition: "none" | DocumentBackgroundTransition;
  onBackgroundTransition: (value: "none" | DocumentBackgroundTransition) => void;
  splitRatio: number;
  onSplitRatio: (ratio: number) => void;
  /** C1b (#18): the document grid density (12 base / 24 dense) + its toggle. */
  gridDensity: 12 | 24;
  onGridDensity: (target: 12 | 24) => void;
  onSettings: (patch: Partial<CanvasSettings>) => void;
};

const t = he.admin.pages.detail.fullScreenEditor.pagesStrip;

export function PagesStrip({
  canvases,
  activeIndex,
  flowMode,
  onSelect,
  onAdd,
  onDuplicate,
  onRemove,
  onMove,
  onFlowMode,
  backgroundTransition,
  onBackgroundTransition,
  splitRatio,
  onSplitRatio,
  gridDensity,
  onGridDensity,
  onSettings,
}: Props) {
  const multi = canvases.length > 1;
  const active = canvases[activeIndex];

  return (
    <div
      dir="rtl"
      data-pages-strip
      className="flex items-center gap-2 overflow-x-auto border-t border-zinc-200 bg-white px-3 py-2"
    >
      <span className="shrink-0 text-[11px] font-semibold text-zinc-500">{t.title}</span>

      <ol className="flex items-center gap-1.5">
        {canvases.map((canvas, index) => {
          const isActive = index === activeIndex;
          return (
            <li key={canvas.id} className="flex items-center">
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-current={isActive ? "true" : undefined}
                className={
                  "flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors " +
                  (isActive
                    ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                    : "border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-50")
                }
              >
                <span className="grid h-4 w-4 place-items-center rounded bg-zinc-200 text-[9px] font-bold text-zinc-600">
                  {index + 1}
                </span>
                <span className="max-w-[8rem] truncate">{canvas.name || `${t.canvasLabel} ${index + 1}`}</span>
              </button>

              {isActive && multi ? (
                <span className="ms-1 flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onMove(index, -1)}
                    disabled={index === 0}
                    title={t.moveEarlier}
                    aria-label={t.moveEarlier}
                    className="rounded border border-zinc-300 bg-white px-1 text-[10px] text-zinc-600 hover:bg-zinc-100 disabled:opacity-40"
                  >
                    →
                  </button>
                  <button
                    type="button"
                    onClick={() => onMove(index, 1)}
                    disabled={index === canvases.length - 1}
                    title={t.moveLater}
                    aria-label={t.moveLater}
                    className="rounded border border-zinc-300 bg-white px-1 text-[10px] text-zinc-600 hover:bg-zinc-100 disabled:opacity-40"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(canvas.id)}
                    title={t.remove}
                    aria-label={t.remove}
                    className="rounded border border-red-300 bg-white px-1 text-[10px] text-red-600 hover:bg-red-50"
                  >
                    ✕
                  </button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>

      <button
        type="button"
        onClick={onAdd}
        title={t.addCanvas}
        className="shrink-0 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:border-indigo-300 hover:bg-indigo-50"
      >
        + {t.addCanvas}
      </button>
      <button
        type="button"
        onClick={onDuplicate}
        title={t.duplicate}
        className="shrink-0 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
      >
        {t.duplicate}
      </button>

      {/* Active-canvas settings: name + height (native <details> popover). */}
      {active ? (
        <details className="relative shrink-0 [&::-webkit-details-marker]:hidden">
          <summary
            className="cursor-pointer list-none rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
            title={t.settings}
          >
            ⚙
          </summary>
          <div className="absolute bottom-full end-0 z-20 mb-1 w-60 rounded-md border border-zinc-200 bg-white p-2.5 shadow-lg">
            <label className="flex flex-col gap-1 text-[11px] text-zinc-600">
              {t.canvasName}
              <input
                type="text"
                value={active.name ?? ""}
                onChange={(e) => onSettings({ name: e.target.value })}
                className="rounded border border-zinc-300 px-2 py-1 text-[12px] text-zinc-900"
                dir="rtl"
              />
            </label>
            <label className="mt-2 flex flex-col gap-1 text-[11px] text-zinc-600">
              {t.heightMode}
              <select
                value={active.heightMode ?? "auto"}
                onChange={(e) => onSettings({ heightMode: e.target.value as "auto" | "fixed" })}
                className="rounded border border-zinc-300 px-2 py-1 text-[12px] text-zinc-900"
              >
                <option value="auto">{t.heightAuto}</option>
                <option value="fixed">{t.heightFixed}</option>
              </select>
            </label>
            {active.heightMode === "fixed" ? (
              <label className="mt-2 flex flex-col gap-1 text-[11px] text-zinc-600">
                {t.fixedPx}
                <input
                  type="number"
                  min={200}
                  max={8000}
                  step={10}
                  value={active.fixedPx ?? 800}
                  onChange={(e) => onSettings({ fixedPx: Number(e.target.value) })}
                  className="rounded border border-zinc-300 px-2 py-1 text-[12px] text-zinc-900"
                  dir="ltr"
                />
              </label>
            ) : null}
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-zinc-600">
              <span>{t.background}</span>
              <span className="flex items-center gap-1">
                <input
                  type="color"
                  value={active.background || "#ffffff"}
                  onChange={(e) => onSettings({ background: e.target.value })}
                  className="h-6 w-8 cursor-pointer rounded border border-zinc-300"
                  aria-label={t.background}
                />
                {active.background ? (
                  <button
                    type="button"
                    onClick={() => onSettings({ background: "" })}
                    className="rounded border border-zinc-300 px-1.5 py-0.5 text-[10px] text-zinc-600 hover:bg-zinc-100"
                  >
                    {t.backgroundClear}
                  </button>
                ) : null}
              </span>
            </div>
            <label className="mt-2 flex flex-col gap-1 text-[11px] text-zinc-600">
              {t.backgroundImage}
              <input
                type="text"
                value={active.backgroundImage ?? ""}
                onChange={(e) => onSettings({ backgroundImage: e.target.value })}
                className="rounded border border-zinc-300 px-2 py-1 text-[12px] text-zinc-900"
                dir="ltr"
                placeholder="https://... or /media/..."
              />
            </label>
            <label className="mt-2 flex flex-col gap-1 text-[11px] text-zinc-600">
              {t.entrance}
              <select
                value={active.entrance ?? ""}
                onChange={(e) =>
                  onSettings({ entrance: (e.target.value || undefined) as CanvasEntrance | undefined })
                }
                className="rounded border border-zinc-300 px-2 py-1 text-[12px] text-zinc-900"
              >
                <option value="">{t.entranceNone}</option>
                {CANVAS_ENTRANCES.map((en) => (
                  <option key={en} value={en}>
                    {t.entranceOptions[en]}
                  </option>
                ))}
              </select>
            </label>
            {/* M2 — trigger select, only meaningful when an entrance is chosen. */}
            {active.entrance ? (
              <label className="mt-2 flex flex-col gap-1 text-[11px] text-zinc-600">
                {t.entranceTrigger}
                <select
                  value={active.entranceTrigger ?? "load"}
                  onChange={(e) =>
                    onSettings({
                      entranceTrigger:
                        e.target.value === "viewport" ? "viewport" : undefined,
                    })
                  }
                  className="rounded border border-zinc-300 px-2 py-1 text-[12px] text-zinc-900"
                >
                  <option value="load">{t.entranceTriggerLoad}</option>
                  <option value="viewport">{t.entranceTriggerViewport}</option>
                </select>
              </label>
            ) : null}
          </div>
        </details>
      ) : null}

      {/* Flow + background transition — only meaningful with more than one canvas. */}
      {multi ? (
        <div className="ms-auto flex shrink-0 items-center gap-3">
          <label className="flex items-center gap-1.5 text-[11px] text-zinc-600">
            {t.flowMode}
            <select
              value={flowMode}
              onChange={(e) => onFlowMode(e.target.value as FlowMode)}
              className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] text-zinc-800"
            >
              {FLOW_MODES.map((m) => (
                <option key={m} value={m}>
                  {t.flowModes[m]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-zinc-600">
            {t.bgTransition}
            <select
              value={backgroundTransition}
              onChange={(e) =>
                onBackgroundTransition(e.target.value as "none" | DocumentBackgroundTransition)
              }
              className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] text-zinc-800"
            >
              <option value="none">{t.bgTransitionNone}</option>
              {DOCUMENT_BACKGROUND_TRANSITIONS.map((v) => (
                <option key={v} value={v}>
                  {t.bgTransitions[v]}
                </option>
              ))}
            </select>
          </label>
          {/* M2 — split ratio (left:right column %), only for splitParallel. */}
          {flowMode === "splitParallel" ? (
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-600">
              <span>{t.splitRatio}</span>
              <SplitRatioControl value={splitRatio} onChange={onSplitRatio} />
            </div>
          ) : null}
          {/* C1b (#18) — grid density toggle (12 base / 24 fine). */}
          <label className="flex items-center gap-1.5 text-[11px] text-zinc-600">
            {t.gridDensity}
            <select
              value={String(gridDensity)}
              onChange={(e) => onGridDensity(e.target.value === "24" ? 24 : 12)}
              className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] text-zinc-800"
            >
              <option value="12">{t.gridDensity12}</option>
              <option value="24">{t.gridDensity24}</option>
            </select>
          </label>
        </div>
      ) : null}
    </div>
  );
}
