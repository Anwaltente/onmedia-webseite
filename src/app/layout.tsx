import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getPublished } from "@/lib/config-store";
import { SITE_URL } from "@/lib/site-url";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "ON-Media", template: "%s" },
  description: "ON-Media schneidet Videos für kleine Firmen, Mittelständler und Agenturen. Preis vorab, feste Lieferzeit.",
  applicationName: "ON-Media",
  robots: { index: true, follow: true },
  openGraph: { type: "website", locale: "de_DE", siteName: "ON-Media", images: ["/logo.png"] },
  twitter: { card: "summary" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#faf8f5" }, { media: "(prefers-color-scheme: dark)", color: "#1d1d1d" }],
};

// Setzt hell oder dunkel vor dem ersten Zeichnen, damit nichts aufblitzt.
const themeScript = (def: string) => `try{var t=localStorage.getItem('om-theme');if(!t){t=${JSON.stringify(def)};if(t==='system')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}`;

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const def = (await getPublished()).site.design.defaultTheme;
  return (
    <html lang="de" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/Switzer-400.woff" as="font" type="font/woff" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/Switzer-600.woff" as="font" type="font/woff" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: themeScript(def) }} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
