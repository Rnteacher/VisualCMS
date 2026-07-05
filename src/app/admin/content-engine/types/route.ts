import {
  createContentType,
  listContentTypes,
} from "@/lib/cms/content-engine";
import type { ContentTypeDefinition } from "@/lib/content-engine/types";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type CreateContentTypeBody = {
  key?: unknown;
  label?: unknown;
  description?: unknown;
};

function toPickerContentType(contentType: ContentTypeDefinition) {
  return {
    id: contentType.id,
    key: contentType.key,
    label: contentType.label,
    description: contentType.description ?? null,
  };
}

function statusForContentTypeError(error: string): number {
  switch (error) {
    case "invalid_content_type_key":
    case "invalid_content_type_label":
      return 400;
    case "site_not_found":
      return 404;
    case "database_error":
      return 500;
    default:
      return 400;
  }
}

function optionalDescription(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return typeof value === "string" ? value : undefined;
}

export async function GET() {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const result = await listContentTypes(SITE_SLUG);

  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: statusForContentTypeError(result.error) },
    );
  }

  return Response.json({
    ok: true,
    types: result.contentTypes.map(toPickerContentType),
  });
}

export async function POST(request: Request) {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  let body: CreateContentTypeBody;

  try {
    body = (await request.json()) as CreateContentTypeBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const description = optionalDescription(body.description);

  if (
    typeof body.key !== "string" ||
    typeof body.label !== "string" ||
    (body.description !== undefined && description === undefined)
  ) {
    return Response.json(
      { ok: false, error: "invalid_content_type_payload" },
      { status: 400 },
    );
  }

  const result = await createContentType({
    siteSlug: SITE_SLUG,
    key: body.key,
    label: body.label,
    description,
  });

  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: statusForContentTypeError(result.error) },
    );
  }

  return Response.json({
    ok: true,
    contentType: toPickerContentType(result.contentType),
  });
}
