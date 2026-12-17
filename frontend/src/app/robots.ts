import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

/** Replaces public/robots.txt so the Sitemap line follows SITE_URL (staging never advertises production). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  };
}
