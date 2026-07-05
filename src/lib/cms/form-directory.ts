/**
 * form-directory — server helper that loads a site's published pages and
 * enumerates their first-party (`store`) forms for the notify-rules admin (F4).
 *
 * Thin: it bridges the service-role pages DAL to the pure `enumerateForms`
 * walker. Used by both the admin page (to render) and the create route (to
 * validate a proposed rule against the authoritative forms).
 */

import "server-only";
import { listPublishedPagesForSite } from "./pages";
import { enumerateForms, type EnumeratedForm } from "@/lib/grid-cms/form-enumeration";

/** Enumerate every stored form across the site's published pages. */
export async function listEnumeratedFormsForSite(siteId: string): Promise<EnumeratedForm[]> {
  const pages = await listPublishedPagesForSite(siteId);
  return enumerateForms(pages);
}
