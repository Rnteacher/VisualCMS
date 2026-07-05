/**
 * GET /admin/content-engine/types/[key]/entries/list
 *   List content entries for a content type as JSON.
 *
 * Protected by the auth proxy (matcher: "/admin/:path*").
 * `siteSlug` is hardcoded to "local-site" — never read from the request.
 *
 * This route exists at a /list sub-path because
 * /admin/content-engine/types/[key]/entries has a page.tsx and a route.ts
 * cannot coexist at the same Next.js path segment.
 *
 * Used by HeadingBindingPanel to populate the entry selector dropdown when a
 * binding is active.
 */

import { listContentEntries } from "@/lib/cms/content-entries";
import type { ContentEntry } from "@/lib/content-engine/types";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

function toSafeEntry(entry: ContentEntry) {
  return {
    id: entry.id,
    slug: entry.slug ?? null,
    title: entry.title,
    status: entry.status,
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  const result = await listContentEntries({
    siteSlug: SITE_SLUG,
    contentTypeKey: key,
  });

  if (!result.ok) {
    const status =
      result.error === "content_type_not_found" || result.error === "site_not_found"
        ? 404
        : 500;
    return Response.json({ ok: false, error: result.error }, { status });
  }

  return Response.json({
    ok: true,
    entries: result.entries.map(toSafeEntry),
  });
}
