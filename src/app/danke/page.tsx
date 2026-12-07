import { SitePage } from "@/components/site/SiteChrome";
import DankePrice from "@/components/DankePrice";
import TrackLink from "@/components/TrackLink";
import { getPublished } from "@/lib/config-store";
import { KONFIGURATOR as K } from "@/lib/konfigurator.config";
import { publicSite } from "@/lib/site";
import { waHref } from "@/lib/v2-texts";
import { tx } from "@/lib/texts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Danke | ON-Media", robots: { index: false } };

export default async function Danke({ searchParams }: { searchParams: Promise<{ probe?: string; v?: string; save?: string }> }) {
  const { probe, v, save } = await searchParams;
  const c = await getPublished();
  const L = c.site.labels;
  const v2probe = probe === "1" && (v === "2" || v === "3");
  const saved = save === "1" && v === "3";
  const frist = K.probe.PROBE_LIEFERFRIST_TEXT;
  return (
    <SitePage site={publicSite(c)}>
      {/* Texte stammen aus den Beschriftungen im Admin */}
      <h1>{saved ? tx(L, "d2_title") : c.texts.thanksTitle}</h1>
      <p style={{ fontSize: 19 }}>{saved ? tx(L, "d2_text") : probe === "1" ? c.ui.thanksTrial : c.texts.thanksText}</p>
      {saved && <DankePrice text={tx(L, "d2_price")} />}
      {v2probe && (
        <>
          <h2>{tx(L, "d_next")}</h2>
          <p style={{ fontSize: 19 }}>{frist ? tx(L, "d_text", { frist }) : tx(L, "d_text", { frist: "bald" })}</p>
          <p><TrackLink className="btn" href={waHref(K.links.whatsapp, K.links.whatsappProbeText)} newTab name="whatsappClick" data={{ ort: "danke" }}>{tx(L, "d_wa")}</TrackLink></p>
        </>
      )}
      <p><a href="/">{tx(L, "d_home")}</a></p>
    </SitePage>
  );
}
