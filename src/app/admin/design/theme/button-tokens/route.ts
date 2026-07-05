import { updateSiteButtonTokens } from "@/lib/cms/site-theme-actions";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type ButtonTokensUpdateBody = {
  buttonStyle?: unknown;
  buttonRadius?: unknown;
};

export async function POST(request: Request) {
  let body: ButtonTokensUpdateBody;

  try {
    body = (await request.json()) as ButtonTokensUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.buttonStyle !== "string") {
    return Response.json(
      { ok: false, error: "invalid_button_style" },
      { status: 400 },
    );
  }

  if (typeof body.buttonRadius !== "string") {
    return Response.json(
      { ok: false, error: "invalid_button_radius" },
      { status: 400 },
    );
  }

  const result = await updateSiteButtonTokens({
    siteSlug: (await getActiveAdminSiteSlug()),
    buttonStyle: body.buttonStyle,
    buttonRadius: body.buttonRadius,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
