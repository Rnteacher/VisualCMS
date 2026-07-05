/**
 * GET /admin/design-units/snapshot/[kind]/[id] — the live thumbnail document for
 * a design unit (E4, #12). Returns a self-contained HTML page rendered from the
 * unit's layout (cached in `unit_snapshots`). The library tile points an
 * `<iframe>` here. Protected by the admin proxy; reads via service-role DAL.
 *
 * Node runtime (renderToStaticMarkup). Framed only by our own admin origin.
 */

export const runtime = "nodejs";

import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";
import { getUnitThumbnail } from "@/lib/cms/unit-snapshots";

const ALLOWED_KINDS = new Set(["page", "component", "header", "footer", "hero", "cta", "card"]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ kind: string; id: string }> },
) {
  const { kind, id } = await context.params;
  if (!ALLOWED_KINDS.has(kind) || !id) {
    return new Response("Not found", { status: 404 });
  }

  const html = await getUnitThumbnail(await getActiveAdminSiteSlug(), kind, id);
  if (!html) return new Response("Not found", { status: 404 });

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      // Only our own admin pages may frame the thumbnail.
      "X-Frame-Options": "SAMEORIGIN",
      "Content-Security-Policy": "frame-ancestors 'self'",
    },
  });
}
