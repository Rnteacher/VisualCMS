import type { WidgetPlacement } from "../schema";
import {
  fromRglItem,
  fromRglLayout,
  toRglItem,
  toRglLayout,
} from "./rgl-adapter";

function assertEqual<T>(label: string, actual: T, expected: T) {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);

  if (actualJson !== expectedJson) {
    throw new Error(
      `${label} failed. Expected ${expectedJson}, received ${actualJson}.`,
    );
  }
}

function assertRoundTrip(placement: WidgetPlacement) {
  assertEqual(
    `round trip ${placement.widgetId}`,
    fromRglItem(toRglItem(placement)),
    placement,
  );
}

const placements: WidgetPlacement[] = [
  {
    widgetId: "hero-1",
    col: 1,
    row: 1,
    colSpan: 12,
    rowSpan: 2,
  },
  {
    widgetId: "rich-text-1",
    col: 3,
    row: 4,
    colSpan: 6,
    rowSpan: 3,
  },
  {
    widgetId: "image-1",
    col: 12,
    row: 1,
    colSpan: 1,
    rowSpan: 1,
  },
];

for (const placement of placements) {
  assertRoundTrip(placement);
}

assertEqual(
  "layout round trip",
  fromRglLayout(toRglLayout(placements)),
  placements,
);
