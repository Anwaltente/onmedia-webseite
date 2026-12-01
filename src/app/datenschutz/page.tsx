import { SitePage } from "@/components/site/SiteChrome";
import Legal from "@/components/site/Legal";
import CookieInfo from "@/components/site/CookieInfo";
import { getPublished } from "@/lib/config-store";
import { publicSite } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Datenschutz | ON-Media", alternates: { canonical: "/datenschutz" } };

export default async function Page() {
  const site = publicSite(await getPublished());
  return (
    <SitePage site={site} wide>
      <h1>Datenschutz</h1>
      <Legal text={site.legal.datenschutz} />
      <CookieInfo />
    </SitePage>
  );
}
