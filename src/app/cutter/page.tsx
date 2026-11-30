import { SitePage } from "@/components/site/SiteChrome";
import CutterApp from "@/components/portal/CutterApp";
import { getPublished } from "@/lib/config-store";
import { publicSite } from "@/lib/site";
import { currentCutter } from "@/lib/portal-auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cutter Bereich | ON-Media", robots: { index: false, follow: false } };

export default async function CutterPage() {
  const site = publicSite(await getPublished());
  return <SitePage site={site} wide><CutterApp L={site.labels} authed={Boolean(await currentCutter())} /></SitePage>;
}
