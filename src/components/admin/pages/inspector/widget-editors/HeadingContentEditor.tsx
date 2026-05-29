"use client";

import type { HeadingWidgetProps } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass, textareaClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.heading;

const HEADING_LEVELS: HeadingWidgetProps["level"][] = ["h1", "h2", "h3", "h4"];

type Props = {
  props: HeadingWidgetProps;
  onChange: (next: Partial<HeadingWidgetProps>) => void;
};

export function HeadingContentEditor({ props, onChange }: Props) {
  return (
    <div className="grid gap-3">
      <Field label={t.text}>
        <textarea
          value={props.text}
          onChange={(e) => onChange({ text: e.target.value })}
          className={textareaClass}
          rows={3}
        />
      </Field>

      <Field label={t.level}>
        <select
          value={props.level}
          onChange={(e) =>
            onChange({ level: e.target.value as HeadingWidgetProps["level"] })
          }
          className={inputClass}
        >
          {HEADING_LEVELS.map((level) => (
            <option key={level} value={level}>
              {t.levelOptions[level]}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}
