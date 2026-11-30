import crypto from "node:crypto";
import { kv } from "./store";
import { addProduced, getCustomer, listCustomers, periodStart, today, type Customer } from "./customers";
import { getCutter, cutterSees, type Cutter } from "./cutters";
import { checkHttps, checkLink, type PortalSettings } from "./portal-settings";
import { earliestDelivery } from "./delivery";
import type { Terms } from "./site";
import { audit } from "./audit";

/**
 * Einreichungen (Videos) mit Status, Zähler und Zugriffsschutz.
 * Alle Funktionen prüfen die Rechte selbst anhand des Actors, die Oberfläche ist nie die einzige Sperre:
 * - Kunde: nur die eigenen Videos, nur lesen und neu einreichen.
 * - Cutter: nur Videos von Kunden in seinem Bereich, nur Status, Link zum fertigen Video, Hinweis, Rückfrage, Zähler.
 * - Admin: alles.
 */

export type VideoStatus = "queue" | "progress" | "done";
export type Format = "short" | "long";
export type Video = {
  id: string;
  customerId: string;
  title: string;
  rawUrl: string;
  provider: string;
  rawPassword: string;
  briefing: string;
  wishDate: string;
  refs: string[];
  format: Format | "";
  platform: string;
  targetMinutes: number | null;
  extras: string[];
  assets: string;
  express: boolean;
  status: VideoStatus;
  estimatedDone: string;
  /** Kurzer Hinweis des Cutters an den Kunden, kein Chat. */
  cutterNote: string;
  /** Rückfrage: Material fehlt. Der Kunde sieht sie deutlich. */
  flag: { text: string; at: string } | null;
  downloadUrl: string;
  doneAt: string;
  /** Der Zähler wurde für dieses Video schon erhöht (nie doppelt zählen, auch nicht nach erneutem Öffnen). */
  counted: boolean;
  createdAt: string;
  history: { at: string; by: string; from: VideoStatus | ""; to: VideoStatus }[];
};

export type Actor =
  | { role: "admin" }
  | { role: "cutter"; cutter: Cutter }
  | { role: "customer"; customer: Customer };

export const PLATFORMS = ["reel", "short", "tiktok", "youtube", "other"] as const;
export const EXTRAS = ["subtitles", "animation", "thumbnail", "publishing"] as const;
const P = "video:";
const rid = () => crypto.randomBytes(6).toString("hex");
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const err = (error: string, field?: string) => ({ ok: false as const, error, field });

const who = (a: Actor) => (a.role === "admin" ? { role: "admin" as const, label: "Admin" } : a.role === "cutter" ? { role: "cutter" as const, label: a.cutter.name } : { role: "customer" as const, label: a.customer.company || a.customer.name });

/* ------------------------------------------------------------ lesen */

export type VideoView = Omit<Video, "history" | "counted"> & { customerName: string; open: boolean };

const label = (c: Customer | null) => (c ? c.company || c.name : "Gelöschter Kunde");

async function customerMap(): Promise<Map<string, Customer>> {
  return new Map((await listCustomers()).map((c) => [c.id, c]));
}

/** Videos, die dieser Actor sehen darf. Cutter sehen nur den Firmennamen, nie Kontaktdaten. */
export async function listVideos(actor: Actor, filter: { customerId?: string; status?: VideoStatus } = {}): Promise<VideoView[]> {
  const customers = await customerMap();
  const all = (await kv().list<Video>(P)).map((x) => x.value);
  const seen = all.filter((v) => {
    if (actor.role === "customer") return v.customerId === actor.customer.id;
    if (actor.role === "cutter") return cutterSees(actor.cutter, v.customerId);
    return true;
  });
  return seen
    .filter((v) => (!filter.customerId || v.customerId === filter.customerId) && (!filter.status || v.status === filter.status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(({ history: _h, counted: _c, ...v }) => ({
      ...v,
      // Der Kunde sieht den Download erst, wenn das Video fertig ist.
      downloadUrl: actor.role === "customer" && v.status !== "done" ? "" : v.downloadUrl,
      customerName: label(customers.get(v.customerId) ?? null),
      open: v.status !== "done",
    }));
}

export async function getVideo(id: string): Promise<Video | null> {
  return /^[a-f0-9]{12}$/.test(id) ? kv().get<Video>(P + id) : null;
}

export async function openCount(customerId: string): Promise<number> {
  return (await kv().list<Video>(P)).filter((x) => x.value.customerId === customerId && x.value.status !== "done").length;
}

/** Plätze für den Kunden: belegt von erlaubt, und wann wieder Platz ist (früheste voraussichtliche Fertigstellung eines offenen Videos). */
export async function queueInfo(customer: Customer): Promise<{ used: number; limit: number; free: boolean; nextFree: string | null }> {
  const open = (await kv().list<Video>(P)).map((x) => x.value).filter((v) => v.customerId === customer.id && v.status !== "done");
  const nextFree = open.map((v) => v.estimatedDone).sort()[0] ?? null;
  return { used: open.length, limit: customer.queueLimit, free: open.length < customer.queueLimit, nextFree };
}

/* ------------------------------------------------------------ einreichen */

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export type SubmitInput = Record<string, unknown>;

/** Prüft die Eingabe vollständig auf dem Server und legt die Einreichung an. */
export async function submitVideo(customer: Customer, raw: SubmitInput, settings: PortalSettings, terms: Terms): Promise<{ ok: true; video: Video } | { ok: false; error: string; field?: string }> {
  if (!customer.submission) return err("Die Einreichung ist für dich nicht freigeschaltet.");
  const q = await queueInfo(customer);
  if (!q.free) return err(`Alle ${q.limit} Plätze sind belegt.${q.nextFree ? ` Das nächste Video wird voraussichtlich bis ${q.nextFree.split("-").reverse().join(".")} fertig.` : ""}`);

  const title = str(raw.title, 120);
  if (title.length < 3) return err("Bitte gib einen Titel an (mindestens 3 Zeichen).", "title");
  const link = checkLink(str(raw.rawUrl, 1000), settings.providers);
  if (!link.ok) return err(link.error, "rawUrl");
  const briefing = str(raw.briefing, 4000);
  if (briefing.length < 10) return err("Bitte beschreibe kurz, was entstehen soll (mindestens 10 Zeichen).", "briefing");

  const wishDate = str(raw.wishDate, 10);
  if (wishDate && (!DATE.test(wishDate) || Number.isNaN(Date.parse(wishDate)))) return err("Der Wunschtermin ist ungültig.", "wishDate");
  if (wishDate && wishDate < today()) return err("Der Wunschtermin liegt in der Vergangenheit.", "wishDate");

  const refsIn = Array.isArray(raw.refs) ? raw.refs.map((r) => str(r, 1000)).filter(Boolean) : [];
  if (refsIn.length > 5) return err("Du kannst bis zu 5 Referenzen angeben.", "refs");
  const refs: string[] = [];
  for (const r of refsIn) { const c = checkHttps(r); if (!c.ok) return err(`Referenz "${r.slice(0, 40)}": ${c.error}`, "refs"); refs.push(c.url); }

  const format = raw.format === "short" || raw.format === "long" ? (raw.format as Format) : "";
  const platform = (PLATFORMS as readonly string[]).includes(raw.platform as string) ? (raw.platform as string) : "";
  const minutesNum = raw.targetMinutes === "" || raw.targetMinutes == null ? null : Number(raw.targetMinutes);
  if (minutesNum !== null && !(Number.isInteger(minutesNum) && minutesNum >= 1 && minutesNum <= 180)) return err("Die Länge liegt zwischen 1 und 180 Minuten.", "targetMinutes");

  // Zusatzwünsche nur, wenn der Kunde sie gebucht hat.
  const s = customer.selection;
  const booked: Record<string, boolean> = { subtitles: s.subtitles !== "none", animation: s.animation !== "none", thumbnail: s.thumbShort || s.thumbnails > 0, publishing: s.publishing };
  const extras = [...new Set(Array.isArray(raw.extras) ? raw.extras.filter((x): x is string => typeof x === "string") : [])].filter((x) => (EXTRAS as readonly string[]).includes(x));
  if (extras.some((x) => !booked[x])) return err("Ein gewünschter Zusatz ist in deinem Paket nicht gebucht.", "extras");

  const express = raw.express === true;
  if (express && !customer.allowExpress) return err("Express ist für dich nicht freigeschaltet.", "express");

  const rawPassword = str(raw.rawPassword, 100);
  const assets = str(raw.assets, 500);
  const req = settings.required;
  if (req.wishDate && !wishDate) return err("Bitte gib einen Wunschtermin an.", "wishDate");
  if (req.refs && refs.length === 0) return err("Bitte gib mindestens eine Referenz an.", "refs");
  if (req.format && !format) return err("Bitte wähle Kurz oder Lang.", "format");
  if (req.platform && !platform) return err("Bitte wähle eine Plattform.", "platform");
  if (req.targetMinutes && minutesNum === null) return err("Bitte gib die Länge in Minuten an.", "targetMinutes");
  if (req.assets && !assets) return err("Bitte gib Hinweise zu Musik, Logos oder Schriften an.", "assets");

  const v: Video = {
    id: rid(), customerId: customer.id, title, rawUrl: link.url, provider: link.provider, rawPassword, briefing, wishDate, refs, format, platform,
    targetMinutes: minutesNum, extras, assets, express, status: "queue",
    estimatedDone: earliestDelivery(terms, { format, minutes: minutesNum ?? undefined, express }),
    cutterNote: "", flag: null, downloadUrl: "", doneAt: "", counted: false, createdAt: new Date().toISOString(),
    history: [{ at: new Date().toISOString(), by: customer.company || customer.name, from: "", to: "queue" }],
  };
  await kv().set(P + v.id, v);
  await audit(who({ role: "customer", customer }), "Video eingereicht", `${customer.company || customer.name}: ${title}`);
  return { ok: true, video: v };
}

/* ------------------------------------------------------------ bearbeiten (Cutter und Admin) */

export type MovePatch = { status?: VideoStatus; downloadUrl?: string; format?: Format; cutterNote?: string; flag?: string | null; estimatedDone?: string };

/** Darf dieser Actor dieses Video bearbeiten? Kunden nie, Cutter nur im eigenen Bereich. */
export function canEdit(actor: Actor, v: Pick<Video, "customerId">): boolean {
  if (actor.role === "admin") return true;
  if (actor.role === "cutter") return cutterSees(actor.cutter, v.customerId);
  return false;
}

/**
 * Status, Hinweis, Rückfrage und Link ändern. Regeln: "Fertig" nur mit Download Link (https) und Format.
 * Das erste Mal auf "Fertig" zählt genau einmal im Zähler der laufenden Vertragsperiode.
 */
export async function updateVideo(actor: Actor, id: string, p: MovePatch): Promise<{ ok: true; video: Video; becameDone: boolean; newFlag: boolean } | { ok: false; error: string; code: number }> {
  const v = await getVideo(id);
  if (!v || !canEdit(actor, v)) return { ok: false, error: "Video nicht gefunden.", code: 404 };
  const before = v.status;

  if (p.format === "short" || p.format === "long") v.format = p.format;
  if (typeof p.cutterNote === "string") v.cutterNote = p.cutterNote.trim().slice(0, 500);
  if (typeof p.estimatedDone === "string") {
    if (!DATE.test(p.estimatedDone)) return { ok: false, error: "Das Datum ist ungültig.", code: 400 };
    v.estimatedDone = p.estimatedDone;
  }
  let newFlag = false;
  if (p.flag === null) v.flag = null;
  else if (typeof p.flag === "string") {
    const text = p.flag.trim().slice(0, 300);
    if (!text) return { ok: false, error: "Bitte schreibe kurz, was fehlt.", code: 400 };
    v.flag = { text, at: new Date().toISOString() };
    newFlag = true;
  }
  if (typeof p.downloadUrl === "string") {
    if (p.downloadUrl.trim() === "") v.downloadUrl = "";
    else { const c = checkHttps(p.downloadUrl); if (!c.ok) return { ok: false, error: c.error, code: 400 }; v.downloadUrl = c.url; }
  }
  if (p.status && p.status !== v.status) {
    if (!["queue", "progress", "done"].includes(p.status)) return { ok: false, error: "Unbekannter Status.", code: 400 };
    if (p.status === "done") {
      if (!v.downloadUrl) return { ok: false, error: "Für Fertig brauchst du den Link zum fertigen Video.", code: 400 };
      if (!v.format) return { ok: false, error: "Für Fertig brauchst du das Format (Kurz oder Lang).", code: 400 };
    }
    v.status = p.status;
    v.history.push({ at: new Date().toISOString(), by: who(actor).label, from: before, to: p.status });
  }
  if (v.status === "done" && before !== "done") {
    v.doneAt = new Date().toISOString();
    v.flag = null;
  }
  let becameDone = false;
  if (v.status === "done" && !v.counted) {
    const c = await getCustomer(v.customerId);
    if (c) { await addProduced(c.id, v.format as Format, 1, periodStart(c.startDate, v.doneAt.slice(0, 10))); v.counted = true; becameDone = true; }
  }
  await kv().set(P + v.id, v);
  const bits = [p.status && before !== p.status ? `Status ${before} zu ${p.status}` : "", p.downloadUrl !== undefined ? "Link geändert" : "", p.flag !== undefined ? (p.flag === null ? "Rückfrage entfernt" : "Rückfrage gesetzt") : "", p.cutterNote !== undefined ? "Hinweis geändert" : ""].filter(Boolean);
  if (bits.length) await audit(who(actor), "Video bearbeitet", `${v.title}`, bits.join(", "));
  return { ok: true, video: v, becameDone, newFlag };
}

/** Admin: Einreichung löschen. */
export async function deleteVideo(id: string): Promise<boolean> {
  if (!(await getVideo(id))) return false;
  await kv().del(P + id);
  return true;
}

/** Cutter: Zähler plus eins bei einem Kunden in seinem Bereich. */
export async function bumpAsCutter(cutter: Cutter, customerId: string, kind: Format): Promise<Customer | null> {
  const fresh = await getCutter(cutter.id);
  if (!fresh || fresh.blocked || !cutterSees(fresh, customerId)) return null;
  const c = await addProduced(customerId, kind, 1);
  if (c) await audit({ role: "cutter", label: fresh.name }, "Zähler plus eins", c.company || c.name, kind === "short" ? "Kurzvideo" : "Langvideo");
  return c;
}

/** Fertige Einreichungen, die älter als die Aufbewahrungsfrist sind, löschen (aus dem Admin angestoßen). */
export async function purgeOldVideos(months: number): Promise<number> {
  const limit = new Date();
  limit.setUTCMonth(limit.getUTCMonth() - months);
  const cut = limit.toISOString();
  let n = 0;
  for (const { key, value } of await kv().list<Video>(P)) if (value.status === "done" && value.doneAt && value.doneAt < cut) { await kv().del(key); n++; }
  return n;
}

/* ------------------------------------------------------------ Vorlagen */

export type Template = { id: string; name: string; fields: Record<string, unknown> };
const TP = (cid: string) => `template:${cid}:`;
const KEEP = ["briefing", "refs", "format", "platform", "targetMinutes", "extras", "assets"];

export async function listTemplates(customerId: string): Promise<Template[]> {
  return (await kv().list<Template>(TP(customerId))).map((x) => x.value).sort((a, b) => a.name.localeCompare(b.name, "de"));
}
export async function saveTemplate(customerId: string, name: string, raw: SubmitInput): Promise<Template | null> {
  const n = str(name, 60);
  if (!n) return null;
  if ((await listTemplates(customerId)).length >= 30) return null;
  const fields: Record<string, unknown> = {};
  for (const k of KEEP) if (raw[k] !== undefined) fields[k] = k === "briefing" || k === "assets" ? str(raw[k], 4000) : raw[k];
  const t: Template = { id: rid(), name: n, fields };
  await kv().set(TP(customerId) + t.id, t);
  return t;
}
export async function deleteTemplate(customerId: string, id: string): Promise<boolean> {
  if (!/^[a-f0-9]{12}$/.test(id) || !(await kv().get(TP(customerId) + id))) return false;
  await kv().del(TP(customerId) + id);
  return true;
}
