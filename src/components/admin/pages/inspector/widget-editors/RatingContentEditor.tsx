"use client";

import type { RatingWidgetProps } from "@/lib/grid-cms/schema";
import {
  MAX_RATING_STARS,
  normalizeRatingProps,
  setRatingOption,
} from "@/lib/grid-cms/rating-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.rating;

type Props = {
  props: RatingWidgetProps;
  onChange: (next: Partial<RatingWidgetProps>) => void;
};

export function RatingContentEditor({ props, onChange }: Props) {
  const n = normalizeRatingProps(props);

  return (
    <div className="grid gap-3" dir="rtl">
      <p className="text-xs leading-5 text-zinc-500">{t.description}</p>

      <Field label={t.labelLabel}>
        <input
          type="text"
          value={n.label}
          onChange={(e) => onChange(setRatingOption(n, { label: e.target.value }))}
          className={inputClass}
        />
      </Field>

      <div className="grid gap-2 md:grid-cols-2">
        <Field label={`${t.valueLabel}: ${n.value}`}>
          <input
            type="range"
            min={0}
            max={n.max}
            step={0.5}
            value={n.value}
            onChange={(e) => onChange(setRatingOption(n, { value: Number(e.target.value) }))}
            className="w-full"
            dir="ltr"
          />
        </Field>
        <Field label={t.maxLabel}>
          <input
            type="number"
            min={1}
            max={MAX_RATING_STARS}
            step={1}
            value={n.max}
            onChange={(e) => onChange(setRatingOption(n, { max: Number(e.target.value) }))}
            className={inputClass}
            dir="ltr"
          />
        </Field>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
        <input
          type="checkbox"
          checked={n.showValue}
          onChange={(e) => onChange(setRatingOption(n, { showValue: e.target.checked }))}
        />
        {t.showValueLabel}
      </label>
    </div>
  );
}
