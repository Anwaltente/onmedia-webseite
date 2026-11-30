import crypto from "node:crypto";
import { kv } from "./store";
import { hashPassword, verifyPassword } from "./auth-hash";
import type { Selection } from "./types";

/**
 * Kunden mit Zugang zum Kundenbereich. Alle Daten legt der Admin an.
 * Speicher: ein Eintrag "customer:<id>" je Kunde im einfachen Schlüssel-Wert-Speicher.
 * shortcut: Suche und Login laden alle Kunden und filtern im Speicher. Gut bis einige hundert Kunden, danach eigene Tabelle mit Index.
 */

export type Produced = { short: number; long: number };

export type Customer = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  passwordHash: string;
  /** true, solange der Kunde sein Startpasswort noch ändern darf (und muss). */
  mustChange: boolean;
  /** Vertragsbeginn, JJJJ-MM-TT */
  startDate: string;
  minTermMonths: number;
  /** Gebuchtes Paket im laufenden Monat. */
  selection: Selection;
  /** Änderungswunsch für den Folgemonat und ab wann er gilt. */
  nextSelection: Selection | null;
  nextFrom: string | null;
  /** Kündigung des Kunden eingegangen am (JJJJ-MM-TT). */
  cancelRequestedOn: string | null;
  /** Produzierte Videos je Monat ("2026-11"). */
  produced: Record<string, Produced>;
  /** Nur für dich, der Kunde sieht sie nie. */
  notes: string;
  createdAt: string;
};

/** Das darf der Kunde sehen: ohne Hash und ohne interne Notizen. */
export type CustomerView = Omit<Customer, "passwordHash" | "notes">;

const P = "customer:";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Heutiges Datum in Deutschland, JJJJ-MM-TT. */
export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
export const monthOf = (d = today()) => d.slice(0, 7);

/** Addiert Monate zu einem Datum und begrenzt den Tag auf das Monatsende (31. Januar + 1 Monat = 28. Februar). */
export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = m - 1 + n;
  const yy = y + Math.floor(t / 12);
  const mm = ((t % 12) + 12) % 12;
  const last = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
  return `${yy}-${String(mm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
export const firstOfNextMonth = (d = today()) => addMonths(`${d.slice(0, 8)}01`, 1);
export const earliestCancel = (c: Pick<Customer, "startDate" | "minTermMonths">) => addMonths(c.startDate, c.minTermMonths);
export const canCancel = (c: Pick<Customer, "startDate" | "minTermMonths" | "cancelRequestedOn">, d = today()) => !c.cancelRequestedOn && d >= earliestCancel(c);

/** Für den Admin: alles außer dem Passwort-Hash. */
export const adminView = ({ passwordHash: _h, ...rest }: Customer) => rest;
export const view = ({ passwordHash: _h, notes: _n, ...rest }: Customer): CustomerView => rest;

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const rid = () => crypto.randomBytes(6).toString("hex");

/** Ein Änderungswunsch gilt ab dem Folgemonat. Ist dieser Tag erreicht, wird er zum gebuchten Paket. */
function rollover(c: Customer, d = today()): boolean {
  if (c.nextSelection && c.nextFrom && d >= c.nextFrom) {
    c.selection = c.nextSelection;
    c.nextSelection = null;
    c.nextFrom = null;
    return true;
  }
  return false;
}

async function load(id: string): Promise<Customer | null> {
  if (!/^[a-f0-9]{12}$/.test(id)) return null;
  const c = await kv().get<Customer>(P + id);
  if (!c) return null;
  if (rollover(c)) await kv().set(P + id, c);
  return c;
}
const save = (c: Customer) => kv().set(P + c.id, c);

export const getCustomer = load;

export async function listCustomers(q = ""): Promise<Customer[]> {
  const all = (await kv().list<Customer>(P)).map((x) => x.value);
  for (const c of all) if (rollover(c)) await save(c);
  const needle = q.trim().toLowerCase();
  const hit = needle ? all.filter((c) => [c.name, c.company, c.email, c.phone, c.notes].some((f) => f.toLowerCase().includes(needle))) : all;
  return hit.sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name, "de"));
}

export async function findByEmail(email: string): Promise<Customer | null> {
  const e = email.trim().toLowerCase();
  const all = await listCustomers();
  return all.find((c) => c.email.toLowerCase() === e) ?? null;
}

export type CustomerInput = Partial<Pick<Customer, "name" | "company" | "email" | "phone" | "startDate" | "minTermMonths" | "notes" | "selection" | "cancelRequestedOn">>;

function check(input: CustomerInput): string | null {
  if (input.name !== undefined && !input.name.trim()) return "Bitte einen Namen angeben.";
  if (input.email !== undefined && !EMAIL.test(input.email.trim())) return "Die E-Mail-Adresse ist ungültig.";
  if (input.startDate !== undefined && !DATE.test(input.startDate)) return "Das Startdatum muss JJJJ-MM-TT sein.";
  if (input.minTermMonths !== undefined && !(Number.isInteger(input.minTermMonths) && input.minTermMonths >= 0 && input.minTermMonths <= 36)) return "Die Mindestlaufzeit liegt zwischen 0 und 36 Monaten.";
  if (input.cancelRequestedOn != null && input.cancelRequestedOn !== "" && !DATE.test(input.cancelRequestedOn)) return "Das Kündigungsdatum muss JJJJ-MM-TT sein.";
  return null;
}

export async function createCustomer(input: CustomerInput & { password: string; selection: Selection }): Promise<{ ok: true; customer: Customer } | { ok: false; error: string }> {
  const err = check({ ...input, startDate: input.startDate ?? today() });
  if (err) return { ok: false, error: err };
  if (!input.name?.trim() || !input.email?.trim()) return { ok: false, error: "Name und E-Mail-Adresse sind Pflicht." };
  if ((input.password ?? "").length < 8) return { ok: false, error: "Das Startpasswort braucht mindestens 8 Zeichen." };
  if (await findByEmail(input.email)) return { ok: false, error: "Diese E-Mail-Adresse hat schon einen Zugang." };
  const c: Customer = {
    id: rid(),
    name: input.name.trim(),
    company: (input.company ?? "").trim(),
    email: input.email.trim(),
    phone: (input.phone ?? "").trim(),
    passwordHash: hashPassword(input.password),
    mustChange: true,
    startDate: input.startDate ?? today(),
    minTermMonths: input.minTermMonths ?? 3,
    selection: input.selection,
    nextSelection: null,
    nextFrom: null,
    cancelRequestedOn: null,
    produced: {},
    notes: (input.notes ?? "").trim(),
    createdAt: new Date().toISOString(),
  };
  await save(c);
  return { ok: true, customer: c };
}

export async function updateCustomer(id: string, input: CustomerInput): Promise<{ ok: true; customer: Customer } | { ok: false; error: string }> {
  const c = await load(id);
  if (!c) return { ok: false, error: "Kunde unbekannt." };
  const err = check(input);
  if (err) return { ok: false, error: err };
  if (input.email !== undefined && input.email.trim().toLowerCase() !== c.email.toLowerCase()) {
    const other = await findByEmail(input.email);
    if (other && other.id !== id) return { ok: false, error: "Diese E-Mail-Adresse hat schon einen Zugang." };
  }
  if (input.name !== undefined) c.name = input.name.trim();
  if (input.company !== undefined) c.company = input.company.trim();
  if (input.email !== undefined) c.email = input.email.trim();
  if (input.phone !== undefined) c.phone = input.phone.trim();
  if (input.startDate !== undefined) c.startDate = input.startDate;
  if (input.minTermMonths !== undefined) c.minTermMonths = input.minTermMonths;
  if (input.notes !== undefined) c.notes = input.notes.trim();
  if (input.selection !== undefined) c.selection = input.selection;
  if (input.cancelRequestedOn !== undefined) c.cancelRequestedOn = input.cancelRequestedOn || null;
  await save(c);
  return { ok: true, customer: c };
}

export async function deleteCustomer(id: string): Promise<boolean> {
  if (!(await load(id))) return false;
  await kv().del(P + id);
  return true;
}

/** +1 oder -1 für fertig bearbeitete Videos im Monat. Nie unter 0. */
export async function addProduced(id: string, kind: "short" | "long", delta: 1 | -1, month = monthOf()): Promise<Customer | null> {
  const c = await load(id);
  if (!c || !/^\d{4}-\d{2}$/.test(month)) return null;
  const cur = c.produced[month] ?? { short: 0, long: 0 };
  c.produced[month] = { ...cur, [kind]: Math.max(0, cur[kind] + delta) };
  await save(c);
  return c;
}

/** Der Admin setzt ein Passwort. Der Kunde darf es danach einmal selbst ändern. */
export async function adminSetPassword(id: string, password: string): Promise<{ ok: boolean; error?: string }> {
  if (password.length < 8) return { ok: false, error: "Das Passwort braucht mindestens 8 Zeichen." };
  const c = await load(id);
  if (!c) return { ok: false, error: "Kunde unbekannt." };
  c.passwordHash = hashPassword(password);
  c.mustChange = true;
  await save(c);
  return { ok: true };
}

/** Der Kunde ändert sein Passwort. Nur solange es noch das Startpasswort ist, danach nur der Admin. */
export async function customerChangePassword(id: string, password: string): Promise<{ ok: boolean; error?: string }> {
  if (password.length < 10) return { ok: false, error: "Bitte mindestens 10 Zeichen wählen." };
  const c = await load(id);
  if (!c) return { ok: false, error: "Kunde unbekannt." };
  if (!c.mustChange) return { ok: false, error: "Das Passwort kann nur noch ich ändern. Schreib uns bitte." };
  if (verifyPassword(password, c.passwordHash)) return { ok: false, error: "Das neue Passwort muss sich vom Startpasswort unterscheiden." };
  c.passwordHash = hashPassword(password);
  c.mustChange = false;
  await save(c);
  return { ok: true };
}

const DUMMY = hashPassword("kein-kunde");

/** Anmeldung. Läuft auch bei unbekannter Adresse gleich lange, damit man sie nicht erraten kann. */
export async function verifyLogin(email: string, password: string): Promise<Customer | null> {
  const c = await findByEmail(email);
  const ok = verifyPassword(password, c?.passwordHash ?? DUMMY);
  return c && ok ? c : null;
}

export async function setNextSelection(id: string, sel: Selection | null): Promise<Customer | null> {
  const c = await load(id);
  if (!c) return null;
  c.nextSelection = sel ? clone(sel) : null;
  c.nextFrom = sel ? firstOfNextMonth() : null;
  await save(c);
  return c;
}

export async function requestCancel(id: string): Promise<{ ok: boolean; error?: string; customer?: Customer }> {
  const c = await load(id);
  if (!c) return { ok: false, error: "Kunde unbekannt." };
  if (c.cancelRequestedOn) return { ok: false, error: "Deine Kündigung ist schon eingegangen." };
  if (!canCancel(c)) return { ok: false, error: `Eine Kündigung ist erst ab dem ${earliestCancel(c)} möglich.` };
  c.cancelRequestedOn = today();
  await save(c);
  return { ok: true, customer: c };
}
