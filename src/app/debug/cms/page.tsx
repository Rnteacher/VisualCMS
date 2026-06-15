import { getActiveSiteBySlug } from "@/lib/cms/site";
import { getPublishedPageBySlug } from "@/lib/cms/pages";
import { he } from "@/lib/i18n/he";
import { getActiveProjectSlug } from "@/lib/cms/active-project";

export const dynamic = "force-dynamic";

export default async function DebugCmsPage() {
  const site = await getActiveSiteBySlug(getActiveProjectSlug());
  const page = await getPublishedPageBySlug(getActiveProjectSlug(), "home");

  return (
    <html lang="he" dir="rtl">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          padding: "2rem",
          maxWidth: "900px",
          margin: "0 auto",
          direction: "rtl",
        }}
      >
        <h1
          style={{
            fontSize: "1.5rem",
            fontWeight: "bold",
            marginBottom: "1.5rem",
          }}
        >
          {he.debug.title}
        </h1>

        <section style={{ marginBottom: "1.5rem" }}>
          <h2
            style={{
              fontSize: "1.1rem",
              fontWeight: "600",
              marginBottom: "0.5rem",
            }}
          >
            {he.debug.siteHeading}
          </h2>
          {site ? (
            <p style={{ color: "green" }}>
              {he.debug.found} <strong>{site.name}</strong> ({site.slug})
            </p>
          ) : (
            <p style={{ color: "red" }}>{he.debug.siteMissing}</p>
          )}
        </section>

        <section style={{ marginBottom: "1.5rem" }}>
          <h2
            style={{
              fontSize: "1.1rem",
              fontWeight: "600",
              marginBottom: "0.5rem",
            }}
          >
            {he.debug.pageHeading}
          </h2>
          {page ? (
            <>
              <p style={{ color: "green" }}>
                {he.debug.found} <strong>{page.title}</strong> ({page.slug})
              </p>
              <p style={{ marginTop: "0.25rem", color: "#555" }}>
                {he.debug.status}: {page.status} | {he.debug.pageKind}:{" "}
                {page.page_kind}
              </p>
            </>
          ) : (
            <p style={{ color: "red" }}>{he.debug.pageMissing}</p>
          )}
        </section>

        {page && (
          <section>
            <h2
              style={{
                fontSize: "1.1rem",
                fontWeight: "600",
                marginBottom: "0.5rem",
              }}
            >
              {he.common.layoutJson}
            </h2>
            <pre
              style={{
                background: "#f4f4f4",
                padding: "1rem",
                borderRadius: "6px",
                overflowX: "auto",
                fontSize: "0.8rem",
                direction: "ltr",
                textAlign: "left",
              }}
            >
              {JSON.stringify(page.layout, null, 2)}
            </pre>
          </section>
        )}
      </body>
    </html>
  );
}
