import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Bilder aus dem Medienspeicher werden verkleinert und als AVIF oder WebP ausgeliefert.
  images: { remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }], formats: ["image/avif", "image/webp"], minimumCacheTTL: 31536000 },
  // Zugriff im Heimnetz (anderer Rechner): sonst lädt der Dev-Server dort kein JavaScript.
  allowedDevOrigins: ["192.168.*.*", "*.local"],
    // Alte Adressen der bisherigen Seite bleiben erreichbar.
  async redirects() {
    return [
      { source: "/individuell", destination: "/individuelle-anfrage", permanent: true },
      { source: "/projects", destination: "/#referenzen", permanent: true },
      { source: "/projects/:slug", destination: "/#referenzen", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      // Schriften sind unveränderlich benannt, Bilder dürfen eine Woche im Browser bleiben.
      { source: "/fonts/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/referenzen/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      { source: "/logo.png", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      // /new bleibt privat, bis es freigegeben wird.
      { source: "/new", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      {
        source: "/admin/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }, { key: "X-Frame-Options", value: "DENY" }],
      },
    ];
  },
};

export default nextConfig;
