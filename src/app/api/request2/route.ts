import { clientIp, publicRateLimit } from "@/lib/auth";
import { requestHooks } from "@/lib/hooks";
import { sendCustomerMail, sendRequestMail } from "@/lib/mail";
import { getPublished } from "@/lib/config-store";
import { configSummary } from "@/lib/summary";
import { loadCfg } from "@/lib/konfigurator.store";
import { computeV3, normalizeV3 } from "@/lib/pricing-v3";
import { parseContact, parseSaveContact, saveRequest } from "@/lib/requests";

export const dynamic = "force-dynamic";

const UTM = ["c", "utm_source", "utm_medium", "utm_campaign"];

/** Konfigurator V3: Probevideo-Anfrage (trial) oder direkte Anfrage. Speichert Konfiguration, Preis und Aufwand intern. */
export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Ungültige Anfrage." }, { status: 400 }); }
  if (body?.website) return Response.json({ ok: true });
  if (!(await publicRateLimit("request", await clientIp()))) {
    return Response.json({ error: "Gerade kommen viele Anfragen von dir. Versuch es in einer Stunde noch einmal." }, { status: 429 });
  }
  const save = body?.save === true;
  const profile = String(body?.profile ?? "").trim().slice(0, 300);
  const parsed = save ? parseSaveContact(body?.contact) : parseContact({ ...body?.contact, message: [body?.contact?.message, profile && `Profil oder Kanal: ${profile}`].filter(Boolean).join("\n\n") });
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });

  const cfg = await loadCfg();
  const sel = normalizeV3(body?.selection, cfg);
  const r = computeV3(sel, cfg);
  if (r.internal.empty) return Response.json({ error: "Bitte wähle zuerst aus, was du möchtest." }, { status: 400 });

  const params = new URLSearchParams(String(body?.source ?? "").slice(0, 300));
  const quelle = UTM.map((k) => params.get(k) && `${k}=${params.get(k)}`).filter(Boolean).join(", ") || "direkt";
  const saved = await saveRequest({
    kind: "konfigurator", trial: body?.trial === true, contact: parsed.contact, quote: r.internal, consentAt: new Date().toISOString(),
    v2: {
      sel, white: sel.white, quelle, profil: profile, save,
      // Abrechnungsart, Preis je Video, Schätzung und der Aufschlag, der zum Zeitpunkt der Anfrage galt
      billing: sel.billing, perVideo: r.pub.perVideo, estimate: sel.billing === "bedarf" ? r.internal.videos : null, markupPct: sel.billing === "bedarf" ? cfg.prices.bedarfMarkupPct : null,
    },
  });
  const mail = await sendRequestMail(saved);
  if (!mail.sent) console.warn("Mail nicht gesendet:", mail.reason);
  if (save) {
    // Genau eine Mail an die angegebene Adresse. Keine Liste, keine Folgemails.
    const site = (await getPublished()).site;
    const labels = Object.fromEntries(cfg.platforms.map((p) => [p.id, p.label]));
    const custMail = await sendCustomerMail(saved, { lines: configSummary(sel, r.pub, labels), contactEmail: site.contact.email, whatsapp: cfg.links.whatsapp, cal: cfg.links.cal });
    if (!custMail.sent) console.warn("Kundenmail nicht gesendet:", custMail.reason);
  }
  try { await requestHooks.onRequestCreated(saved); } catch (e) { console.warn("Hook Fehler (wird ignoriert):", e); }
  return Response.json({ ok: true });
}
