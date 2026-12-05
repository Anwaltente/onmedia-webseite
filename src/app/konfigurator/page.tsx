import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ConfiguratorV2 from "@/components/ConfiguratorV2";
import { getPublished } from "@/lib/config-store";
import { publicCatalog } from "@/lib/konfigurator.public";
import { defaultSelV2, normalizeV2 } from "@/lib/pricing-v2";
import { publicSite } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = publicSite(await getPublished()).seo.konfigurator;
  return { title: seo.title, description: seo.description, alternates: { canonical: "/konfigurator" } };
}

/** Konfigurator V2. ?pfad=schnell zeigt nur Schritt 1 und dann das Ergebnis (Probevideo). Die alte Version liegt unter /konfiguratorV1. */
export default async function Konfigurator({ searchParams }: { searchParams: Promise<{ pfad?: string; probe?: string; n?: string; preview?: string }> }) {
  const { pfad, probe, n, preview } = await searchParams;
  if (preview === "1") redirect("/konfiguratorV1?preview=1");
  const c = await getPublished();
  const cat = publicCatalog();
  const initial = defaultSelV2();
  const num = Math.round(Number(n));
  if (Number.isFinite(num) && num > 0) initial.qtyShort = num;
  const ui = { next: c.ui.navNext, back: c.ui.navBack, unit: c.ui.priceUnit, from: c.ui.priceFrom, consent: c.texts.consent, disclaimer: c.texts.disclaimer };
  return <ConfiguratorV2 cat={cat} initial={normalizeV2(initial)} schnell={pfad === "schnell" || probe === "1"} ui={ui} />;
}
