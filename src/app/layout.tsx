import type { Metadata } from "next";
import { themeFontVariableClassName } from "@/lib/theme/google-fonts";
import { he } from "@/lib/i18n/he";
import { getSiteBaseUrl } from "@/lib/site/site-url";
import "./globals.css";

// P1: real default metadata (was the create-next-app boilerplate). Public pages
// override title/description via their own generateMetadata; `metadataBase`
// makes relative OG/canonical URLs resolve against the configured site URL.
export const metadata: Metadata = {
  metadataBase: new URL(getSiteBaseUrl()),
  title: {
    default: he.site.defaultTitle,
    template: `%s · ${he.site.defaultTitle}`,
  },
  description: he.site.defaultDescription,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${themeFontVariableClassName} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
