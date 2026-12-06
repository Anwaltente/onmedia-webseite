import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ConfiguratorV3 from "@/components/ConfiguratorV3";
import { getPublished } from "@/lib/config-store";
import { loadCfg } from "@/lib/konfigurator.store";
import { publicCatalog } from "@/lib/konfigurator.public";
import { defaultSelV3, normalizeV3 } from "@/lib/pricing-v3";
import { publicSite } from "@/lib/site";
import { configuratorTexts, tx } from "@/lib/texts";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = publicSite(await getPublished()).seo.konfigurator;
  return { title: seo.title, description: seo.description, alternates: { canonical: "/konfigurator" } };
}

/** Konfigurator V3 (feste Preise, Alltagsfragen, Kurz und Lang aus den Plattformen). Die alte Version liegt unter /konfiguratorV1. */
export default async function Konfigurator({ searchParams }: { searchParams: Promise<{ n?: string; b?: string; preview?: string }> }) {
  const { n, b, preview } = await searchParams;
  if (preview === "1") redirect("/konfiguratorV1?preview=1");
  const c = await getPublished();
  const cfg = await loadCfg();
  const cat = publicCatalog(cfg);
  const initial = defaultSelV3(cfg);
  const num = Math.round(Number(n));
  if (Number.isFinite(num) && num > 0) { initial.qtyShort = num; }
  if (b === "bedarf") initial.billing = "bedarf";
  const ui = { next: c.ui.navNext, back: c.ui.navBack, unit: c.ui.priceUnit, from: c.ui.priceFrom, consent: c.texts.consent, disclaimer: c.texts.disclaimer };
  const pct = cfg.prices.firstMonthPct;
  const frist = tx(c.site.labels, "h_offer_frist");
  const offer = pct > 0 ? { text: tx(c.site.labels, "h_offer", { pct: String(pct).replace(".", ","), frist }), frist } : null;
  return <ConfiguratorV3 t={configuratorTexts(c.site.labels)} offer={offer} cat={cat} initial={normalizeV3(initial, cfg)} ui={ui} />;
}
