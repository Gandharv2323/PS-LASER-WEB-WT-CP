import type { MetadataRoute } from "next";
import { blogPosts } from "@/components/sites/pslaser-pages/content";
import { getSiteUrl } from "@/lib/site";

const BASE = getSiteUrl();

/** Public pages only (the API stays out; see public/robots.txt). */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    { path: "", priority: 1 },
    { path: "/about-us", priority: 0.7 },
    { path: "/engineering-services", priority: 0.9 },
    { path: "/architectural-services", priority: 0.6 },
    { path: "/pattern-design", priority: 0.6 },
    { path: "/gallery", priority: 0.6 },
    { path: "/blogs", priority: 0.6 },
    { path: "/contact-us", priority: 0.8 },
    { path: "/quote", priority: 0.8 },
  ];
  return [
    ...pages.map((p) => ({ url: `${BASE}${p.path}`, priority: p.priority })),
    ...blogPosts.map((b) => ({ url: `${BASE}/blogs/${b.slug}`, priority: 0.5 })),
  ];
}
