import type { CtaWidgetProps } from "@/lib/grid-cms/schema";

const alignClasses: Record<CtaWidgetProps["align"], string> = {
  start: "items-start text-start",
  center: "items-center text-center",
  end: "items-end text-end",
};

export function CtaWidget({ props }: { props: CtaWidgetProps }) {
  const hasButton = Boolean(props.buttonLabel && props.buttonHref);
  const cardStyle = {
    backgroundColor: "var(--cms-color-surface, #ffffff)",
    borderColor: "var(--cms-color-border, #e5e5e5)",
    color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  };
  const headingStyle = {
    color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
    fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
  };
  const bodyStyle = {
    color:
      "var(--cms-widget-text-color, var(--cms-color-muted-text, var(--cms-color-muted, #64748b)))",
  };

  return (
    <div
      className={`flex flex-col rounded-lg border p-6 shadow-sm ${alignClasses[props.align]}`}
      style={cardStyle}
    >
      <h2 className="text-2xl font-bold tracking-normal" style={headingStyle}>
        {props.heading}
      </h2>
      {props.body ? (
        <p className="mt-3 max-w-2xl text-base leading-7" style={bodyStyle}>
          {props.body}
        </p>
      ) : null}
      {hasButton ? (
        <a
          href={props.buttonHref}
          className="cms-themed-button mt-6 inline-flex px-4 py-2 text-sm font-semibold"
        >
          {props.buttonLabel}
        </a>
      ) : null}
    </div>
  );
}
