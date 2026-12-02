import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: [string, number][] = [["", 1], ["/konfigurator", 0.9], ["/individuelle-anfrage", 0.6], ["/impressum", 0.2], ["/datenschutz", 0.2], ["/agb", 0.2]];
  return pages.map(([p, priority]) => ({ url: SITE_URL + p, priority }));
}
