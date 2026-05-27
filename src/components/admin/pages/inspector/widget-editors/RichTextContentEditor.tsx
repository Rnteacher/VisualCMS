"use client";

import { useRef } from "react";
import type { RichTextWidgetProps } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { textareaClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor;

type SnippetKey = "heading" | "paragraph" | "bold" | "list" | "link";

type Props = {
  props: RichTextWidgetProps;
  onChange: (next: Partial<RichTextWidgetProps>) => void;
};

export function RichTextContentEditor({ props, onChange }: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const tb = t.richText.toolbar;

  function insertSnippet(snippet: string) {
    const el = textareaRef.current;

    if (!el) {
      onChange({ html: props.html + snippet });
      return;
    }

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const before = props.html.slice(0, start);
    const after = props.html.slice(end);
    const nextHtml = before + snippet + after;
    const nextCursor = start + snippet.length;

    onChange({ html: nextHtml });

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
    });
  }

  const toolbarButtons: { key: SnippetKey; label: string }[] = [
    { key: "heading", label: tb.heading },
    { key: "paragraph", label: tb.paragraph },
    { key: "bold", label: tb.bold },
    { key: "list", label: tb.list },
    { key: "link", label: tb.link },
  ];

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs leading-5 text-zinc-500">{t.richText.htmlNote}</p>

      <div dir="ltr" className="flex flex-wrap gap-1">
        {toolbarButtons.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => insertSnippet(tb.snippets[key])}
            className="rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
          >
            {label}
          </button>
        ))}
      </div>

      <Field label={t.richText.html}>
        <textarea
          ref={textareaRef}
          dir="ltr"
          value={props.html}
          onChange={(e) => onChange({ html: e.target.value })}
          className={textareaClass}
          spellCheck={false}
        />
      </Field>
    </div>
  );
}
