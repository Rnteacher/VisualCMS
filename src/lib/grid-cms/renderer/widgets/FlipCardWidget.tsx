/**
 * FlipCardWidget — public renderer for the `flipCard` leaf widget (W2).
 *
 * A two-faced card that flips on hover / keyboard focus via a pure CSS 3D
 * transform — RGL-free, SSR-safe, ZERO client JS. `tabIndex={0}` makes it
 * keyboard- and touch-flippable (`:focus-within`). RTL-aware. No scripts.
 */

import type { FlipCardWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeFlipCardProps } from "@/lib/grid-cms/flipcard-utils";

const headingStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};

export function FlipCardWidget({ props }: { props: FlipCardWidgetProps }) {
  const { frontHeading, frontText, backHeading, backText, height } = normalizeFlipCardProps(props);

  return (
    <div
      dir="rtl"
      data-widget="flipCard"
      data-widget-type="flipCard"
      className="vc-flip w-full"
      style={{ height: `${height}px` }}
      tabIndex={0}
    >
      <div className="vc-flip-inner">
        <div className="vc-flip-face vc-flip-front">
          {frontHeading ? <div className="text-lg font-bold" style={headingStyle}>{frontHeading}</div> : null}
          {frontText ? <p className="mt-1 text-sm leading-5">{frontText}</p> : null}
        </div>
        <div className="vc-flip-face vc-flip-back">
          {backHeading ? <div className="text-lg font-bold">{backHeading}</div> : null}
          {backText ? <p className="mt-1 text-sm leading-5">{backText}</p> : null}
        </div>
      </div>
    </div>
  );
}
