import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/lib/site/security-headers";

const nextConfig: NextConfig = {
  // P1: baseline security headers on every route (CSP deferred to P2 — see
  // src/lib/site/security-headers.ts).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default nextConfig;
