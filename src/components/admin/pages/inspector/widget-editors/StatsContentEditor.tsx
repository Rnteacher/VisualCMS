"use client";

import type {
  StatsAlign,
  StatsColumns,
  StatsStyle,
  StatsWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  MAX_STATS,
  STATS_ALIGNS,
  STATS_COLUMNS,
  STATS_STYLES,
  addStatItem,
  moveStatItem,
  normalizeStatsProps,
  removeStatItem,
  setStatsOption,
  updateStatItem,
} from "@/lib/grid-cms/stats-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass, textareaClass } from "../field-styles";

const statsT = he.admin.pages.detail.structuredEditor.widgetEditor.stats;

type Props = {
  props: StatsWidgetProps;
  onChange: (next: Partial<StatsWidgetProps>) => void;
};

export function StatsContentEditor({ props, onChange }: Props) {
  const normalized = normalizeStatsProps(props);
  const atMax = normalized.items.length >= MAX_STATS;

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{statsT.description}</p>

      {/* Display options */}
      <div className="grid gap-3 md:grid-cols-3">
        <Field label={statsT.columns}>
          <select
            value={String(normalized.columns)}
            onChange={(e) =>
              onChange(
                setStatsOption(normalized, {
                  columns: Number(e.target.value) as StatsColumns,
                }),
              )
            }
            className={inputClass}
          >
            {STATS_COLUMNS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>

        <Field label={statsT.style}>
          <select
            value={normalized.style}
            onChange={(e) =>
              onChange(
                setStatsOption(normalized, { style: e.target.value as StatsStyle }),
              )
            }
            className={inputClass}
          >
            {STATS_STYLES.map((s) => (
              <option key={s} value={s}>
                {statsT.styleOptions[s]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={statsT.align}>
          <select
            value={normalized.align}
            onChange={(e) =>
              onChange(
                setStatsOption(normalized, { align: e.target.value as StatsAlign }),
              )
            }
            className={inputClass}
          >
            {STATS_ALIGNS.map((a) => (
              <option key={a} value={a}>
                {statsT.alignOptions[a]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {/* Items */}
      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">
          {statsT.itemsLabel}
        </p>

        {normalized.items.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{statsT.emptyPlaceholder}</p>
        ) : null}

        {normalized.items.map((item, index) => (
          <div
            key={item.id}
            className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-500">
                {index + 1}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChange(moveStatItem(normalized, index, -1))}
                  disabled={index === 0}
                  title={statsT.moveUp}
                  aria-label={statsT.moveUp}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveStatItem(normalized, index, 1))}
                  disabled={index === normalized.items.length - 1}
                  title={statsT.moveDown}
                  aria-label={statsT.moveDown}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => onChange(removeStatItem(normalized, item.id))}
                  title={statsT.removeStat}
                  aria-label={statsT.removeStat}
                  className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="grid gap-2 md:grid-cols-3">
              <Field label={statsT.prefixLabel}>
                <input
                  type="text"
                  value={item.prefix ?? ""}
                  onChange={(e) =>
                    onChange(updateStatItem(normalized, item.id, { prefix: e.target.value }))
                  }
                  className={inputClass}
                />
              </Field>
              <Field label={statsT.valueLabel}>
                <input
                  type="text"
                  value={item.value}
                  onChange={(e) =>
                    onChange(updateStatItem(normalized, item.id, { value: e.target.value }))
                  }
                  className={inputClass}
                />
              </Field>
              <Field label={statsT.suffixLabel}>
                <input
                  type="text"
                  value={item.suffix ?? ""}
                  onChange={(e) =>
                    onChange(updateStatItem(normalized, item.id, { suffix: e.target.value }))
                  }
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label={statsT.labelLabel}>
              <input
                type="text"
                value={item.label}
                onChange={(e) =>
                  onChange(updateStatItem(normalized, item.id, { label: e.target.value }))
                }
                className={inputClass}
              />
            </Field>

            <Field label={statsT.descriptionLabel}>
              <textarea
                value={item.description ?? ""}
                onChange={(e) =>
                  onChange(
                    updateStatItem(normalized, item.id, { description: e.target.value }),
                  )
                }
                className={textareaClass}
                rows={2}
              />
            </Field>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onChange(addStatItem(normalized))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {statsT.addStat}
      </button>
      {atMax ? (
        <p className="text-[11px] text-amber-600">{statsT.maxItemsReached}</p>
      ) : null}
    </div>
  );
}
