"use client";

import type {
  TimelineAlign,
  TimelineLayout,
  TimelineMarkerStyle,
  TimelineWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  TIMELINE_ALIGNS,
  TIMELINE_LAYOUTS,
  TIMELINE_MARKER_STYLES,
  MAX_TIMELINE_ITEMS,
  addTimelineItem,
  moveTimelineItem,
  normalizeTimelineProps,
  removeTimelineItem,
  setTimelineOption,
  updateTimelineItem,
} from "@/lib/grid-cms/timeline-utils";
import { listIconEntries } from "@/lib/grid-cms/icon-registry";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass, textareaClass } from "../field-styles";

const timelineT = he.admin.pages.detail.structuredEditor.widgetEditor.timeline;
const ICON_OPTIONS = listIconEntries().map((e) => e.id);

type Props = {
  props: TimelineWidgetProps;
  onChange: (next: Partial<TimelineWidgetProps>) => void;
};

export function TimelineContentEditor({ props, onChange }: Props) {
  const normalized = normalizeTimelineProps(props);
  const atMax = normalized.items.length >= MAX_TIMELINE_ITEMS;
  const showIconPicker = normalized.markerStyle === "icon";

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{timelineT.description}</p>

      {/* Display options */}
      <div className="grid gap-3 md:grid-cols-3">
        <Field label={timelineT.layout}>
          <select
            value={normalized.layout}
            onChange={(e) =>
              onChange(setTimelineOption(normalized, { layout: e.target.value as TimelineLayout }))
            }
            className={inputClass}
          >
            {TIMELINE_LAYOUTS.map((l) => (
              <option key={l} value={l}>
                {timelineT.layoutOptions[l]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={timelineT.markerStyle}>
          <select
            value={normalized.markerStyle}
            onChange={(e) =>
              onChange(
                setTimelineOption(normalized, {
                  markerStyle: e.target.value as TimelineMarkerStyle,
                }),
              )
            }
            className={inputClass}
          >
            {TIMELINE_MARKER_STYLES.map((s) => (
              <option key={s} value={s}>
                {timelineT.markerStyleOptions[s]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={timelineT.align}>
          <select
            value={normalized.align}
            onChange={(e) =>
              onChange(setTimelineOption(normalized, { align: e.target.value as TimelineAlign }))
            }
            className={inputClass}
          >
            {TIMELINE_ALIGNS.map((a) => (
              <option key={a} value={a}>
                {timelineT.alignOptions[a]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {/* Items */}
      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">{timelineT.itemsLabel}</p>

        {normalized.items.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{timelineT.emptyPlaceholder}</p>
        ) : null}

        {normalized.items.map((item, index) => (
          <div
            key={item.id}
            className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-500">{index + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChange(moveTimelineItem(normalized, index, -1))}
                  disabled={index === 0}
                  title={timelineT.moveUp}
                  aria-label={timelineT.moveUp}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveTimelineItem(normalized, index, 1))}
                  disabled={index === normalized.items.length - 1}
                  title={timelineT.moveDown}
                  aria-label={timelineT.moveDown}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => onChange(removeTimelineItem(normalized, item.id))}
                  title={timelineT.removeItem}
                  aria-label={timelineT.removeItem}
                  className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                >
                  ✕
                </button>
              </div>
            </div>

            <Field label={timelineT.metaLabel}>
              <input
                type="text"
                value={item.meta ?? ""}
                onChange={(e) =>
                  onChange(updateTimelineItem(normalized, item.id, { meta: e.target.value }))
                }
                className={inputClass}
              />
            </Field>

            <Field label={timelineT.titleLabel}>
              <input
                type="text"
                value={item.title}
                onChange={(e) =>
                  onChange(updateTimelineItem(normalized, item.id, { title: e.target.value }))
                }
                className={inputClass}
              />
            </Field>

            <Field label={timelineT.textLabel}>
              <textarea
                value={item.text ?? ""}
                onChange={(e) =>
                  onChange(updateTimelineItem(normalized, item.id, { text: e.target.value }))
                }
                className={textareaClass}
                rows={2}
              />
            </Field>

            {showIconPicker ? (
              <Field label={timelineT.iconLabel}>
                <select
                  value={item.icon ?? ""}
                  onChange={(e) =>
                    onChange(
                      updateTimelineItem(normalized, item.id, { icon: e.target.value || null }),
                    )
                  }
                  className={inputClass}
                  dir="ltr"
                >
                  <option value="">{timelineT.iconNone}</option>
                  {ICON_OPTIONS.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onChange(addTimelineItem(normalized))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {timelineT.addItem}
      </button>
      {atMax ? <p className="text-[11px] text-amber-600">{timelineT.maxItemsReached}</p> : null}
    </div>
  );
}
