import type { TextWidgetProps } from "@/lib/grid-cms/schema";

const textStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-body, 'Assistant', sans-serif)",
};

export function TextWidget({ props }: { props: TextWidgetProps }) {
  const text = props.text?.trim();
  if (!text) return null;

  return (
    <p className="whitespace-pre-wrap text-base leading-7" style={textStyle}>
      {text}
    </p>
  );
}
