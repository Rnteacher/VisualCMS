"use client";

import type { TextWidgetProps } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { textareaClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.text;

type Props = {
  props: TextWidgetProps;
  onChange: (next: Partial<TextWidgetProps>) => void;
};

export function TextContentEditor({ props, onChange }: Props) {
  return (
    <Field label={t.text}>
      <textarea
        value={props.text}
        onChange={(e) => onChange({ text: e.target.value })}
        className={textareaClass}
        rows={5}
      />
    </Field>
  );
}
