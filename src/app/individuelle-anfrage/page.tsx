import type { Metadata } from "next";
import { redirect } from "next/navigation";
import CustomForm from "@/components/CustomForm";
import { SitePage } from "@/components/site/SiteChrome";
import { getPublished } from "@/lib/config-store";
import { publicSite } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = publicSite(await getPublished()).seo.individuell;
  return { title: seo.title, description: seo.description, alternates: { canonical: "/individuelle-anfrage" } };
}

export default async function Individuell({ searchParams }: { searchParams: Promise<{ probe?: string }> }) {
  const { probe } = await searchParams;
  const c = await getPublished();
  const site = publicSite(c);
  const { texts, ui } = c;
  // Das Probevideo ist immer das Ergebnis des Konfigurators, alte Links führen dorthin.
  if (probe === "1" && site.promos.trial.enabled) redirect("/konfigurator?pfad=schnell");
  const trial = false;
  return (
    <SitePage site={site}>
      <h1>{trial ? site.promos.trial.label : texts.customTitle}</h1>
      <p style={{ fontSize: 19 }}>{trial ? site.promos.trial.text : texts.customText}</p>
      {trial && <p>{site.promos.trial.terms} Schreib uns kurz, worum es geht, und schick uns danach dein Material.</p>}
      <CustomForm consent={texts.consent} ui={ui} />
      <p style={{ marginTop: 28 }}><a href="/konfigurator">{ui.useConfiguratorInstead}</a></p>
    </SitePage>
  );
}
