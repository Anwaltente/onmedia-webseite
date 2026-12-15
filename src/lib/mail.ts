import type { StoredRequest } from "./requests";

/**
 * Mailversand über Resend (https://resend.com), per einfachem HTTP Aufruf, ohne zusätzliches Paket.
 * Ohne RESEND_API_KEY wird nichts gesendet. Die Anfrage ist dann trotzdem gespeichert.
 */

const eur = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 2 })} Euro`;

export function requestMailText(r: StoredRequest): string {
  const c = r.contact;
  const out: string[] = r.v2?.save ? [
    "Konfiguration gespeichert (der Kunde hat sie per Mail bekommen)",
    `Abrechnung: ${r.v2.billing === "bedarf" ? "NACH BEDARF" : "Monatsmenge"}`,
    `Probevideo gewünscht: ${r.trial ? "JA" : "nein"}`,
    "",
    `Mail des Kunden: ${c.email}`,
    `Name: ${c.name}`,
  ] : [
    r.lead ? "Neue Probevideo-Anfrage von der neuen Seite (/new)" : r.trial ? "Neue Probevideo-Anfrage aus dem Konfigurator" : r.kind === "konfigurator" ? "Neue Anfrage aus dem Konfigurator" : "Neue individuelle Anfrage",
    ...(r.v2?.billing === "bedarf" ? ["ABRECHNUNG: NACH BEDARF (Preis pro Video, kein festes Kontingent)"] : r.v2 ? ["Abrechnung: Monatsmenge"] : []),
    "",
    `Name: ${c.name}`,
    ...(r.v2?.save ? [] : [
    `Firma: ${c.company || "nicht angegeben"}`,
    `Mail: ${c.email}`,
    `Telefon: ${c.phone || "nicht angegeben"}`,
    "",
    `Nachricht: ${c.message || "keine"}`,
  ])];
  if (r.quote && r.kind === "konfigurator") {
    const bedarf = r.v2?.billing === "bedarf";
    out.push("", bedarf ? "Richtwert Nach Bedarf (netto, zzgl. MwSt.)" : "Richtwert (netto, zzgl. MwSt.)");
    out.push(`Preis pro Video: ${r.v2?.perVideo != null ? eur(r.v2.perVideo) : "siehe Auswahl"}${bedarf ? `, Aufschlag Nach Bedarf: ${r.v2?.markupPct ?? "?"} %` : ""}`);
    for (const l of r.quote.lines) out.push(`${l.once ? "einmalig" : bedarf ? "Beispielmonat" : "monatlich"}: ${l.label}${l.detail ? ` (${l.detail})` : ""}: ${eur(l.sell)}`);
    out.push(`${bedarf ? "Beispielmonat (geschätzt)" : "Pro Monat"}: ${eur(r.quote.monthlySell)}, im ersten Monat: ${eur(r.quote.monthlySellFirstMonth)}`);
    out.push(`Einmalig: ${eur(r.quote.onceSell)}`);
    if (r.quote.monthlyCost > 0) out.push(`Intern: Einkauf pro Monat ${eur(r.quote.monthlyCost)}, Gewinn pro Monat ${eur(r.quote.monthlyProfit)}`);
    out.push("", "Auswahl:", JSON.stringify(r.selection ?? r.v2?.sel, null, 2));
  }
  if (r.v2) out.push("", `White Label: ${r.v2.white ? "ja" : "nein"}`, `Quelle: ${r.v2.quelle}`, `Profil oder Kanal: ${r.v2.profil || "nicht angegeben"}`);
  out.push("", `Eingang: ${r.createdAt}`, `ID: ${r.id}`);
  return out.join("\n");
}

export async function sendRequestMail(r: StoredRequest): Promise<{ sent: boolean; reason?: string }> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.MAIL_TO;
  const from = process.env.MAIL_FROM;
  if (!key || !to || !from) return { sent: false, reason: "RESEND_API_KEY, MAIL_TO oder MAIL_FROM fehlt" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: r.contact.email,
        subject: r.v2?.save ? `${r.v2.billing === "bedarf" ? "[Nach Bedarf] " : ""}${r.trial ? "Probevideo gewünscht, Konfiguration gespeichert" : "Konfiguration gespeichert"}: ${r.contact.email}` : `${r.v2?.billing === "bedarf" ? "[Nach Bedarf] " : ""}${r.trial ? "Probevideo-Anfrage" : r.kind === "konfigurator" ? "Anfrage" : "Individuelle Anfrage"} von ${r.contact.name}${r.contact.company ? `, ${r.contact.company}` : ""}`,
        text: requestMailText(r),
      }),
    });
    if (!res.ok) return { sent: false, reason: `Resend antwortete mit Status ${res.status}` };
    return { sent: true };
  } catch (e) {
    return { sent: false, reason: e instanceof Error ? e.message : "Unbekannter Fehler" };
  }
}

/**
 * Bestätigung an den Kunden mit seiner Konfiguration, einmalig nach dem Speichern.
 * Kein Marketing: keine Liste, keine Folgemails, die Adresse wird nur dafür verwendet.
 */
export async function sendCustomerMail(r: StoredRequest, o: { lines: string[]; contactEmail: string; whatsapp: string; cal: string }): Promise<{ sent: boolean; reason?: string }> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) return { sent: false, reason: "RESEND_API_KEY oder MAIL_FROM fehlt" };
  const text = [
    "Hallo,",
    "",
    "hier ist deine Konfiguration von onmedia-edit.de, wie du sie gespeichert hast:",
    "",
    ...o.lines,
    "",
    "Alle Preise sind netto und ein Richtwert. Den genauen Preis stimmen wir danach mit dir ab.",
    ...(r.trial ? ["", "Du möchtest ein kostenloses Probevideo. Schick uns dafür 1 bis 3 Clips als Link oder per WhatsApp, wir melden uns dann bei dir."] : []),
    "",
    "Du kannst dich direkt melden:",
    `WhatsApp: ${o.whatsapp}`,
    `15 Minuten Gespräch buchen: ${o.cal}`,
    `Mail: ${o.contactEmail}`,
    "",
    "Dein Team von ON-Media",
  ].join("\n");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [r.contact.email], reply_to: o.contactEmail, subject: "Deine Konfiguration von ON-Media", text }),
    });
    if (!res.ok) return { sent: false, reason: `Resend antwortete mit Status ${res.status}` };
    return { sent: true };
  } catch (e) {
    return { sent: false, reason: e instanceof Error ? e.message : "Unbekannter Fehler" };
  }
}
