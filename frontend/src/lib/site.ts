/**
 * The public origin of the website (canonical URLs, sitemap, robots, JSON-LD), from SITE_URL.
 * No hardcoded domain: staging and production each get their own.
 *
 * NOTE: static pages are generated at BUILD time, so SITE_URL must be set when `next build` runs
 * (the Dockerfile requires it as a build argument) and the same value at runtime (validated at
 * start-up in production, see lib/env.ts). Without it (local dev) we fall back to localhost.
 */
export const DEFAULT_DEV_SITE_URL = "http://localhost:3001";

export function getSiteUrl(env: Record<string, string | undefined> = process.env): string {
  const raw = (env.SITE_URL ?? "").trim();
  if (raw) {
    try {
      return new URL(raw).origin; // normalises: no trailing slash, no path
    } catch {
      /* invalid values are reported by lib/env.ts at start-up */
    }
  }
  return DEFAULT_DEV_SITE_URL;
}
