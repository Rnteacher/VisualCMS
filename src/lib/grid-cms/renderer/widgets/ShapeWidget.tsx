/**
 * ShapeWidget — public renderer for the `shape` leaf widget (W1).
 *
 * RGL-free, SSR-safe, ZERO client JS. A single curated SVG filled with a theme
 * color token, scaled to fill the widget's grid cell. Purely decorative
 * (aria-hidden); no arbitrary SVG/HTML, no links, no scripts.
 */

import type { ShapeKind, ShapeWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeShapeProps, SHAPE_TONE_VAR } from "@/lib/grid-cms/shape-utils";

/**
 * Path data per shape, on a 0..100 viewBox. `preserveAspectRatio="none"` lets the
 * shape stretch to the cell; "meet" keeps symmetric shapes (circle/ring/star)
 * undistorted.
 */
const SHAPE_PATHS: Record<ShapeKind, { d: string; meet: boolean }> = {
  blob: {
    d: "M52 6c14-3 30 4 38 17s9 31 1 45-25 24-41 25-34-6-43-20S0 41 8 27 38 9 52 6z",
    meet: false,
  },
  circle: { d: "M50 6a44 44 0 1 0 0 88 44 44 0 0 0 0-88z", meet: true },
  square: { d: "M10 10h80v80H10z", meet: false },
  triangle: { d: "M50 8 92 88H8z", meet: true },
  wave: {
    d: "M0 60c16-22 34-22 50 0s34 22 50 0V100H0z",
    meet: false,
  },
  diagonal: { d: "M0 100 100 0V100z", meet: false },
  ring: {
    d: "M50 6a44 44 0 1 0 0 88 44 44 0 0 0 0-88zm0 20a24 24 0 1 1 0 48 24 24 0 0 1 0-48z",
    meet: true,
  },
  star: {
    d: "M50 6l12 26 28 3-21 19 6 28-25-14-25 14 6-28-21-19 28-3z",
    meet: true,
  },
};

export function ShapeWidget({ props }: { props: ShapeWidgetProps }) {
  const { kind, tone, opacity } = normalizeShapeProps(props);
  const shape = SHAPE_PATHS[kind];

  return (
    <svg
      data-widget="shape"
      data-widget-type="shape"
      viewBox="0 0 100 100"
      preserveAspectRatio={shape.meet ? "xMidYMid meet" : "none"}
      role="presentation"
      aria-hidden="true"
      className="block h-full w-full"
    >
      <path d={shape.d} fill={SHAPE_TONE_VAR[tone]} fillOpacity={opacity / 100} />
    </svg>
  );
}
