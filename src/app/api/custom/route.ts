import { clientIp, publicRateLimit } from "@/lib/auth";
import { requestHooks } from "@/lib/hooks";
import { sendRequestMail } from "@/lib/mail";
import { parseContact, saveRequest } from "@/lib/requests";

export const dynamic = "force-dynamic";

/** Individuelle Anfrage ohne Preis. */
export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Ungültige Anfrage." }, { status: 400 });
  }
  if (body?.website) return Response.json({ ok: true });
  if (!(await publicRateLimit("custom", await clientIp()))) {
    return Response.json({ error: "Gerade kommen viele Anfragen von dir. Versuch es in einer Stunde noch einmal." }, { status: 429 });
  }
  const parsed = parseContact(body?.contact);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  if (!parsed.contact.message) return Response.json({ error: "Bitte schreib kurz, was du brauchst." }, { status: 400 });

  const saved = await saveRequest({ kind: "individuell", contact: parsed.contact, consentAt: new Date().toISOString() });
  const mail = await sendRequestMail(saved);
  if (!mail.sent) console.warn("Mail nicht gesendet:", mail.reason);
  try {
    await requestHooks.onRequestCreated(saved);
  } catch (e) {
    console.warn("Hook Fehler (wird ignoriert):", e);
  }
  return Response.json({ ok: true });
}
