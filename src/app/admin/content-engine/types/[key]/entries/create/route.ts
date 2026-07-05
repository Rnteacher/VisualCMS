/**
 * POST /admin/content-engine/types/[key]/entries/create
 *   Create a new content entry for a content type (status always "draft").
 *
 * Protected by the auth proxy (matcher: "/admin/:path*").
 * `siteSlug` is hardcoded to "local-site" — never read from the request.
 *
 * Note: The GET list of entries is handled server-side by the page component
 * at /admin/content-engine/types/[key]/entries, which calls listContentEntries
 * directly.  A separate JSON list route can be added later if needed.
 */

import { createContentEntry } from "@/lib/cms/content-entries";
import type { ContentEntry } from "@/lib/content-engine/types";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

function toPickerEntry(entry: ContentEntry) {
  return {
    id: entry.id,
    contentTypeId: entry.contentTypeId,
    contentTypeKey: entry.contentTypeKey,
    slug: entry.slug ?? null,
    title: entry.title,
    status: entry.status,
  };
}

function statusForEntryError(error: string): number {
  switch (error) {
    case "invalid_title":
    case "invalid_slug":
    case "duplicate_slug":
      return 400;
    case "site_not_found":
    case "content_type_not_found":
      return 404;
    case "database_error":
      return 500;
    default:
      return 400;
  }
}

type CreateEntryBody = {
  slug?: unknown;
  title?: unknown;
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key: contentTypeKey } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  let body: CreateEntryBody;
  try {
    body = (await request.json()) as CreateEntryBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.title !== "string" || !body.title.trim()) {
    return Response.json(
      { ok: false, error: "invalid_title" },
      { status: 400 },
    );
  }

  if (typeof body.slug !== "string" || !body.slug.trim()) {
    return Response.json(
      { ok: false, error: "invalid_slug" },
      { status: 400 },
    );
  }

  const result = await createContentEntry({
    siteSlug: SITE_SLUG,
    contentTypeKey,
    slug: body.slug.trim(),
    title: body.title.trim(),
    status: "draft",
  });

  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: statusForEntryError(result.error) },
    );
  }

  return Response.json({
    ok: true,
    entry: toPickerEntry(result.entry),
  });
}
