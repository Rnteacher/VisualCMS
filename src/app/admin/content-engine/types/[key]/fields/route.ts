import {
  createContentField,
  listContentFields,
} from "@/lib/cms/content-engine";
import { isKnownContentFieldType } from "@/lib/content-engine/helpers";
import type {
  ContentFieldDefinition,
  ContentFieldOptions,
  ContentFieldType,
} from "@/lib/content-engine/types";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type CreateContentFieldBody = {
  key?: unknown;
  label?: unknown;
  fieldType?: unknown;
  required?: unknown;
  options?: unknown;
  sortOrder?: unknown;
};

function toPickerContentField(contentField: ContentFieldDefinition) {
  return {
    id: contentField.id,
    key: contentField.key,
    label: contentField.label,
    fieldType: contentField.fieldType,
    required: Boolean(contentField.required),
    sortOrder: contentField.sortOrder ?? 0,
  };
}

function statusForContentFieldError(error: string): number {
  switch (error) {
    case "invalid_content_field_key":
    case "invalid_content_field_label":
    case "invalid_content_field_type":
      return 400;
    case "content_type_not_found":
    case "site_not_found":
      return 404;
    case "database_error":
      return 500;
    default:
      return 400;
  }
}

function normalizeOptions(value: unknown): ContentFieldOptions | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as ContentFieldOptions;
  }
  return undefined;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const url = new URL(request.url);
  const fieldTypeFilter = url.searchParams.get("fieldType");

  if (fieldTypeFilter && !isKnownContentFieldType(fieldTypeFilter)) {
    return Response.json(
      { ok: false, error: "invalid_content_field_type" },
      { status: 400 },
    );
  }

  const result = await listContentFields({
    siteSlug: SITE_SLUG,
    contentTypeKey: key,
  });

  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: statusForContentFieldError(result.error) },
    );
  }

  const fields = fieldTypeFilter
    ? result.contentFields.filter((field) => field.fieldType === fieldTypeFilter)
    : result.contentFields;

  return Response.json({
    ok: true,
    fields: fields.map(toPickerContentField),
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key: contentTypeKey } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();
  let body: CreateContentFieldBody;

  try {
    body = (await request.json()) as CreateContentFieldBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (
    typeof body.key !== "string" ||
    typeof body.label !== "string" ||
    typeof body.fieldType !== "string" ||
    !isKnownContentFieldType(body.fieldType) ||
    (body.required !== undefined && typeof body.required !== "boolean") ||
    (body.sortOrder !== undefined && typeof body.sortOrder !== "number")
  ) {
    return Response.json(
      { ok: false, error: "invalid_content_field_payload" },
      { status: 400 },
    );
  }

  const options = normalizeOptions(body.options);
  if (body.options !== undefined && options === undefined) {
    return Response.json(
      { ok: false, error: "invalid_content_field_options" },
      { status: 400 },
    );
  }

  const result = await createContentField({
    siteSlug: SITE_SLUG,
    contentTypeKey,
    key: body.key,
    label: body.label,
    fieldType: body.fieldType as ContentFieldType,
    required: body.required,
    options,
    sortOrder: body.sortOrder,
  });

  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: statusForContentFieldError(result.error) },
    );
  }

  return Response.json({
    ok: true,
    field: toPickerContentField(result.contentField),
  });
}
