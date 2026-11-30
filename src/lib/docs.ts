import crypto from "node:crypto";
import { kv } from "./store";
import type { Customer } from "./customers";

/**
 * Dokumentenbibliothek (PDF). Der Admin lädt hoch, Kunden laden über kurzlebige, signierte Links herunter.
 * Sichtbarkeit: "Alle" sieht jeder Kunde, eine Option (zum Beispiel erweitertes Onboarding) nur, wer sie gebucht hat.
 * Je Kunde kann der Admin ein Dokument von Hand freigeben oder sperren (docsGrant), das schlägt die Automatik.
 *
 * shortcut: Die Datei liegt als Base64 in der Datenbank. Gut bis 3 MB je PDF (Anfragen sind auf 4,5 MB begrenzt),
 * bei größeren Dateien auf Vercel Blob (privat) umstellen.
 */

export type DocScope = "all" | "onboardingExtended" | "manual";
export type Doc = { id: string; title: string; description: string; version: number; fileName: string; size: number; scope: DocScope; updatedAt: string };

export const MAX_PDF_BYTES = 3 * 1024 * 1024;
const P = "doc:";
const F = "docfile:";
const rid = () => crypto.randomBytes(6).toString("hex");

export async function listDocs(): Promise<Doc[]> {
  return (await kv().list<Doc>(P)).map((x) => x.value).sort((a, b) => a.title.localeCompare(b.title, "de"));
}
export async function getDoc(id: string): Promise<Doc | null> {
  return /^[a-f0-9]{12}$/.test(id) ? kv().get<Doc>(P + id) : null;
}

const isPdf = (b: Buffer) => b.length > 8 && b.subarray(0, 5).toString("latin1") === "%PDF-";

/** Neu anlegen oder (mit id) eine neue Version hochladen: die alte Datei wird ersetzt, der Kunde sieht immer die aktuelle. */
export async function saveDoc(input: { id?: string; title: string; description: string; scope: DocScope; fileName?: string; data?: Buffer }): Promise<{ ok: true; doc: Doc } | { ok: false; error: string }> {
  const title = input.title.trim().slice(0, 120);
  if (!title) return { ok: false, error: "Bitte einen Titel angeben." };
  if (!["all", "onboardingExtended", "manual"].includes(input.scope)) return { ok: false, error: "Unbekannte Freigabe." };
  const existing = input.id ? await getDoc(input.id) : null;
  if (input.id && !existing) return { ok: false, error: "Dokument unbekannt." };
  if (!existing && !input.data) return { ok: false, error: "Bitte eine PDF Datei wählen." };
  if (input.data) {
    if (input.data.length > MAX_PDF_BYTES) return { ok: false, error: "Die Datei ist größer als 3 MB." };
    if (!isPdf(input.data)) return { ok: false, error: "Das ist keine PDF Datei." };
  }
  const doc: Doc = {
    id: existing?.id ?? rid(), title, description: input.description.trim().slice(0, 500), scope: input.scope,
    version: (existing?.version ?? 0) + (input.data ? 1 : 0) || 1,
    fileName: input.data ? (input.fileName ?? "dokument.pdf").replace(/[^\w.\- ]+/g, "_").slice(0, 100) : existing!.fileName,
    size: input.data ? input.data.length : existing!.size,
    updatedAt: input.data ? new Date().toISOString() : existing!.updatedAt,
  };
  if (input.data) await kv().set(F + doc.id, { b64: input.data.toString("base64") });
  await kv().set(P + doc.id, doc);
  return { ok: true, doc };
}

export async function deleteDoc(id: string): Promise<boolean> {
  if (!(await getDoc(id))) return false;
  await kv().del(P + id);
  await kv().del(F + id);
  return true;
}

export async function readDocFile(id: string): Promise<Buffer | null> {
  const f = await kv().get<{ b64: string }>(F + id);
  return f ? Buffer.from(f.b64, "base64") : null;
}

/** Darf dieser Kunde dieses Dokument sehen? Admin-Freigabe oder Sperre schlägt die Automatik. */
export function customerMaySee(c: Pick<Customer, "docsGrant" | "selection" | "tiles">, d: Pick<Doc, "id" | "scope">): boolean {
  if (!c.tiles.documents) return false;
  const manual = c.docsGrant?.[d.id];
  if (typeof manual === "boolean") return manual;
  if (d.scope === "all") return true;
  if (d.scope === "onboardingExtended") return Boolean(c.selection.onboardingExtended);
  return false;
}

export async function docsFor(c: Customer): Promise<Doc[]> {
  return (await listDocs()).filter((d) => customerMaySee(c, d));
}

/* ------------------------------------------------------------ signierte Links */

const secret = () => process.env.PORTAL_SECRET || process.env.ADMIN_PASSWORD_HASH || process.env.DATABASE_URL || "nur-fuer-die-lokale-entwicklung";
const sign = (docId: string, customerId: string, exp: number) => crypto.createHmac("sha256", secret()).update(`${docId}.${customerId}.${exp}`).digest("base64url");

/** Link, der 5 Minuten gilt und an Dokument und Kunde gebunden ist. Zusätzlich ist beim Abruf die Anmeldung nötig. */
export function signedDocUrl(docId: string, customerId: string, ttlSeconds = 300): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `/api/portal/doc/${docId}?exp=${exp}&sig=${sign(docId, customerId, exp)}`;
}

export function verifyDocSignature(docId: string, customerId: string, exp: string | null, sig: string | null): boolean {
  const e = Number(exp);
  if (!sig || !Number.isInteger(e) || e < Math.floor(Date.now() / 1000)) return false;
  const want = Buffer.from(sign(docId, customerId, e));
  const got = Buffer.from(sig);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}
