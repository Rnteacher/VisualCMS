/**
 * site-branding.assertions.ts
 *
 * Package-free regression assertions for branding JSON normalization.
 *
 * This file is not imported by runtime code. It exists so `tsc` compiles the
 * assertions and it can be run manually with:
 * `npx tsx src/lib/branding/site-branding.assertions.ts`
 */

import {
  normalizeSiteBranding,
  withSiteLogoMediaAssetId,
} from "./site-branding";

function assertEqual<T>(label: string, actual: T, expected: T): void {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);

  if (actualJson !== expectedJson) {
    throw new Error(
      `FAIL [${label}]: expected ${expectedJson}, got ${actualJson}`,
    );
  }
}

{
  const branding = normalizeSiteBranding(null);

  assertEqual("null branding has no logo", branding.logoMediaAssetId, null);
  assertEqual("null branding has no site name", branding.siteName, null);
  assertEqual("null branding has no tagline", branding.tagline, null);
}

{
  const branding = normalizeSiteBranding({});

  assertEqual("empty branding has no logo", branding.logoMediaAssetId, null);
}

{
  const branding = normalizeSiteBranding({ logo: null });

  assertEqual("legacy logo key does not crash", branding.logoMediaAssetId, null);
  assertEqual("legacy logo key is preserved", branding.logo, null);
}

{
  const branding = normalizeSiteBranding({
    siteName: " Grid CMS ",
    tagline: " School site ",
    logoMediaAssetId: " asset-123 ",
  });

  assertEqual("siteName trims", branding.siteName, "Grid CMS");
  assertEqual("tagline trims", branding.tagline, "School site");
  assertEqual("logoMediaAssetId trims", branding.logoMediaAssetId, "asset-123");
}

{
  const branding = withSiteLogoMediaAssetId(
    {
      siteName: "Grid CMS",
      tagline: "School site",
      customKey: "preserved",
    },
    "logo-asset-id",
  );

  assertEqual("logo update preserves siteName", branding.siteName, "Grid CMS");
  assertEqual("logo update preserves tagline", branding.tagline, "School site");
  assertEqual("logo update preserves unknown keys", branding.customKey, "preserved");
  assertEqual("logo update writes id", branding.logoMediaAssetId, "logo-asset-id");
}

{
  const branding = withSiteLogoMediaAssetId(
    {
      siteName: "Grid CMS",
      logoMediaAssetId: "old-logo",
    },
    null,
  );

  assertEqual("logo update clears id", branding.logoMediaAssetId, null);
  assertEqual("logo clear preserves siteName", branding.siteName, "Grid CMS");
}
