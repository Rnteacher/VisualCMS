"use client";

/**
 * WidgetTimelineControl — M6 #22 keyframe-timeline authoring (the thin UI shell
 * over the pure `editor-timeline` transforms + `animation-timeline` model). Lets
 * the author build a bounded multi-keyframe animation (opacity / translate /
 * scale / rotate at percent stops) that compiles to zero-JS CSS at render.
 */

import { he } from "@/lib/i18n/he";
import {
  TIMELINE_EASINGS,
  type TimelineKeyframe,
  type WidgetTimeline,
} from "@/lib/grid-cms/animation-timeline";
import {
  createDefaultTimeline,
  setTimelineDuration,
  setTimelineEasing,
  setTimelineLoop,
  addKeyframe,
  removeKeyframe,
  updateKeyframe,
} from "@/lib/grid-cms/editor-timeline";

const t = he.admin.pages.detail.structuredEditor.widgetAdvancedSettings.timeline;

type Props = {
  timeline: WidgetTimeline | undefined;
  onChange: (next: WidgetTimeline | undefined) => void;
};

const numInputClass =
  "w-full rounded border border-gray-200 bg-white px-1.5 py-1 text-[11px] text-slate-800 outline-none focus:border-indigo-400";

/** One editable keyframe-field column (numeric; blank clears the field). */
function KeyField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: number | undefined;
  onCommit: (v: number | undefined) => void;
}) {
  return (
    <label className="flex flex-col gap-0.5 text-[9.5px] text-slate-400">
      {label}
      <input
        type="number"
        defaultValue={value ?? ""}
        onBlur={(e) => onCommit(e.target.value === "" ? undefined : Number(e.target.value))}
        className={numInputClass}
        dir="ltr"
      />
    </label>
  );
}

export function WidgetTimelineControl({ timeline, onChange }: Props) {
  if (!timeline) {
    return (
      <div className="space-y-1.5 rounded-lg border border-gray-200 bg-gray-50 p-3">
        <p className="text-[12px] font-bold text-slate-800">{t.label}</p>
        <button
          type="button"
          onClick={() => onChange(createDefaultTimeline())}
          className="self-start rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50"
        >
          {t.add}
        </button>
        <p className="text-[10.5px] leading-4 text-slate-400">{t.hint}</p>
      </div>
    );
  }

  function patchKeyframe(index: number, key: keyof TimelineKeyframe, v: number | undefined) {
    onChange(updateKeyframe(timeline!, index, { [key]: v }));
  }

  return (
    <div className="space-y-2.5 rounded-lg border border-gray-200 bg-gray-50 p-3" dir="rtl">
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-bold text-slate-800">{t.label}</p>
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="rounded border border-zinc-300 px-1.5 py-0.5 text-[10px] font-medium text-rose-600 hover:bg-rose-50"
        >
          {t.remove}
        </button>
      </div>

      {/* Timing */}
      <div className="grid grid-cols-3 gap-2">
        <label className="flex flex-col gap-0.5 text-[10px] text-slate-500">
          {t.duration}
          <input
            type="number"
            defaultValue={timeline.duration}
            onBlur={(e) => onChange(setTimelineDuration(timeline, Number(e.target.value)))}
            className={numInputClass}
            dir="ltr"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] text-slate-500">
          {t.easing}
          <select
            value={timeline.easing ?? "easeOut"}
            onChange={(e) => onChange(setTimelineEasing(timeline, e.target.value as (typeof TIMELINE_EASINGS)[number]))}
            className={numInputClass}
            dir="ltr"
          >
            {TIMELINE_EASINGS.map((ev) => (
              <option key={ev} value={ev}>
                {ev}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-end gap-1 text-[10px] text-slate-500">
          <input
            type="checkbox"
            checked={timeline.loop === true}
            onChange={(e) => onChange(setTimelineLoop(timeline, e.target.checked))}
            className="h-3.5 w-3.5 accent-indigo-600"
          />
          {t.loop}
        </label>
      </div>

      {/* Keyframes */}
      <div className="space-y-1.5">
        {timeline.keyframes.map((kf, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_1fr_1fr_1fr_auto] items-end gap-1 rounded-md bg-white p-1.5">
            <KeyField label={t.at} value={kf.at} onCommit={(v) => patchKeyframe(i, "at", v)} />
            <KeyField label={t.opacity} value={kf.opacity} onCommit={(v) => patchKeyframe(i, "opacity", v)} />
            <KeyField label={t.x} value={kf.translateX} onCommit={(v) => patchKeyframe(i, "translateX", v)} />
            <KeyField label={t.y} value={kf.translateY} onCommit={(v) => patchKeyframe(i, "translateY", v)} />
            <KeyField label={t.scale} value={kf.scale} onCommit={(v) => patchKeyframe(i, "scale", v)} />
            <KeyField label={t.rotate} value={kf.rotate} onCommit={(v) => patchKeyframe(i, "rotate", v)} />
            <button
              type="button"
              onClick={() => onChange(removeKeyframe(timeline, i))}
              aria-label={t.removeKeyframe}
              className="mb-0.5 flex h-6 w-6 items-center justify-center rounded text-rose-500 hover:bg-rose-50"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onChange(addKeyframe(timeline))}
        className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50"
      >
        {t.addKeyframe}
      </button>
      <p className="text-[10px] leading-4 text-slate-400">{t.hint}</p>
    </div>
  );
}
