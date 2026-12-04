import { activeConfig } from "@/lib/active-config";
import { clientIp, publicRateLimit } from "@/lib/auth";
import { requestHooks } from "@/lib/hooks";
import { sendRequestMail } from "@/lib/mail";
import { computeQuote, normalizeSelection } from "@/lib/pricing";
import { parseContact, saveRequest } from "@/lib/requests";

export const dynamic = "force-dynamic";

/** Speichert eine Anfrage aus dem Konfigurator und schickt eine Mail an ON-Media. */
export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Ungültige Anfrage." }, { status: 400 });
  }
  // Honeypot: Menschen sehen das Feld nicht, Bots füllen es aus.
  if (body?.website) return Response.json({ ok: true });

  if (!(await publicRateLimit("request", await clientIp()))) {
    return Response.json({ error: "Gerade kommen viele Anfragen von dir. Versuch es in einer Stunde noch einmal." }, { status: 429 });
  }
  const parsed = parseContact(body?.contact);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });

  const { config } = await activeConfig(false);
  const selection = normalizeSelection(config, body?.selection);
  const quote = computeQuote(config, selection);
  if (quote.empty) return Response.json({ error: "Bitte wähle zuerst aus, was du möchtest." }, { status: 400 });

  const saved = await saveRequest({ kind: "konfigurator", trial: body?.trial === true && config.site.promos.trial.enabled, contact: parsed.contact, selection, quote, consentAt: new Date().toISOString() });
  const mail = await sendRequestMail(saved);
  if (!mail.sent) console.warn("Mail nicht gesendet:", mail.reason);
  try {
    await requestHooks.onRequestCreated(saved);
  } catch (e) {
    console.warn("Hook Fehler (wird ignoriert):", e);
  }
  return Response.json({ ok: true });
}
