import { clientIp, publicRateLimit } from "@/lib/auth";
import { requestHooks } from "@/lib/hooks";
import { sendRequestMail } from "@/lib/mail";
import { INTERESTS, WHO } from "@/lib/new-texts";
import { parseContact, saveRequest } from "@/lib/requests";

export const dynamic = "force-dynamic";

/** Probevideo-Anfrage von der neuen Seite (/new). Nutzt den vorhandenen Anfrage-Mechanismus: speichern, Mail, Honeypot, Rate Limit. */
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max) : "");

export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Ungültige Anfrage." }, { status: 400 });
  }
  if (body?.website) return Response.json({ ok: true }); // Honeypot
  if (!(await publicRateLimit("lead", await clientIp()))) {
    return Response.json({ error: "Gerade kommen viele Anfragen von dir. Versuch es in einer Stunde noch einmal." }, { status: 429 });
  }
  const parsed = parseContact(body?.contact);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });

  const who = WHO.some((w) => w.id === body?.who) ? (body.who as string) : "offen";
  const interest = INTERESTS.some((i) => i.id === body?.interest) ? (body.interest as string) : "offen";
  const lead = {
    who, interest, link: clean(body?.link, 300), stelle: clean(body?.stelle, 40),
    utm_source: clean(body?.utm?.utm_source, 100), utm_medium: clean(body?.utm?.utm_medium, 100), utm_campaign: clean(body?.utm?.utm_campaign, 100),
  };
  // Zusammenfassung zuerst in die Nachricht, damit Admin und Mail sie ohne Umbau zeigen.
  const head = [
    `Neue Seite /new, ich bin: ${WHO.find((w) => w.id === who)?.label ?? "nicht angegeben"}`,
    `Interesse: ${INTERESTS.find((i) => i.id === interest)?.label ?? interest}`,
    lead.link && `Material oder Profil: ${lead.link}`,
    `Quelle: ${lead.utm_source || "-"} / ${lead.utm_medium || "-"} / ${lead.utm_campaign || "-"} (Stelle: ${lead.stelle || "-"})`,
  ].filter(Boolean).join("\n");
  const contact = { ...parsed.contact, message: parsed.contact.message ? `${head}\n\n${parsed.contact.message}` : head };

  const saved = await saveRequest({ kind: "individuell", trial: true, contact, lead, consentAt: new Date().toISOString() });
  const mail = await sendRequestMail(saved);
  if (!mail.sent) console.warn("Mail nicht gesendet:", mail.reason);
  try {
    await requestHooks.onRequestCreated(saved);
  } catch (e) {
    console.warn("Hook Fehler (wird ignoriert):", e);
  }
  return Response.json({ ok: true });
}
