/** Vergleich V1 (live, /api/quote der Produktion, nur lesend) gegen V2 (lokal gerechnet). Schreibt docs/VERGLEICH_V2.md. */
import { writeFileSync } from "node:fs";
import { computeV2, defaultSelV2, normalizeV2, type SelV2 } from "../src/lib/pricing-v2";

const v1base = {
  kinds: { short: true, long: false }, types: [], qtyShort: 7, qtyLong: 1, longMinutes: 10, effortShort: "simple", effortLong: "simple", subtitles: "none", animation: "none",
  thumbnails: 0, thumbShort: false, colorGrading: false, soundDesign: false, publishing: false, platforms: [] as string[], consulting: false, onboardingExtended: false, express: false,
};
const v2 = (p: Partial<SelV2>): SelV2 => ({ ...defaultSelV2(), ...p });
type Row = { name: string; a: any; b: SelV2 };
const rows: Row[] = [
  { name: "7 Kurzvideos einfach", a: {}, b: v2({}) },
  { name: "10 Kurzvideos einfach", a: { qtyShort: 10 }, b: v2({ qtyShort: 10 }) },
  { name: "10 Kurz mittel, Untertitel einfach, Vorschaubild, Farbkorrektur, Sounddesign, Veröffentlichung TikTok und Instagram", a: { qtyShort: 10, effortShort: "medium", subtitles: "simple", thumbShort: true, colorGrading: true, soundDesign: true, publishing: true, platforms: ["tiktok", "instagram"] }, b: v2({ qtyShort: 10, material: "clips", options: ["sub_std", "thumb", "color", "sounddesign", "publish"], platforms: ["tiktok", "instagram"] }) },
  { name: "7 Kurz plus 1 Lang (10 Min) einfach", a: { kinds: { short: true, long: true } }, b: v2({ art: "both" }) },
  { name: "20 Kurzvideos einfach", a: { qtyShort: 20 }, b: v2({ qtyShort: 20 }) },
  { name: "30 Kurzvideos einfach (Mengenrabatt)", a: { qtyShort: 30 }, b: v2({ qtyShort: 30 }) },
  { name: "7 Kurz mittel", a: { effortShort: "medium" }, b: v2({ material: "clips" }) },
  { name: "7 Kurz einfach, Untertitel Wort für Wort", a: { subtitles: "complex" }, b: v2({ options: ["sub_anim"] }) },
  { name: "10 Kurz einfach, Express", a: { qtyShort: 10, express: true }, b: v2({ qtyShort: 10, options: ["express"] }) },
  { name: "7 Kurz einfach, Beratung", a: { consulting: true }, b: v2({ options: ["consulting"] }) },
  { name: "5 Langvideos (10 Min) einfach", a: { kinds: { short: false, long: true }, qtyLong: 5 }, b: v2({ art: "long", qtyLong: 5 }) },
  { name: "10 Kurz mittel, Untertitel animiert, Titel und Grafik Animation", a: { qtyShort: 10, effortShort: "medium", subtitles: "complex", animation: "medium" }, b: v2({ qtyShort: 10, material: "clips", options: ["sub_anim", "title_anim"] }) },
  { name: "50 Kurz einfach, Veröffentlichung 3 Plattformen", a: { qtyShort: 50, publishing: true, platforms: ["instagram", "tiktok", "youtube"] }, b: v2({ qtyShort: 50, options: ["publish"], platforms: ["instagram", "tiktok", "youtube"] }) },
  { name: "7 Kurz einfach, Erweitertes Onboarding", a: { onboardingExtended: true }, b: v2({ options: ["onboarding"] }) },
  { name: "10 Kurz, Look Social (V1 nächstes: Untertitel animiert)", a: { qtyShort: 10, subtitles: "complex" }, b: v2({ qtyShort: 10, options: ["sub_anim", "tone_clean", "music"] }) },
  { name: "10 Kurz, Look Premium (V1 nächstes: aufwendig, Untertitel animiert, Animation mittel, Farbkorrektur, Sounddesign)", a: { qtyShort: 10, effortShort: "complex", subtitles: "complex", animation: "medium", colorGrading: true, soundDesign: true }, b: v2({ qtyShort: 10, options: ["sub_anim", "tone_clean", "music", "title_anim", "sounddesign", "color"] }) },
];

async function main() {
  const out = ["# Vergleich Preise V1 gegen V2", "", `Stand ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC. V1: Live-Rechnung der Produktion (/api/quote). V2: lokal aus konfigurator.config.ts. Preise netto pro Monat, ohne einmalige Posten.`, "", "| # | Konfiguration | V1 | V2 | Stufe V2 | Abweichung |", "|---|---|---|---|---|---|"];
  let i = 0;
  for (const r of rows) {
    i++;
    const res = await fetch("https://www.onmedia-edit.de/api/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ selection: { ...v1base, ...r.a } }) });
    const q = await res.json();
    const p1 = q.monthly ?? null;
    const c = computeV2(normalizeV2(r.b));
    const p2 = c.internal.monthlySell;
    const shown = c.pub.monthly;
    const d = p1 === null ? "V1 unter Mindestpreis" : shown === null ? "V2 unter Mindestpreis" : p2 === p1 ? "gleich" : `${p2 > p1 ? "+" : ""}${Math.round(p2 - p1)} Euro`;
    out.push(`| ${i} | ${r.name} | ${p1 ?? "unter Min."} | ${shown ?? `unter Min. (${Math.round(p2)})`} | ${c.eff.level === "simple" ? "einfach" : c.eff.level === "medium" ? "mittel" : "aufwendig"} | ${d} |`);
  }
  writeFileSync("docs/VERGLEICH_V2.md", out.join("\n") + "\n");
  console.log(out.join("\n"));
}
main();
