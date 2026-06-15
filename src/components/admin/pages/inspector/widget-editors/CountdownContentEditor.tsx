"use client";

import type { CountdownWidgetProps } from "@/lib/grid-cms/schema";
import { setCountdownOptions } from "@/lib/grid-cms/countdown-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const countdownT = he.admin.pages.detail.structuredEditor.widgetEditor.countdown;

type Props = {
  props: CountdownWidgetProps;
  onChange: (next: Partial<CountdownWidgetProps>) => void;
};

/** `datetime-local` inputs use `YYYY-MM-DDTHH:MM`; trim a stored ISO to that. */
function toLocalInput(value: string | undefined): string {
  if (!value) return "";
  const m = value.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  return m ? m[0] : "";
}

export function CountdownContentEditor({ props, onChange }: Props) {
  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{countdownT.description}</p>

      <Field label={countdownT.targetLabel}>
        <input
          type="datetime-local"
          dir="ltr"
          value={toLocalInput(props.target)}
          onChange={(e) =>
            onChange(setCountdownOptions(props, { target: e.target.value }))
          }
          className={inputClass}
        />
      </Field>

      <Field label={countdownT.titleLabel}>
        <input
          type="text"
          value={props.title ?? ""}
          onChange={(e) =>
            onChange(setCountdownOptions(props, { title: e.target.value }))
          }
          className={inputClass}
        />
      </Field>

      <Field label={countdownT.endedTextLabel}>
        <input
          type="text"
          value={props.endedText ?? ""}
          placeholder={countdownT.endedTextPlaceholder}
          onChange={(e) =>
            onChange(setCountdownOptions(props, { endedText: e.target.value }))
          }
          className={inputClass}
        />
      </Field>
    </div>
  );
}
