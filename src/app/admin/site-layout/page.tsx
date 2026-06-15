import { redirect } from "next/navigation";

/**
 * /admin/site-layout — RETIRED (Phase H1).
 *
 * Header/footer assignment "dissolved into unit settings": assignment is now
 * done in-editor via the `DesignUnitAssignmentPanel` (the unit settings rail of
 * the component editor), and header/footer units are managed from the design
 * units library. This standalone page is retired; it permanently forwards to
 * the library so old links/bookmarks keep working.
 *
 * The underlying assignment API (`/admin/components/[componentId]/assignments`,
 * `/admin/site-layout/assignments`) is unchanged and still powers the panel.
 */
export default function SiteLayoutRetiredPage(): never {
  redirect("/admin/design-units");
}
