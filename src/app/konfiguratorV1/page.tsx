import type { Metadata } from "next";
import Configurator from "@/components/Configurator";
import { activeConfig } from "@/lib/active-config";
import { getPublished } from "@/lib/config-store";
import { publicConfig } from "@/lib/sanitize";
import { defaultSelection } from "@/lib/seed";
import { publicSite } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = publicSite(await getPublished()).seo.konfigurator;
  return { title: seo.title, description: seo.description, alternates: { canonical: "/konfiguratorV1" }, robots: { index: false } };
}

export default async function KonfiguratorV1({ searchParams }: { searchParams: Promise<{ preview?: string; n?: string }> }) {
  const { preview, n } = await searchParams;
  const { config, isPreview } = await activeConfig(preview === "1");
  const initial = defaultSelection(config);
  // Menge aus dem Mini-Regler der Startseite übernehmen, begrenzt auf den erlaubten Bereich.
  const q = config.quantity.short;
  const num = Math.round(Number(n));
  if (Number.isFinite(num) && num > 0) initial.qtyShort = Math.min(Math.max(num, q.min), q.max);
  return <Configurator cfg={publicConfig(config)} initial={initial} preview={isPreview} />;
}
