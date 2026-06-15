"use client";

import { useState } from "react";
import type { ChartType, ChartTone, ChartWidgetProps } from "@/lib/grid-cms/schema";
import {
  CHART_TONES,
  CHART_TYPES,
  chartPointsToText,
  normalizeChartProps,
  rowsToChartPoints,
  setChartOptions,
} from "@/lib/grid-cms/chart-utils";
import { parseCsv } from "@/lib/grid-cms/csv-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const chartT = he.admin.pages.detail.structuredEditor.widgetEditor.chart;

type Props = {
  props: ChartWidgetProps;
  onChange: (next: Partial<ChartWidgetProps>) => void;
};

export function ChartContentEditor({ props, onChange }: Props) {
  const normalized = normalizeChartProps(props);
  const [dataText, setDataText] = useState(() => chartPointsToText(normalized.points));

  function applyData() {
    const points = rowsToChartPoints(parseCsv(dataText));
    onChange(setChartOptions(normalized, { points }));
  }

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{chartT.description}</p>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label={chartT.typeLabel}>
          <select
            value={normalized.type}
            onChange={(e) =>
              onChange(setChartOptions(normalized, { type: e.target.value as ChartType }))
            }
            className={inputClass}
          >
            {CHART_TYPES.map((type) => (
              <option key={type} value={type}>
                {chartT.typeOptions[type]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={chartT.toneLabel}>
          <select
            value={normalized.tone}
            onChange={(e) =>
              onChange(setChartOptions(normalized, { tone: e.target.value as ChartTone }))
            }
            className={inputClass}
          >
            {CHART_TONES.map((tone) => (
              <option key={tone} value={tone}>
                {chartT.toneOptions[tone]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <label className="flex cursor-pointer items-center gap-2.5">
        <input
          type="checkbox"
          checked={normalized.showValues}
          onChange={(e) =>
            onChange(setChartOptions(normalized, { showValues: e.target.checked }))
          }
          className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 accent-indigo-600"
        />
        <span className="text-[12.5px] text-slate-700">{chartT.showValues}</span>
      </label>

      <div className="grid gap-2 rounded-md border border-gray-200 bg-gray-50 p-2.5">
        <p className="text-[12px] font-semibold text-slate-700">{chartT.dataTitle}</p>
        <textarea
          rows={5}
          dir="ltr"
          value={dataText}
          onChange={(e) => setDataText(e.target.value)}
          placeholder={chartT.dataPlaceholder}
          className={`${inputClass} font-mono text-[11.5px] leading-4`}
        />
        <div>
          <button
            type="button"
            onClick={applyData}
            className="rounded-md border border-indigo-300 bg-white px-2.5 py-1 text-[11.5px] font-medium text-indigo-700 transition-colors hover:border-indigo-400 hover:bg-indigo-50"
          >
            {chartT.dataApply}
          </button>
        </div>
        <p className="text-[10.5px] leading-4 text-slate-400">{chartT.dataHint}</p>
      </div>
    </div>
  );
}
