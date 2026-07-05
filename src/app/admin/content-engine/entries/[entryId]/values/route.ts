/**
 * GET /admin/content-engine/entries/[entryId]/values
 *   Fetch an entry with its field definitions and stored values.
 *   Used by HeadingBindingPanel to resolve the current value for the active entry.
 *
 * POST /admin/content-engine/entries/[entryId]/values
 *   Upsert field values for a content entry.
 *
 * POST request body:
 * ```json
 * { "values": { "<fieldKey>": "<string value>", ... } }
 * ```
 *
 * Only `fieldType === "text"` fields are accepted in Phase 6H.
 * An unknown field key (not defined on the entry's content type) returns 404.
 * A field with an unsupported type returns 400.
 *
 * Protected by the auth proxy (matcher: "/admin/:path*").
 * `siteSlug` is hardcoded to "local-site" — never read from the request.
 */

import {
  getContentEntryWithValues,
  upsertContentFieldValue,
} from "@/lib/cms/content-entries";
import type {
  ContentEntry,
  ContentFieldDefinition,
  ContentFieldValue,
} from "@/lib/content-engine/types";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

function toSafeEntry(entry: ContentEntry) {
  return {
    id: entry.id,
    contentTypeKey: entry.contentTypeKey,
    slug: entry.slug ?? null,
    title: entry.title,
    status: entry.status,
  };
}

function toSafeField(field: ContentFieldDefinition) {
  return {
    id: field.id,
    key: field.key,
    label: field.label,
    fieldType: field.fieldType,
  };
}

function toSafeValue(value: ContentFieldValue) {
  return {
    id: value.id,
    fieldId: value.fieldId,
    fieldKey: value.fieldKey,
    value: value.value,
  };
}

// ---------------------------------------------------------------------------
// GET — fetch entry + fields + values
// ---------------------------------------------------------------------------

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ entryId: string }> },
) {
  const { entryId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  const result = await getContentEntryWithValues({ siteSlug: SITE_SLUG, entryId });

  if (!result.ok) {
    const status =
      result.error === "entry_not_found" ||
      result.error === "site_not_found" ||
      result.error === "content_type_not_found"
        ? 404
        : 500;
    return Response.json({ ok: false, error: result.error }, { status });
  }

  return Response.json({
    ok: true,
    entry: toSafeEntry(result.entry),
    fields: result.fields.map(toSafeField),
    values: result.values.map(toSafeValue),
  });
}

// ---------------------------------------------------------------------------
// POST — upsert field values
// ---------------------------------------------------------------------------

export async function POST(
  request: Request,
  { params }: { params: Promise<{ entryId: string }> },
) {
  const { entryId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  // Parse body.
  let body: { values?: unknown };
  try {
    body = (await request.json()) as { values?: unknown };
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (
    typeof body.values !== "object" ||
    body.values === null ||
    Array.isArray(body.values)
  ) {
    return Response.json(
      { ok: false, error: "invalid_values_payload" },
      { status: 400 },
    );
  }

  const valuesMap = body.values as Record<string, unknown>;

  // Fetch entry + fields to validate field keys and types.
  const entryData = await getContentEntryWithValues({
    siteSlug: SITE_SLUG,
    entryId,
  });

  if (!entryData.ok) {
    const status = entryData.error === "entry_not_found" ? 404 : 500;
    return Response.json(
      { ok: false, error: entryData.error },
      { status },
    );
  }

  const fieldsByKey = new Map(entryData.fields.map((f) => [f.key, f]));

  // Validate all keys before any writes.
  for (const key of Object.keys(valuesMap)) {
    const field = fieldsByKey.get(key);
    if (!field) {
      return Response.json(
        { ok: false, error: "field_not_found", fieldKey: key },
        { status: 404 },
      );
    }
    if (field.fieldType !== "text") {
      return Response.json(
        {
          ok: false,
          error: "unsupported_field_type",
          fieldKey: key,
          fieldType: field.fieldType,
        },
        { status: 400 },
      );
    }
    if (typeof valuesMap[key] !== "string") {
      return Response.json(
        { ok: false, error: "invalid_field_value", fieldKey: key },
        { status: 400 },
      );
    }
  }

  // Upsert values.
  const savedValues: ReturnType<typeof toSafeValue>[] = [];

  for (const [fieldKey, rawValue] of Object.entries(valuesMap)) {
    const value = rawValue as string;

    const result = await upsertContentFieldValue({
      siteSlug: SITE_SLUG,
      entryId,
      fieldKey,
      value,
    });

    if (!result.ok) {
      return Response.json(
        { ok: false, error: result.error, fieldKey },
        { status: result.error === "field_not_found" ? 404 : 500 },
      );
    }

    savedValues.push(toSafeValue(result.value));
  }

  return Response.json({ ok: true, values: savedValues });
}
