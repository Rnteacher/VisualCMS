import type { HeroWidgetProps } from "@/lib/grid-cms/schema";

export function HeroWidget({ props }: { props: HeroWidgetProps }) {
  const hasBackground = Boolean(props.backgroundImageUrl);
  const overlayOpacity = Math.max(0, Math.min(1, props.overlayOpacity));
  const hasPrimaryLink = Boolean(props.ctaLabel && props.ctaHref);
  const ctaStyle = {
    backgroundColor: "var(--cms-color-primary, #2563eb)",
    borderRadius: "var(--cms-btn-radius, 0.75rem)",
    color: "#ffffff",
  };
  const headingStyle = {
    fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
  };

  return (
    <div className="relative overflow-hidden rounded-lg border border-neutral-200 bg-white text-neutral-950 shadow-sm">
      {hasBackground ? (
        <img
          src={props.backgroundImageUrl ?? undefined}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
      {hasBackground ? (
        <div
          className="absolute inset-0 bg-black"
          style={{ opacity: overlayOpacity }}
        />
      ) : null}
      <div
        className={`relative p-8 sm:p-10 ${hasBackground ? "text-white" : ""}`}
      >
        <h2
          className="max-w-3xl text-3xl font-bold tracking-normal sm:text-5xl"
          style={headingStyle}
        >
          {props.heading}
        </h2>
        {props.subheading ? (
          <p className="mt-4 max-w-2xl text-lg leading-8 opacity-85">
            {props.subheading}
          </p>
        ) : null}
        {hasPrimaryLink ? (
          <a
            href={props.ctaHref}
            className="mt-8 inline-flex px-5 py-3 text-sm font-semibold transition hover:brightness-95"
            style={ctaStyle}
          >
            {props.ctaLabel}
          </a>
        ) : null}
      </div>
    </div>
  );
}
