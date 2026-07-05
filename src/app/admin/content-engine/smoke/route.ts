import {
  createContentField,
  createContentType,
  getContentTypeByKey,
  listContentFields,
  listContentTypes,
} from "@/lib/cms/content-engine";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

const SMOKE_CONTENT_TYPE_KEY = "smoke_test";

type SmokeStep =
  | "create_content_type"
  | "create_title_field"
  | "create_main_image_field"
  | "list_content_types"
  | "get_content_type"
  | "list_content_fields";

type SmokeFailure = {
  ok: false;
  step: SmokeStep;
  error: string;
};

function smokeFailure(
  step: SmokeStep,
  error: string,
): Response {
  const status = error === "database_error" ? 500 : 400;

  return Response.json({ ok: false, step, error } satisfies SmokeFailure, {
    status,
  });
}

export function GET() {
  return Response.json({
    ok: false,
    error: "method_not_allowed",
    message: "Use POST to run the content engine smoke test.",
  });
}

export async function POST() {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const contentTypeResult = await createContentType({
    siteSlug: SITE_SLUG,
    key: SMOKE_CONTENT_TYPE_KEY,
    label: "Smoke Test",
    description: "Temporary content engine smoke test type",
  });

  if (!contentTypeResult.ok) {
    return smokeFailure("create_content_type", contentTypeResult.error);
  }

  const titleFieldResult = await createContentField({
    siteSlug: SITE_SLUG,
    contentTypeKey: SMOKE_CONTENT_TYPE_KEY,
    key: "title",
    label: "Title",
    fieldType: "text",
    required: true,
    sortOrder: 0,
  });

  if (!titleFieldResult.ok) {
    return smokeFailure("create_title_field", titleFieldResult.error);
  }

  const mainImageFieldResult = await createContentField({
    siteSlug: SITE_SLUG,
    contentTypeKey: SMOKE_CONTENT_TYPE_KEY,
    key: "main_image",
    label: "Main Image",
    fieldType: "media",
    required: false,
    sortOrder: 10,
  });

  if (!mainImageFieldResult.ok) {
    return smokeFailure("create_main_image_field", mainImageFieldResult.error);
  }

  const contentTypesResult = await listContentTypes(SITE_SLUG);
  if (!contentTypesResult.ok) {
    return smokeFailure("list_content_types", contentTypesResult.error);
  }

  const contentTypeByKeyResult = await getContentTypeByKey(
    SITE_SLUG,
    SMOKE_CONTENT_TYPE_KEY,
  );
  if (!contentTypeByKeyResult.ok) {
    return smokeFailure("get_content_type", contentTypeByKeyResult.error);
  }

  const fieldsResult = await listContentFields({
    siteSlug: SITE_SLUG,
    contentTypeKey: SMOKE_CONTENT_TYPE_KEY,
  });
  if (!fieldsResult.ok) {
    return smokeFailure("list_content_fields", fieldsResult.error);
  }

  return Response.json({
    ok: true,
    contentTypeKey: contentTypeByKeyResult.contentType.key,
    fieldCount: fieldsResult.contentFields.length,
    contentTypeCount: contentTypesResult.contentTypes.length,
    fields: fieldsResult.contentFields.map((field) => ({
      key: field.key,
      type: field.fieldType,
      required: Boolean(field.required),
      sortOrder: field.sortOrder ?? 0,
    })),
  });
}
