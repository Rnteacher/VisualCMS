import type { CtaWidgetProps } from "@/lib/grid-cms/schema";

const alignClasses: Record<CtaWidgetProps["align"], string> = {
  start: "items-start text-start",
  center: "items-center text-center",
  end: "items-end text-end",
};

export function CtaWidget({ props }: { props: CtaWidgetProps }) {
  const hasButton = Boolean(props.buttonLabel && props.buttonHref);
  const buttonStyle = {
    backgroundColor: "var(--cms-color-primary, #2563eb)",
    borderRadius: "var(--cms-btn-radius, 0.75rem)",
    color: "#ffffff",
  };
  const headingStyle = {
    fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
  };

  return (
    <div
      className={`flex flex-col rounded-lg border border-neutral-200 bg-white p-6 text-neutral-950 shadow-sm ${alignClasses[props.align]}`}
    >
      <h2 className="text-2xl font-bold tracking-normal" style={headingStyle}>
        {props.heading}
      </h2>
      {props.body ? (
        <p className="mt-3 max-w-2xl text-base leading-7 text-neutral-600">
          {props.body}
        </p>
      ) : null}
      {hasButton ? (
        <a
          href={props.buttonHref}
          className="mt-6 inline-flex px-4 py-2 text-sm font-semibold transition hover:brightness-95"
          style={buttonStyle}
        >
          {props.buttonLabel}
        </a>
      ) : null}
    </div>
  );
}
