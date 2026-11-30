import crypto from "node:crypto";
import { kv } from "./store";
import { hashPassword, verifyPassword } from "./auth-hash";

/**
 * Cutter: dürfen nur Einreichungen bearbeiten (Status, Link zum fertigen Video, Hinweis, Zähler plus).
 * Alles andere ist ihnen serverseitig verwehrt, siehe lib/videos.ts (moveVideo, bumpAsCutter) und die Routen unter /api/cutter.
 * Sichtbarkeit: alle Kunden oder nur zugeordnete (umschaltbar je Cutter).
 */

export type Cutter = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  mustChange: boolean;
  blocked: boolean;
  allCustomers: boolean;
  customerIds: string[];
  /** E-Mail bei neuen Einreichungen. */
  notify: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};
export type CutterView = Omit<Cutter, "passwordHash">;
export const cutterView = ({ passwordHash: _h, ...rest }: Cutter): CutterView => rest;

const P = "cutter:";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const rid = () => crypto.randomBytes(6).toString("hex");
const DUMMY = hashPassword("kein-cutter");

export async function getCutter(id: string): Promise<Cutter | null> {
  return /^[a-f0-9]{12}$/.test(id) ? kv().get<Cutter>(P + id) : null;
}
const save = (c: Cutter) => kv().set(P + c.id, c);

export async function listCutters(): Promise<Cutter[]> {
  return (await kv().list<Cutter>(P)).map((x) => x.value).sort((a, b) => a.name.localeCompare(b.name, "de"));
}

export async function findCutterByEmail(email: string): Promise<Cutter | null> {
  const e = email.trim().toLowerCase();
  return (await listCutters()).find((c) => c.email.toLowerCase() === e) ?? null;
}

export async function createCutter(i: { name: string; email: string; password: string; allCustomers?: boolean; customerIds?: string[] }): Promise<{ ok: true; cutter: Cutter } | { ok: false; error: string }> {
  if (!i.name?.trim()) return { ok: false, error: "Bitte einen Namen angeben." };
  if (!EMAIL.test(i.email?.trim() ?? "")) return { ok: false, error: "Die E-Mail-Adresse ist ungültig." };
  if ((i.password ?? "").length < 8) return { ok: false, error: "Das Startpasswort braucht mindestens 8 Zeichen." };
  if (await findCutterByEmail(i.email)) return { ok: false, error: "Diese E-Mail-Adresse hat schon einen Zugang." };
  const c: Cutter = {
    id: rid(), name: i.name.trim(), email: i.email.trim(), passwordHash: hashPassword(i.password), mustChange: true, blocked: false,
    allCustomers: i.allCustomers ?? true, customerIds: [...new Set(i.customerIds ?? [])], notify: true, lastLoginAt: null, createdAt: new Date().toISOString(),
  };
  await save(c);
  return { ok: true, cutter: c };
}

export async function updateCutter(id: string, p: Partial<Pick<Cutter, "name" | "email" | "blocked" | "allCustomers" | "customerIds" | "notify">> & { password?: string }): Promise<{ ok: true; cutter: Cutter } | { ok: false; error: string }> {
  const c = await getCutter(id);
  if (!c) return { ok: false, error: "Cutter unbekannt." };
  if (p.name !== undefined) { if (!p.name.trim()) return { ok: false, error: "Bitte einen Namen angeben." }; c.name = p.name.trim(); }
  if (p.email !== undefined) {
    if (!EMAIL.test(p.email.trim())) return { ok: false, error: "Die E-Mail-Adresse ist ungültig." };
    const other = await findCutterByEmail(p.email);
    if (other && other.id !== id) return { ok: false, error: "Diese E-Mail-Adresse hat schon einen Zugang." };
    c.email = p.email.trim();
  }
  if (typeof p.blocked === "boolean") c.blocked = p.blocked;
  if (typeof p.allCustomers === "boolean") c.allCustomers = p.allCustomers;
  if (Array.isArray(p.customerIds)) c.customerIds = [...new Set(p.customerIds.filter((x) => typeof x === "string"))];
  if (typeof p.notify === "boolean") c.notify = p.notify;
  if (p.password !== undefined) {
    if (p.password.length < 8) return { ok: false, error: "Das Passwort braucht mindestens 8 Zeichen." };
    c.passwordHash = hashPassword(p.password);
    c.mustChange = true;
  }
  await save(c);
  return { ok: true, cutter: c };
}

export async function deleteCutter(id: string): Promise<boolean> {
  if (!(await getCutter(id))) return false;
  await kv().del(P + id);
  return true;
}

/** Anmeldung, läuft auch bei unbekannter Adresse gleich lange. Gesperrte Cutter kommen nicht hinein. */
export async function verifyCutterLogin(email: string, password: string): Promise<Cutter | null> {
  const c = await findCutterByEmail(email);
  const ok = verifyPassword(password, c?.passwordHash ?? DUMMY);
  if (!c || !ok || c.blocked) return null;
  c.lastLoginAt = new Date().toISOString();
  await save(c);
  return c;
}

/** Setzt das Passwort über den Einmal-Link. */
export async function cutterSetOwnPassword(id: string, password: string): Promise<{ ok: boolean; error?: string }> {
  if (password.length < 10) return { ok: false, error: "Bitte mindestens 10 Zeichen wählen." };
  const c = await getCutter(id);
  if (!c) return { ok: false, error: "Zugang unbekannt." };
  c.passwordHash = hashPassword(password);
  c.mustChange = false;
  await save(c);
  return { ok: true };
}

/** Darf dieser Cutter Daten dieses Kunden sehen und bearbeiten? */
export const cutterSees = (c: Pick<Cutter, "allCustomers" | "customerIds" | "blocked">, customerId: string) => !c.blocked && (c.allCustomers || c.customerIds.includes(customerId));
