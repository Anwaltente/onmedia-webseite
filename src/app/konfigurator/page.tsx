import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ConfiguratorV2 from "@/components/ConfiguratorV2";
import { getPublished } from "@/lib/config-store";
import { loadCfg } from "@/lib/konfigurator.store";
import { publicCatalog } from "@/lib/konfigurator.public";
import { defaultSelV2, normalizeV2 } from "@/lib/pricing-v2";
import { publicSite } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = publicSite(await getPublished()).seo.konfigurator;
  return { title: seo.title, description: seo.description, alternates: { canonical: "/konfigurator" } };
}

/** Konfigurator V2. Der Kurzweg (Schritt 1, dann Ergebnis) gilt nur bei White Label. Die alte Version liegt unter /konfiguratorV1. */
export default async function Konfigurator({ searchParams }: { searchParams: Promise<{ n?: string; preview?: string }> }) {
  const { n, preview } = await searchParams;
  if (preview === "1") redirect("/konfiguratorV1?preview=1");
  const c = await getPublished();
  const cfg = await loadCfg();
  const cat = publicCatalog(cfg);
  const initial = defaultSelV2(cfg);
  const num = Math.round(Number(n));
  if (Number.isFinite(num) && num > 0) initial.qtyShort = num;
  const ui = { next: c.ui.navNext, back: c.ui.navBack, unit: c.ui.priceUnit, from: c.ui.priceFrom, consent: c.texts.consent, disclaimer: c.texts.disclaimer };
  return <ConfiguratorV2 cat={cat} initial={normalizeV2(initial, cfg)} ui={ui} />;
}
