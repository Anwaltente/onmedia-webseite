import crypto from "node:crypto";
import { kv } from "./store";
import type { InternalQuote, Selection } from "./types";
import type { SelV3 } from "./pricing-v3";

/** Anfragen speichern, lesen, Status ändern, als CSV ausgeben. */

export type Status = "neu" | "in Arbeit" | "angenommen" | "abgelehnt";
export const STATUSES: Status[] = ["neu", "in Arbeit", "angenommen", "abgelehnt"];

export type Contact = { name: string; company: string; email: string; phone: string; message: string };

export type StoredRequest = {
  id: string;
  kind: "konfigurator" | "individuell";
  createdAt: string;
  status: Status;
  contact: Contact;
  selection?: Selection;
  /** Anfrage ist die Bitte um ein kostenloses Probevideo. */
  trial?: boolean;
  /** Neue Startseite: Zielgruppe, Paket, Material und Quelle (UTM) für die Auswertung. */
  lead?: { who: string; interest: string; link: string; stelle: string; utm_source: string; utm_medium: string; utm_campaign: string;
    /** Nur mit Zustimmung: Besuche, Tage seit dem ersten Besuch und Erstkontakt. */
    ctx?: { n: number; d: number; gap: number; src: string; med: string; camp: string; ref: string; land: string } };
  /** Konfigurator V2: Auswahl und interner Aufwand (Minuten und Stufe sieht nur ON Media). */
  v2?: { sel: SelV3; white: boolean; quelle: string; profil: string; save?: boolean; billing?: "monat" | "bedarf"; perVideo?: number | null; estimate?: number | null; markupPct?: number | null };
  /** Interne Fassung mit Einkauf, Marge, Gewinn. Nur im Admin sichtbar. */
  quote?: InternalQuote;
  consentAt: string;
  /** Interne Notiz, nur im Admin. */
  note?: string;
};

export async function saveRequest(r: Omit<StoredRequest, "id" | "createdAt" | "status">): Promise<StoredRequest> {
  const createdAt = new Date().toISOString();
  const id = `${createdAt.replace(/\D/g, "").slice(0, 14)}-${crypto.randomBytes(3).toString("hex")}`;
  const full: StoredRequest = { ...r, id, createdAt, status: "neu" };
  await kv().set(`request:${id}`, full);
  return full;
}

export async function listRequests(): Promise<StoredRequest[]> {
  const rows = await kv().list<StoredRequest>("request:");
  return rows.map((r) => r.value).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function setStatus(id: string, status: Status): Promise<boolean> {
  if (!STATUSES.includes(status)) return false;
  const key = `request:${id}`;
  const r = await kv().get<StoredRequest>(key);
  if (!r) return false;
  await kv().set(key, { ...r, status });
  return true;
}

export async function setNote(id: string, note: string): Promise<boolean> {
  const key = `request:${id}`;
  const r = await kv().get<StoredRequest>(key);
  if (!r) return false;
  await kv().set(key, { ...r, note: note.slice(0, 4000) });
  return true;
}

/** Schützt vor Formeln in Tabellenprogrammen (Zeile beginnt mit = + - @). */
const safe = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export function toCsv(rows: StoredRequest[]): string {
  const head = ["ID", "Eingang", "Art", "Status", "Name", "Firma", "Mail", "Telefon", "Nachricht", "Abrechnung", "Preis pro Video", "Geschätzte Menge", "Aufschlag Nach Bedarf", "Videos", "Richtwert pro Monat", "Einmalig", "Einkauf pro Monat", "Gewinn pro Monat", "Notiz", "Auswahl", "Zielgruppe", "Interesse", "Material", "utm_source", "utm_medium", "utm_campaign", "Besuch Nr.", "Erstkontakt"];
  const lines = rows.map((r) =>
    [
      r.id,
      r.createdAt,
      r.kind,
      r.status,
      r.contact.name,
      r.contact.company,
      r.contact.email,
      r.contact.phone,
      r.contact.message,
      r.v2?.billing === "bedarf" ? "Nach Bedarf" : r.v2 ? "Monatsmenge" : "",
      r.v2?.perVideo ?? "",
      r.v2?.estimate ?? "",
      r.v2?.markupPct ?? "",
      r.quote?.videos ?? "",
      r.quote?.monthlySell ?? "",
      r.quote?.onceSell ?? "",
      r.quote?.monthlyCost ?? "",
      r.quote?.monthlyProfit ?? "",
      r.note ?? "",
      r.selection ? JSON.stringify(r.selection) : "",
      r.lead?.who ?? "",
      r.lead?.interest ?? "",
      r.lead?.link ?? "",
      r.lead?.utm_source ?? "",
      r.lead?.utm_medium ?? "",
      r.lead?.utm_campaign ?? "",
      r.lead?.ctx?.n ?? "",
      r.lead?.ctx ? [r.lead.ctx.src, r.lead.ctx.med, r.lead.ctx.camp, r.lead.ctx.ref].filter(Boolean).join(" / ") || "Direkt" : "",
    ]
      .map(safe)
      .join(";"),
  );
  // BOM, damit Excel Umlaute richtig anzeigt
  return "﻿" + [head.map(safe).join(";"), ...lines].join("\r\n");
}

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Konfiguration speichern: nur die Mailadresse ist Pflicht, der Name ist freiwillig. Die Einwilligung ist der Knopfdruck mit Link zur Datenschutzerklärung. */
export function parseSaveContact(raw: any): { ok: true; contact: Contact } | { ok: false; error: string } {
  const email = clip(raw?.email, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, error: "Bitte gib eine gültige Mailadresse an." };
  return { ok: true, contact: { name: clip(raw?.name, 120) || "Ohne Namen", company: "", email, phone: "", message: "" } };
}

/** Prüft die Kontaktdaten aus dem Formular. */
export function parseContact(raw: any): { ok: true; contact: Contact } | { ok: false; error: string } {
  const contact: Contact = {
    name: clip(raw?.name, 120),
    company: clip(raw?.company, 160),
    email: clip(raw?.email, 200),
    phone: clip(raw?.phone, 60),
    message: clip(raw?.message, 4000),
  };
  if (!contact.name) return { ok: false, error: "Bitte gib deinen Namen an." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email)) return { ok: false, error: "Bitte gib eine gültige Mailadresse an." };
  if (raw?.consent !== true) return { ok: false, error: "Bitte bestätige den Hinweis zum Datenschutz." };
  return { ok: true, contact };
}
