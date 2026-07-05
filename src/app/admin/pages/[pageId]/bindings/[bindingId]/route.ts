import {
  deletePageContentBinding,
  type ContentBindingError,
} from "@/lib/cms/content-bindings";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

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

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ pageId: string; bindingId: string }> },
) {
  const { pageId, bindingId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  const result = await deletePageContentBinding({
    siteSlug: SITE_SLUG,
    pageId,
    bindingId,
  });

  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: statusForBindingError(result.error) },
    );
  }

  return Response.json({ ok: true });
}
