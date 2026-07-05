/**
 * POST /admin/content-engine/entries/smoke
 *
 * Smoke-test route for Phase 6F content entries + field values.
 *
 * Creates a throwaway entry, sets a field value, and reads it back.
 * All writes are scoped to "local-site".
 *
 * Request body:
 * ```json
 * {
 *   "contentTypeKey": "project",
 *   "slug": "smoke-test",
 *   "title": "Smoke Test Entry",
 *   "fieldKey": "heading",
 *   "fieldValue": "Hello from smoke test"
 * }
 * ```
 *
 * Response:
 * ```json
 * {
 *   "ok": true,
 *   "entry": { ... },
 *   "fieldValue": { ... }
 * }
 * ```
 *
 * Errors return `{ "ok": false, "error": "<code>" }`.
 */

import { NextResponse } from "next/server";
import {
  createContentEntry,
  upsertContentFieldValue,
} from "@/lib/cms/content-entries";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type SmokeRequestBody = {
  contentTypeKey?: string;
  slug?: string;
  title?: string;
  fieldKey?: string;
  fieldValue?: unknown;
};

export async function POST(req: Request): Promise<NextResponse> {
  let body: SmokeRequestBody;
  try {
    body = (await req.json()) as SmokeRequestBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_json" },
      { status: 400 },
    );
  }

  const { contentTypeKey, slug, title, fieldKey, fieldValue } = body;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  if (!contentTypeKey || !title) {
    return NextResponse.json(
      { ok: false, error: "missing_required_fields", required: ["contentTypeKey", "title"] },
      { status: 400 },
    );
  }

  // 1. Create entry.
  const entryResult = await createContentEntry({
    siteSlug: SITE_SLUG,
    contentTypeKey,
    slug,
    title,
    status: "draft",
  });

  if (!entryResult.ok) {
    return NextResponse.json(
      { ok: false, error: entryResult.error },
      { status: entryResult.error === "content_type_not_found" ? 404 : 422 },
    );
  }

  const entry = entryResult.entry;
  const entryId = entry.id;
  if (!entryId) {
    return NextResponse.json(
      { ok: false, error: "database_error" },
      { status: 500 },
    );
  }

  // 2. Upsert field value (only when fieldKey + fieldValue were supplied).
  if (fieldKey === undefined || fieldValue === undefined) {
    return NextResponse.json({ ok: true, entry, fieldValue: null });
  }

  const valueResult = await upsertContentFieldValue({
    siteSlug: SITE_SLUG,
    entryId,
    fieldKey,
    value: fieldValue as import("@/lib/content-engine/types").ContentFieldValuePayload,
  });

  if (!valueResult.ok) {
    return NextResponse.json(
      { ok: false, error: valueResult.error, entry },
      { status: valueResult.error === "field_not_found" ? 404 : 422 },
    );
  }

  return NextResponse.json({ ok: true, entry, fieldValue: valueResult.value });
}
