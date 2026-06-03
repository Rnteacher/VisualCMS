import {
  createReusableComponent,
  listReusableComponents,
} from "@/lib/cms/reusable-components";
import { createDefaultGridSection } from "@/lib/grid-cms/defaults";
import { he } from "@/lib/i18n/he";

/**
 * Creates a new draft reusable component with a safe, complete default layout
 * (one empty section with full desktop/tablet/mobile placements, no raw RGL, no
 * componentInstance), then returns its id so the client can open it in the
 * unified editor. Writes only to `reusable_components`. Phase X7A.
 */
export async function POST() {
  const siteSlug = "local-site";
  const baseName = he.admin.designUnits.defaultComponentName;

  // Numbered fallback so repeated "create" actions don't all share one name.
  let name: string = baseName;
  const existing = await listReusableComponents({
    siteSlug,
    includeArchived: true,
  });
  if (existing.ok) {
    const names = new Set(existing.components.map((component) => component.name));
    if (names.has(name)) {
      let index = 2;
      while (names.has(`${baseName} ${index}`)) index += 1;
      name = `${baseName} ${index}`;
    }
  }

  const result = await createReusableComponent({
    siteSlug,
    name,
    category: "general",
    layout: [createDefaultGridSection()],
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json({ ok: true, componentId: result.component.id });
}
