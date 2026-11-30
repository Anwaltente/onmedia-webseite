import { SitePage } from "@/components/site/SiteChrome";
import { getPublished } from "@/lib/config-store";
import { publicSite } from "@/lib/site";
import { peekResetToken } from "@/lib/tokens";
import ZugangClient from "./ZugangClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Zugang | ON-Media", robots: { index: false, follow: false } };

/** Einladung und Passwort zurücksetzen: Einmal Link vom Admin. */
export default async function Zugang({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = "" } = await searchParams;
  const site = publicSite(await getPublished());
  const valid = t ? await peekResetToken(t) : null;
  return (
    <SitePage site={site} wide>
      {valid ? <ZugangClient L={site.labels} token={t} /> : (
        <div className="nle-panel pt-narrow"><div className="pt-form"><h1>Link abgelaufen</h1><p>Dieser Link ist abgelaufen oder wurde schon benutzt. Bitte frag ON-Media nach einem neuen Link.</p><a className="btn" href="/kunde">Zur Anmeldung</a></div></div>
      )}
    </SitePage>
  );
}
