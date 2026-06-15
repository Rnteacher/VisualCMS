"use client";

import type { ProgressTone, ProgressWidgetProps } from "@/lib/grid-cms/schema";
import {
  MAX_PROGRESS_ITEMS,
  PROGRESS_TONES,
  addProgressItem,
  moveProgressItem,
  normalizeProgressProps,
  removeProgressItem,
  setProgressOption,
  updateProgressItem,
} from "@/lib/grid-cms/progress-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.progress;

type Props = {
  props: ProgressWidgetProps;
  onChange: (next: Partial<ProgressWidgetProps>) => void;
};

export function ProgressContentEditor({ props, onChange }: Props) {
  const n = normalizeProgressProps(props);
  const atMax = n.items.length >= MAX_PROGRESS_ITEMS;

  return (
    <div className="grid gap-3" dir="rtl">
      <p className="text-xs leading-5 text-zinc-500">{t.description}</p>

      <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
        <input
          type="checkbox"
          checked={n.showValue}
          onChange={(e) => onChange(setProgressOption(n, { showValue: e.target.checked }))}
        />
        {t.showValueLabel}
      </label>

      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">{t.itemsLabel}</p>
        {n.items.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{t.emptyPlaceholder}</p>
        ) : null}

        {n.items.map((item, index) => (
          <div key={item.id} className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-500">{index + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChange(moveProgressItem(n, index, -1))}
                  disabled={index === 0}
                  title={t.moveUp}
                  aria-label={t.moveUp}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveProgressItem(n, index, 1))}
                  disabled={index === n.items.length - 1}
                  title={t.moveDown}
                  aria-label={t.moveDown}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => onChange(removeProgressItem(n, item.id))}
                  title={t.removeItem}
                  aria-label={t.removeItem}
                  className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                >
                  ✕
                </button>
              </div>
            </div>

            <Field label={t.itemLabelLabel}>
              <input
                type="text"
                value={item.label}
                onChange={(e) => onChange(updateProgressItem(n, item.id, { label: e.target.value }))}
                className={inputClass}
              />
            </Field>

            <div className="grid gap-2 md:grid-cols-2">
              <Field label={`${t.valueLabel}: ${item.value}%`}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={item.value}
                  onChange={(e) => onChange(updateProgressItem(n, item.id, { value: Number(e.target.value) }))}
                  className="w-full"
                  dir="ltr"
                />
              </Field>
              <Field label={t.toneLabel}>
                <select
                  value={item.tone}
                  onChange={(e) => onChange(updateProgressItem(n, item.id, { tone: e.target.value as ProgressTone }))}
                  className={inputClass}
                >
                  {PROGRESS_TONES.map((tone) => (
                    <option key={tone} value={tone}>
                      {t.toneOptions[tone]}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onChange(addProgressItem(n))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {t.addItem}
      </button>
      {atMax ? <p className="text-[11px] text-amber-600">{t.maxItemsReached}</p> : null}
    </div>
  );
}
