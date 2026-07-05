import {
  createPageContentBinding,
  listPageContentBindingsEnriched,
  type BindingWithDetails,
  type ContentBindingError,
} from "@/lib/cms/content-bindings";
import type {
  BindingFallbackPolicy,
  ContentFieldBinding,
} from "@/lib/content-engine/types";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type CreatePageBindingBody = {
  widgetId?: unknown;
  propPath?: unknown;
  contentTypeKey?: unknown;
  contentFieldKey?: unknown;
  contentTypeId?: unknown;
  fieldId?: unknown;
  fallbackPolicy?: unknown;
};

/**
 * Serialises a binding for the API response.
 *
 * Accepts either a plain `ContentFieldBinding` (from POST) or a
 * `BindingWithDetails` (from enriched GET).  The optional label fields are
 * present only on the enriched shape; they default to null when absent.
 */
function toBindingResponse(
  binding: (ContentFieldBinding | BindingWithDetails) & {
    contentTypeLabel?: string;
    fieldLabel?: string;
  },
) {
  return {
    id: binding.id,
    pageId: binding.pageId ?? null,
    templateId: binding.templateId ?? null,
    widgetId: binding.widgetId,
    propPath: binding.propPath,
    contentTypeId: binding.contentTypeId ?? null,
    contentTypeKey: binding.contentTypeKey ?? null,
    contentTypeLabel: "contentTypeLabel" in binding ? (binding.contentTypeLabel ?? null) : null,
    fieldId: binding.fieldId ?? null,
    fieldKey: binding.fieldKey ?? null,
    fieldLabel: "fieldLabel" in binding ? (binding.fieldLabel ?? null) : null,
    fallbackPolicy: binding.fallbackPolicy ?? "literal",
  };
}

function statusForBindingError(error: ContentBindingError): number {
  switch (error) {
    case "invalid_widget_id":
    case "invalid_prop_path":
    case "invalid_fallback_policy":
    case "content_field_type_mismatch":
      return 400;
    case "site_not_found":
    case "page_not_found":
    case "content_type_not_found":
    case "content_field_not_found":
      return 404;
    case "database_error":
      return 500;
    default:
      return 400;
  }
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === "string";
}

function isOptionalFallbackPolicy(
  value: unknown,
): value is BindingFallbackPolicy | undefined {
  return value === undefined || value === "literal" || value === "hide";
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ pageId: string }> },
) {
  const { pageId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  // Use the enriched helper so the response includes contentTypeKey/fieldKey
  // and label strings for display in the inspector UI.
  const result = await listPageContentBindingsEnriched({
    siteSlug: SITE_SLUG,
    pageId,
  });

  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: statusForBindingError(result.error) },
    );
  }

  return Response.json({
    ok: true,
    bindings: result.bindings.map(toBindingResponse),
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ pageId: string }> },
) {
  const { pageId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();
  let body: CreatePageBindingBody;

  try {
    body = (await request.json()) as CreatePageBindingBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (
    typeof body.widgetId !== "string" ||
    typeof body.propPath !== "string" ||
    !isOptionalString(body.contentTypeKey) ||
    !isOptionalString(body.contentFieldKey) ||
    !isOptionalString(body.contentTypeId) ||
    !isOptionalString(body.fieldId) ||
    !isOptionalFallbackPolicy(body.fallbackPolicy)
  ) {
    return Response.json(
      { ok: false, error: "invalid_binding_payload" },
      { status: 400 },
    );
  }

  const result = await createPageContentBinding({
    siteSlug: SITE_SLUG,
    pageId,
    widgetId: body.widgetId,
    propPath: body.propPath,
    contentTypeKey: body.contentTypeKey,
    contentFieldKey: body.contentFieldKey,
    contentTypeId: body.contentTypeId,
    fieldId: body.fieldId,
    fallbackPolicy: body.fallbackPolicy,
  });

  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: statusForBindingError(result.error) },
    );
  }

  return Response.json({
    ok: true,
    binding: toBindingResponse(result.binding),
  });
}
