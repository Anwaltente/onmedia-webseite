import { loadCfg } from "@/lib/konfigurator.store";
import { computeV2, normalizeV2, optionDeltas } from "@/lib/pricing-v2";
import { trackServer } from "@/lib/track-server";

export const dynamic = "force-dynamic";

/** Konfigurator V2: Preis und Aufpreis je Schalter. Minuten und Stufen verlassen den Server nie. */
export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Ungültige Anfrage." }, { status: 400 }); }
  const cfg = await loadCfg();
  const sel = normalizeV2(body?.selection, cfg);
  const r = computeV2(sel, cfg);
  const tg = body?.toggle;
  if (tg && typeof tg.option === "string" && typeof tg.pid === "string") {
    // Aufwand in Minuten wird nur hier, auf dem Server, an das Ereignis gehängt.
    const label = ["konfigOptionToggle", `option=${tg.option.slice(0, 30)}`, `on=${tg.on === true}`, `vorher=${Math.round(Number(tg.before) || 0)}`, `nachher=${Math.round(r.internal.monthlySell)}`, `min=${r.eff.perVideo}`].join("|");
    try { await trackServer(req, { t: "ev", pid: tg.pid, k: "evt", path: "/konfigurator", label }); } catch { /* Messung darf nie stören */ }
  }
  return Response.json({ sel, quote: r.pub, deltas: optionDeltas(sel, cfg) }, { headers: { "Cache-Control": "no-store" } });
}
