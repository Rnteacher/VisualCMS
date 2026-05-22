import type { CtaWidgetProps } from "@/lib/grid-cms/schema";

const alignClasses: Record<CtaWidgetProps["align"], string> = {
  start: "items-start text-start",
  center: "items-center text-center",
  end: "items-end text-end",
};

export function CtaWidget({ props }: { props: CtaWidgetProps }) {
  const hasButton = Boolean(props.buttonLabel && props.buttonHref);

  return (
    <div
      className={`flex flex-col rounded-lg border border-neutral-200 bg-white p-6 text-neutral-950 shadow-sm ${alignClasses[props.align]}`}
    >
      <h2 className="text-2xl font-bold tracking-normal">{props.heading}</h2>
      {props.body ? (
        <p className="mt-3 max-w-2xl text-base leading-7 text-neutral-600">
          {props.body}
        </p>
      ) : null}
      {hasButton ? (
        <a
          href={props.buttonHref}
          className="mt-6 inline-flex rounded-md bg-neutral-950 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
        >
          {props.buttonLabel}
        </a>
      ) : null}
    </div>
  );
}
