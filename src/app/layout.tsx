import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE_URL } from "@/lib/site-url";
import Tracker from "@/components/Tracker";
import MetaPixel from "@/components/site/MetaPixel";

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
  themeColor: "#1d1d1d",
};

// Setzt hell oder dunkel vor dem ersten Zeichnen, damit nichts aufblitzt.
// Dunkel ist immer Standard. Hell nur, wenn der Besucher es selbst gewählt hat (Schlüssel om-theme2; der alte om-theme wird bewusst ignoriert).
const themeScript = `try{if(localStorage.getItem('om-theme2')==='light')document.documentElement.dataset.theme='light'}catch(e){}`;

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" data-theme="dark" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/Switzer-400.woff" as="font" type="font/woff" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/Switzer-600.woff" as="font" type="font/woff" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/Switzer-700.woff" as="font" type="font/woff" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body suppressHydrationWarning>{children}<Tracker /><MetaPixel /></body>
    </html>
  );
}
