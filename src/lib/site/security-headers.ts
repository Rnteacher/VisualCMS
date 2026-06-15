/**
 * security-headers.ts — baseline production security headers (Phase P1).
 *
 * Applied to every route via `next.config.ts` `headers()`. These are the safe,
 * universally-compatible headers; they do NOT include a Content-Security-Policy.
 *
 * A strict CSP is deliberately DEFERRED to P2 (the static-export pipeline): the
 * admin uses Next's inline bootstrap/hydration scripts, so a `script-src 'self'`
 * CSP would break it, and nonce-based CSP is best introduced when the public
 * output is the plain HTML+runtime export (no framework inline scripts). Until
 * then these headers harden every response without risking the editor.
 */

export type HttpHeader = { key: string; value: string };

export const SECURITY_HEADERS: HttpHeader[] = [
  // Force HTTPS for two years (ignored over plain http, so dev is unaffected).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Never let the browser MIME-sniff a response into a different type.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Disallow being framed by other origins (clickjacking).
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // Send only the origin on cross-origin navigations.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Lock down powerful features by default (no camera/mic/geolocation).
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
];

/** Required header keys (used by the assertion to guard against regressions). */
export const REQUIRED_SECURITY_HEADER_KEYS = [
  "Strict-Transport-Security",
  "X-Content-Type-Options",
  "X-Frame-Options",
  "Referrer-Policy",
  "Permissions-Policy",
] as const;
