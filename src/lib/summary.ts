import type { SelV3 } from "./pricing-v3";
import type { PublicQuote } from "./types";

const eur = (n: number) => (Number.isInteger(n) ? n.toLocaleString("de-DE") : n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

/** Warum das persönliche Angebot (Cal.com) hervorgehoben wird. Schwellen stehen in der Config. */
export function personalReason(sel: SelV3, quote: Pick<PublicQuote, "monthly" | "videos"> | null, c: { priceOver: number; videosFrom: number }): "preis" | "menge" | "whiteLabel" | null {
  if (!quote || quote.monthly === null) return sel.white ? "whiteLabel" : null;
  if (quote.monthly > c.priceOver) return "preis";
  if (quote.videos >= c.videosFrom) return "menge";
  return sel.white ? "whiteLabel" : null;
}

/** Konfiguration in lesbaren Zeilen (Videos, Extras, Preis pro Video, Modus). Für WhatsApp (höchstens 5 Zeilen) und beide Mails. */
export function configSummary(sel: SelV3, q: PublicQuote, platformLabels: Record<string, string> = {}): string[] {
  const hasShort = q.lines.some((l) => l.key === "edit-short"), hasLong = q.lines.some((l) => l.key === "edit-long");
  const vids = [hasShort && `${sel.qtyShort} Kurzvideos`, hasLong && `${sel.qtyLong} Langvideos à ${sel.longMinutes} Min.`].filter(Boolean);
  const extras = q.lines.filter((l) => !l.key.startsWith("edit-")).map((l) => l.label);
  const per = q.perShort != null && q.perLong != null ? `${eur(q.perShort)} Euro pro Kurzvideo, ${eur(q.perLong)} Euro pro Langvideo` : `${eur(q.perVideo ?? 0)} Euro`;
  const plats = sel.platforms.map((p) => platformLabels[p] ?? p).join(", ");
  const bedarf = q.billing === "bedarf";
  return [
    `Videos: ${vids.join(" und ")}${plats ? ` (${plats})` : ""}`,
    `Extras: ${extras.length ? extras.join(", ") : "keine"}`,
    `Preis pro Video: ${per} (netto)`,
    `Modus: ${bedarf ? "Nach Bedarf" : `Monatsmenge${q.monthly !== null ? `, ${eur(q.monthly)} Euro im Monat` : ""}`}`,
  ];
}
