import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/danke", "/kunde", "/cutter", "/zugang"] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
