import type { HeadingWidgetProps } from "@/lib/grid-cms/schema";

const headingClasses: Record<HeadingWidgetProps["level"], string> = {
  h1: "text-4xl font-bold leading-tight tracking-normal md:text-5xl",
  h2: "text-3xl font-bold leading-tight tracking-normal md:text-4xl",
  h3: "text-2xl font-bold leading-snug tracking-normal md:text-3xl",
  h4: "text-xl font-bold leading-snug tracking-normal md:text-2xl",
};

const headingStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};

export function HeadingWidget({ props }: { props: HeadingWidgetProps }) {
  const text = props.text?.trim();
  if (!text) return null;

  const Tag = props.level;

  return (
    <Tag className={headingClasses[props.level]} style={headingStyle}>
      {text}
    </Tag>
  );
}
