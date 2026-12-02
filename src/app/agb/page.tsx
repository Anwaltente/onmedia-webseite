import { SitePage } from "@/components/site/SiteChrome";
import Legal from "@/components/site/Legal";
import { getPublished } from "@/lib/config-store";
import { publicSite } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "AGB | ON-Media", alternates: { canonical: "/agb" } };

export default async function Page() {
  const site = publicSite(await getPublished());
  return (
    <SitePage site={site} wide>
      <h1>Allgemeine Geschäftsbedingungen</h1>
      <Legal text={site.legal.agb} />
    </SitePage>
  );
}
