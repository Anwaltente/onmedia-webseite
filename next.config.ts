import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
      {
        source: "/admin/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }, { key: "X-Frame-Options", value: "DENY" }],
      },
    ];
  },
};

export default nextConfig;
