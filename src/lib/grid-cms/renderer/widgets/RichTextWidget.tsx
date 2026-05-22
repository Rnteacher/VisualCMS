import type { RichTextWidgetProps } from "@/lib/grid-cms/schema";

export function RichTextWidget({ props }: { props: RichTextWidgetProps }) {
  if (!props.html) return null;

  return (
    <div
      className="prose prose-neutral max-w-none prose-headings:tracking-normal"
      dangerouslySetInnerHTML={{ __html: props.html }}
    />
  );
}
