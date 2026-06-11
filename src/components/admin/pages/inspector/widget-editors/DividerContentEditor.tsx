"use client";

import type { DividerWidgetProps } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const dividerT = he.admin.pages.detail.structuredEditor.widgetEditor.divider;

const ORIENTATIONS: NonNullable<DividerWidgetProps["orientation"]>[] = [
  "horizontal",
  "vertical",
];
const THICKNESSES: NonNullable<DividerWidgetProps["thickness"]>[] = [
  "thin",
  "medium",
  "thick",
];
const STYLES: NonNullable<DividerWidgetProps["style"]>[] = [
  "solid",
  "dashed",
  "dotted",
];
const TONES: NonNullable<DividerWidgetProps["tone"]>[] = [
  "muted",
  "primary",
  "accent",
  "text",
];

type Props = {
  props: DividerWidgetProps;
  onChange: (next: Partial<DividerWidgetProps>) => void;
};

export function DividerContentEditor({ props, onChange }: Props) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label={dividerT.orientation}>
        <select
          value={props.orientation ?? "horizontal"}
          onChange={(e) =>
            onChange({
              orientation: e.target.value as NonNullable<
                DividerWidgetProps["orientation"]
              >,
            })
          }
          className={inputClass}
        >
          {ORIENTATIONS.map((value) => (
            <option key={value} value={value}>
              {dividerT.orientationOptions[value]}
            </option>
          ))}
        </select>
      </Field>

      <Field label={dividerT.thickness}>
        <select
          value={props.thickness ?? "thin"}
          onChange={(e) =>
            onChange({
              thickness: e.target.value as NonNullable<
                DividerWidgetProps["thickness"]
              >,
            })
          }
          className={inputClass}
        >
          {THICKNESSES.map((value) => (
            <option key={value} value={value}>
              {dividerT.thicknessOptions[value]}
            </option>
          ))}
        </select>
      </Field>

      <Field label={dividerT.style}>
        <select
          value={props.style ?? "solid"}
          onChange={(e) =>
            onChange({
              style: e.target.value as NonNullable<DividerWidgetProps["style"]>,
            })
          }
          className={inputClass}
        >
          {STYLES.map((value) => (
            <option key={value} value={value}>
              {dividerT.styleOptions[value]}
            </option>
          ))}
        </select>
      </Field>

      <Field label={dividerT.tone}>
        <select
          value={props.tone ?? "muted"}
          onChange={(e) =>
            onChange({
              tone: e.target.value as NonNullable<DividerWidgetProps["tone"]>,
            })
          }
          className={inputClass}
        >
          {TONES.map((value) => (
            <option key={value} value={value}>
              {dividerT.toneOptions[value]}
            </option>
          ))}
        </select>
      </Field>

      <div className="md:col-span-2">
        <Field label={dividerT.label}>
          <input
            type="text"
            value={props.label ?? ""}
            onChange={(e) => onChange({ label: e.target.value })}
            className={inputClass}
          />
        </Field>
      </div>

      <label className="flex items-start gap-2 rounded border border-zinc-200 bg-zinc-50 p-2 text-xs text-zinc-600 md:col-span-2">
        <input
          type="checkbox"
          checked={props.decorative !== false}
          onChange={(e) => onChange({ decorative: e.target.checked })}
          className="mt-0.5"
        />
        <span>
          <span className="block font-semibold text-zinc-700">
            {dividerT.decorative}
          </span>
          <span>{dividerT.decorativeHint}</span>
        </span>
      </label>
    </div>
  );
}
