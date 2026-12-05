import { loadCfg } from "@/lib/konfigurator.store";
import { choiceDeltas, choiceUnits, computeV3, normalizeV3 } from "@/lib/pricing-v3";
import { trackServer } from "@/lib/track-server";

export const dynamic = "force-dynamic";

/** Konfigurator V3: Preis und Aufpreis je Auswahl. Rechnet auf dem Server. */
export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Ungültige Anfrage." }, { status: 400 }); }
  const cfg = await loadCfg();
  const sel = normalizeV3(body?.selection, cfg);
  const r = computeV3(sel, cfg);
  const tg = body?.toggle;
  if (tg && typeof tg.option === "string" && typeof tg.pid === "string") {
    const label = ["konfigOptionToggle", `option=${tg.option.slice(0, 30)}`, `on=${tg.on === true}`, `vorher=${Math.round(Number(tg.before) || 0)}`, `nachher=${Math.round(r.internal.monthlySell)}`].join("|");
    try { await trackServer(req, { t: "ev", pid: tg.pid, k: "evt", path: "/konfigurator", label }); } catch { /* Messung darf nie stören */ }
  }
  return Response.json({ sel, quote: r.pub, deltas: choiceDeltas(sel, cfg), units: choiceUnits(sel, cfg) }, { headers: { "Cache-Control": "no-store" } });
}
