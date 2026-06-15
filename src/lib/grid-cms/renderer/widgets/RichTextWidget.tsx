import type { CSSProperties } from "react";
import type { RichTextWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeRichTextBlocks, renderRichTextHtml } from "@/lib/grid-cms/rich-text-utils";

const richTextStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-body, 'Assistant', sans-serif)",
  "--tw-prose-body": "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  "--tw-prose-headings": "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  "--tw-prose-lead":
    "var(--cms-widget-text-color, var(--cms-color-muted-text, var(--cms-color-muted, #64748b)))",
  "--tw-prose-links": "var(--cms-color-primary, #2563eb)",
  "--tw-prose-bold": "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  "--tw-prose-counters":
    "var(--cms-widget-text-color, var(--cms-color-muted-text, var(--cms-color-muted, #64748b)))",
  "--tw-prose-bullets": "var(--cms-color-border, #cbd5e1)",
  "--tw-prose-hr": "var(--cms-color-border, #cbd5e1)",
  "--tw-prose-quotes": "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  "--tw-prose-quote-borders": "var(--cms-color-accent, #f97316)",
  "--tw-prose-captions":
    "var(--cms-widget-text-color, var(--cms-color-muted-text, var(--cms-color-muted, #64748b)))",
  "--tw-prose-code": "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
} as CSSProperties;

export function RichTextWidget({ props }: { props: RichTextWidgetProps }) {
  // v2: structured blocks → emitted to a safe tag allowlist (trusted by
  // construction). v1 fallback: the legacy raw `html` string.
  const blocks = normalizeRichTextBlocks(props.blocks);
  const html = blocks.length > 0 ? renderRichTextHtml(blocks) : (props.html ?? "");
  if (!html) return null;

  return (
    <div
      className="prose prose-neutral max-w-none prose-headings:tracking-normal"
      style={richTextStyle}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
