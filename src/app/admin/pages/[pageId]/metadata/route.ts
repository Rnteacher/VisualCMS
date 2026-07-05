import { updatePageMetadata } from "@/lib/cms/admin-page-actions";

type MetadataUpdateBody = {
  title?: unknown;
  slug?: unknown;
  description?: unknown;
  seoTitle?: unknown;
  seoDescription?: unknown;
  ogImage?: unknown;
};

function isOptionalString(value: unknown) {
  return value === null || value === undefined || typeof value === "string";
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ pageId: string }> },
) {
  const { pageId } = await params;

  let body: MetadataUpdateBody;

  try {
    body = (await request.json()) as MetadataUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (
    typeof body.title !== "string" ||
    typeof body.slug !== "string" ||
    !isOptionalString(body.description) ||
    !isOptionalString(body.seoTitle) ||
    !isOptionalString(body.seoDescription) ||
    !isOptionalString(body.ogImage)
  ) {
    return Response.json(
      { ok: false, error: "invalid_metadata_payload" },
      { status: 400 },
    );
  }

  const result = await updatePageMetadata({
    pageId,
    title: body.title,
    slug: body.slug,
    description: optionalString(body.description),
    seoTitle: optionalString(body.seoTitle),
    seoDescription: optionalString(body.seoDescription),
    ogImage: optionalString(body.ogImage),
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
