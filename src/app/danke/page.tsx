import { SitePage } from "@/components/site/SiteChrome";
import { getPublished } from "@/lib/config-store";
import { publicSite } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Danke | ON-Media", robots: { index: false } };

export default async function Danke({ searchParams }: { searchParams: Promise<{ probe?: string }> }) {
  const { probe } = await searchParams;
  const c = await getPublished();
  return (
    <SitePage site={publicSite(c)}>
      <h1>{c.texts.thanksTitle}</h1>
      <p style={{ fontSize: 19 }}>{probe === "1" ? c.ui.thanksTrial : c.texts.thanksText}</p>
      <p><a href="/">Zur Startseite</a></p>
    </SitePage>
  );
}
