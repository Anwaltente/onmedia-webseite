import { SitePage } from "@/components/site/SiteChrome";
import TrackLink from "@/components/TrackLink";
import { getPublished } from "@/lib/config-store";
import { KONFIGURATOR as K } from "@/lib/konfigurator.config";
import { publicSite } from "@/lib/site";
import { waHref } from "@/lib/v2-texts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Danke | ON-Media", robots: { index: false } };

export default async function Danke({ searchParams }: { searchParams: Promise<{ probe?: string; v?: string }> }) {
  const { probe, v } = await searchParams;
  const c = await getPublished();
  const v2probe = probe === "1" && v === "2";
  const frist = K.probe.PROBE_LIEFERFRIST_TEXT;
  return (
    <SitePage site={publicSite(c)}>
      <h1>{c.texts.thanksTitle}</h1>
      <p style={{ fontSize: 19 }}>{probe === "1" ? c.ui.thanksTrial : c.texts.thanksText}</p>
      {v2probe && (
        <>
          <h2>Dein nächster Schritt</h2>
          <p style={{ fontSize: 19 }}>Schick uns 1 bis 3 Clips als Link oder per WhatsApp.{frist ? ` Dein Probevideo bekommst du ${frist}.` : ""}</p>
          <p><TrackLink className="btn" href={waHref(K.links.whatsapp, K.links.whatsappProbeText)} newTab name="whatsappClick" data={{ ort: "danke" }}>Per WhatsApp schicken</TrackLink></p>
        </>
      )}
      <p><a href="/">Zur Startseite</a></p>
    </SitePage>
  );
}
