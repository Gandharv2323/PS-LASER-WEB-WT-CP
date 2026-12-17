import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Starter Content-Security-Policy. Built from what the site actually loads:
 *  - scripts/styles 'unsafe-inline': Next.js inlines its hydration scripts and the site uses style attributes.
 *    (A nonce-based policy needs every page rendered per request, which would give up static pages.)
 *  - Google Fonts (stylesheet + font files) and the Google Maps embed iframe are the only third parties.
 * Production only: `next dev` needs eval/websockets for hot reload. Verify changes with the browser console:
 * a blocked resource shows "Refused to load ... violates the following Content Security Policy directive".
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "connect-src 'self'",
  "frame-src https://www.google.com https://maps.google.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // Browsers ignore HSTS over plain http, so this is inert for local http testing and active behind HTTPS.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  ...(isProd ? [{ key: "Content-Security-Policy", value: csp }] : []),
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Files in public/ are not content-hashed, so no "immutable": a day fresh, then a week
        // served stale while the CDN/browser revalidates in the background.
        source: "/sites/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;
