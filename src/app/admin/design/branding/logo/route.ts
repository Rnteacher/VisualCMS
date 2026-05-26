import { updateSiteLogoMediaAsset } from "@/lib/cms/site-branding";

type LogoBrandingUpdateBody = {
  logoMediaAssetId?: unknown;
};

export async function POST(request: Request) {
  let body: LogoBrandingUpdateBody;

  try {
    body = (await request.json()) as LogoBrandingUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (
    body.logoMediaAssetId !== null &&
    typeof body.logoMediaAssetId !== "string"
  ) {
    return Response.json(
      { ok: false, error: "invalid_logo_media_asset_id" },
      { status: 400 },
    );
  }

  const result = await updateSiteLogoMediaAsset({
    siteSlug: "local-site",
    logoMediaAssetId: body.logoMediaAssetId,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
