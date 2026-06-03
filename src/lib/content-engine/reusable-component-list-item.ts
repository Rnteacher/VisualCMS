import type { GridSection } from "@/lib/grid-cms/schema";
import type { ReusableComponent } from "./reusable-component-db-types";

export type ReusableComponentListItem = Pick<
  ReusableComponent,
  "id" | "name" | "category" | "status" | "version"
> & {
  sectionCount: number;
  widgetCount: number;
  firstWidgetTypes: string[];
};

export function projectReusableComponentListItem(
  component: ReusableComponent,
): ReusableComponentListItem {
  const metadata = getReusableComponentListMetadata(component.layoutJson);

  return {
    id: component.id,
    name: component.name,
    category: component.category,
    status: component.status,
    version: component.version,
    ...metadata,
  };
}

export function getReusableComponentListMetadata(layoutJson: unknown): Pick<
  ReusableComponentListItem,
  "sectionCount" | "widgetCount" | "firstWidgetTypes"
> {
  if (!Array.isArray(layoutJson)) {
    return { sectionCount: 0, widgetCount: 0, firstWidgetTypes: [] };
  }

  let widgetCount = 0;
  const firstWidgetTypes: string[] = [];

  for (const section of layoutJson as Array<Partial<GridSection> | null>) {
    if (!section || typeof section !== "object") continue;
    if (!Array.isArray(section.widgets)) continue;

    widgetCount += section.widgets.length;

    for (const widget of section.widgets) {
      if (
        widget &&
        typeof widget === "object" &&
        "type" in widget &&
        typeof widget.type === "string"
      ) {
        firstWidgetTypes.push(widget.type);
      }
    }
  }

  return {
    sectionCount: layoutJson.length,
    widgetCount,
    firstWidgetTypes: firstWidgetTypes.slice(0, 4),
  };
}
