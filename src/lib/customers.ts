import crypto from "node:crypto";
import { kv } from "./store";
import { hashPassword, verifyPassword } from "./auth-hash";
import type { Selection } from "./types";
import { addDays, addMonths, dayBefore, nextPeriodStart, periodStart, today } from "./contract-dates";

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
  /** Abrechnung: feste Monatsmenge (Standard) oder Nach Bedarf (kein Kontingent, Zähler nur als Übersicht). */
  billing?: "monat" | "bedarf";
  /** Gebuchtes Paket im laufenden Monat. */
  selection: Selection;
  /** Änderungswunsch für den Folgemonat und ab wann er gilt. */
  nextSelection: Selection | null;
  nextFrom: string | null;
  /** Kündigung des Kunden eingegangen am (JJJJ-MM-TT). */
  cancelRequestedOn: string | null;
  /** Produzierte Videos je Vertragsperiode, Schlüssel ist der Periodenbeginn ("2026-11-30"). Ältere Einträge heißen "2026-11". */
  produced: Record<string, Produced>;
  /** Nur für dich, der Kunde sieht sie nie. */
  notes: string;
  createdAt: string;

  // Einstellungen je Kunde (Admin)
  /** Integrierte Einreichung nutzen. Aus: der Kunde arbeitet wie bisher per Mail oder Chat. */
  submission: boolean;
  /** Wie viele Videos gleichzeitig offen sein dürfen (Warteschlange plus In Bearbeitung). */
  queueLimit: number;
  allowExpress: boolean;
  /** Welche Bereiche der Kunde im Portal sieht. */
  tiles: { overview: boolean; board: boolean; documents: boolean; config: boolean };
  /** E-Mail an den Kunden, wenn ein Video fertig ist (Admin-Schalter). */
  emailOnDone: boolean;
  /** Änderungswünsche gelten automatisch, sonst erst nach deiner Freigabe. */
  autoApplyChanges: boolean;
  /** Dokumente von Hand freigeben (true) oder sperren (false), überschreibt die Automatik. */
  docsGrant: Record<string, boolean>;
  // Vom Kunden selbst
  /** Benachrichtigungen an diese Adresse. */
  notifyEmail: boolean;
  lastLoginAt: string | null;
  /** Letzter Änderungswunsch für den nächsten Vertragsmonat. */
  changeRequest: ChangeRequest | null;
};

export type ChangeRequest = { selection: Selection; validFrom: string; status: "pending" | "approved" | "rejected"; createdAt: string; decidedAt?: string; note?: string };

export const DEFAULTS = {
  submission: false, queueLimit: 5, allowExpress: false, tiles: { overview: true, board: true, documents: true, config: true },
  emailOnDone: true, autoApplyChanges: true, docsGrant: {} as Record<string, boolean>, notifyEmail: true, lastLoginAt: null as string | null, changeRequest: null as ChangeRequest | null,
};
/** Ältere gespeicherte Kunden bekommen die neuen Felder mit Startwerten. */
const withDefaults = (c: Customer): Customer => ({ ...clone(DEFAULTS), ...c, tiles: { ...DEFAULTS.tiles, ...(c.tiles ?? {}) } });

/** Das darf der Kunde sehen: ohne Hash und ohne interne Notizen. */
export type CustomerView = Omit<Customer, "passwordHash" | "notes">;

const P = "customer:";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export { addMonths, today, periodStart, nextPeriodStart, dayBefore, addDays };

export const earliestCancel = (c: Pick<Customer, "startDate" | "minTermMonths">) => addMonths(c.startDate, c.minTermMonths);
export const canCancel = (c: Pick<Customer, "startDate" | "minTermMonths" | "cancelRequestedOn">, d = today()) => !c.cancelRequestedOn && d >= earliestCancel(c);

/** Für den Admin: alles außer dem Passwort-Hash. */
export const adminView = ({ passwordHash: _h, ...rest }: Customer) => rest;
export const view = ({ passwordHash: _h, notes: _n, ...rest }: Customer): CustomerView => rest;

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const rid = () => crypto.randomBytes(6).toString("hex");

/** Ein Änderungswunsch gilt ab der nächsten Vertragsperiode. Ist dieser Tag erreicht, wird er zum gebuchten Paket. */
function rollover(c: Customer, d = today()): boolean {
  if (c.nextSelection && c.nextFrom && d >= c.nextFrom) {
    c.selection = c.nextSelection;
    c.nextSelection = null;
    c.nextFrom = null;
    if (c.changeRequest && c.changeRequest.status !== "pending") c.changeRequest = null;
    return true;
  }
  return false;
}

async function load(id: string): Promise<Customer | null> {
  if (!/^[a-f0-9]{12}$/.test(id)) return null;
  const raw = await kv().get<Customer>(P + id);
  if (!raw) return null;
  const c = withDefaults(raw);
  if (rollover(c)) await kv().set(P + id, c);
  return c;
}
const save = (c: Customer) => kv().set(P + c.id, c);

export const getCustomer = load;

export async function listCustomers(q = ""): Promise<Customer[]> {
  const all = (await kv().list<Customer>(P)).map((x) => withDefaults(x.value));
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

export type CustomerInput = Partial<Pick<Customer, "name" | "company" | "email" | "phone" | "startDate" | "minTermMonths" | "billing" | "notes" | "selection" | "cancelRequestedOn" | "submission" | "queueLimit" | "allowExpress" | "tiles" | "emailOnDone" | "autoApplyChanges" | "docsGrant">>;

function check(input: CustomerInput): string | null {
  if (input.name !== undefined && !input.name.trim()) return "Bitte einen Namen angeben.";
  if (input.email !== undefined && !EMAIL.test(input.email.trim())) return "Die E-Mail-Adresse ist ungültig.";
  if (input.startDate !== undefined && !DATE.test(input.startDate)) return "Das Startdatum muss JJJJ-MM-TT sein.";
  if (input.minTermMonths !== undefined && !(Number.isInteger(input.minTermMonths) && input.minTermMonths >= 0 && input.minTermMonths <= 36)) return "Die Mindestlaufzeit liegt zwischen 0 und 36 Monaten.";
  if (input.billing !== undefined && input.billing !== "monat" && input.billing !== "bedarf") return "Die Abrechnung ist ungültig.";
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
    minTermMonths: input.minTermMonths ?? 0,
    billing: input.billing ?? "monat",
    selection: input.selection,
    nextSelection: null,
    nextFrom: null,
    cancelRequestedOn: null,
    produced: {},
    notes: (input.notes ?? "").trim(),
    createdAt: new Date().toISOString(),
    ...clone(DEFAULTS),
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
  if (input.billing !== undefined) c.billing = input.billing;
  if (input.notes !== undefined) c.notes = input.notes.trim();
  if (input.selection !== undefined) c.selection = input.selection;
  if (input.cancelRequestedOn !== undefined) c.cancelRequestedOn = input.cancelRequestedOn || null;
  if (typeof input.submission === "boolean") c.submission = input.submission;
  if (typeof input.queueLimit === "number" && Number.isInteger(input.queueLimit) && input.queueLimit >= 1 && input.queueLimit <= 50) c.queueLimit = input.queueLimit;
  if (typeof input.allowExpress === "boolean") c.allowExpress = input.allowExpress;
  if (typeof input.emailOnDone === "boolean") c.emailOnDone = input.emailOnDone;
  if (typeof input.autoApplyChanges === "boolean") c.autoApplyChanges = input.autoApplyChanges;
  if (input.tiles) for (const k of Object.keys(c.tiles) as (keyof Customer["tiles"])[]) if (typeof input.tiles[k] === "boolean") c.tiles[k] = input.tiles[k];
  if (input.docsGrant) c.docsGrant = Object.fromEntries(Object.entries(input.docsGrant).filter(([, v]) => typeof v === "boolean"));
  await save(c);
  return { ok: true, customer: c };
}

/** Löscht den Kunden mit allen Einreichungen und Vorlagen. Das Protokoll bleibt, es enthält keine Inhalte der Einreichungen. */
export async function deleteCustomer(id: string): Promise<boolean> {
  if (!(await load(id))) return false;
  for (const { key, value } of await kv().list<{ customerId: string }>("video:")) if (value.customerId === id) await kv().del(key);
  for (const { key } of await kv().list(`template:${id}:`)) await kv().del(key);
  await kv().del(P + id);
  return true;
}

/** Alle gespeicherten Daten eines Kunden für den Export (Auskunft). Ohne Passwort-Hash. */
export async function exportCustomer(id: string) {
  const c = await load(id);
  if (!c) return null;
  const videos = (await kv().list<{ customerId: string }>("video:")).map((x) => x.value).filter((v) => v.customerId === id);
  const templates = (await kv().list(`template:${id}:`)).map((x) => x.value);
  return { exportedAt: new Date().toISOString(), customer: adminView(c), videos, templates };
}

/** +1 oder -1 für fertig bearbeitete Videos in der laufenden Vertragsperiode (oder der angegebenen). Nie unter 0. */
export async function addProduced(id: string, kind: "short" | "long", delta: 1 | -1, month?: string): Promise<Customer | null> {
  const c = await load(id);
  if (!c) return null;
  month ??= periodStart(c.startDate);
  if (!/^\d{4}-\d{2}(-\d{2})?$/.test(month)) return null;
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
  if (!c || !ok) return null;
  c.lastLoginAt = new Date().toISOString();
  await save(c);
  return c;
}

/** Beginn der Periode nach der nächsten: dorthin rutscht ein Wunsch, der nach dem Stichtag kommt. */
export const periodAfterNext = (start: string) => nextPeriodStart(start, nextPeriodStart(start));

/**
 * Änderungswunsch für den nächsten Vertragsmonat. Bis zum Stichtag (deadlineDays vor dessen Beginn) gilt er ab dem nächsten,
 * danach ab dem übernächsten Vertragsmonat. Bei automatischer Übernahme wird er sofort vorgemerkt, sonst wartet er auf deine Freigabe.
 */
export async function submitChange(id: string, sel: Selection, deadlineDays: number): Promise<{ ok: true; customer: Customer; late: boolean } | { ok: false; error: string }> {
  const c = await load(id);
  if (!c) return { ok: false, error: "Kunde unbekannt." };
  if (!c.tiles.config) return { ok: false, error: "Die Anpassung ist für dich nicht freigeschaltet." };
  const next = nextPeriodStart(c.startDate);
  const late = today() > addDays(next, -deadlineDays);
  const validFrom = late ? periodAfterNext(c.startDate) : next;
  c.changeRequest = { selection: clone(sel), validFrom, status: c.autoApplyChanges ? "approved" : "pending", createdAt: new Date().toISOString(), ...(c.autoApplyChanges ? { decidedAt: new Date().toISOString() } : {}) };
  if (c.autoApplyChanges) { c.nextSelection = clone(sel); c.nextFrom = validFrom; }
  await save(c);
  return { ok: true, customer: c, late };
}

/** Admin: Wunsch annehmen (optional mit angepasstem Paket) oder ablehnen. */
export async function decideChange(id: string, decision: "approve" | "reject", opts: { selection?: Selection; note?: string } = {}): Promise<Customer | null> {
  const c = await load(id);
  if (!c?.changeRequest) return null;
  const cr = c.changeRequest;
  cr.status = decision === "approve" ? "approved" : "rejected";
  cr.decidedAt = new Date().toISOString();
  if (opts.note !== undefined) cr.note = opts.note.slice(0, 300);
  if (decision === "approve") {
    if (opts.selection) cr.selection = clone(opts.selection);
    c.nextSelection = clone(cr.selection);
    c.nextFrom = cr.validFrom;
  }
  await save(c);
  return load(id);
}

/** Kunde nimmt seinen Wunsch zurück. Ein schon bestätigter Wunsch wird ebenfalls verworfen, solange er noch nicht gilt. */
export async function withdrawChange(id: string): Promise<Customer | null> {
  const c = await load(id);
  if (!c) return null;
  c.changeRequest = null;
  c.nextSelection = null;
  c.nextFrom = null;
  await save(c);
  return c;
}

/** Kunde ändert seine eigenen Kontoangaben: Firmenname und Benachrichtigungen. */
export async function updateAccount(id: string, p: { company?: string; notifyEmail?: boolean }): Promise<Customer | null> {
  const c = await load(id);
  if (!c) return null;
  if (typeof p.company === "string") c.company = p.company.trim().slice(0, 120);
  if (typeof p.notifyEmail === "boolean") c.notifyEmail = p.notifyEmail;
  await save(c);
  return c;
}

/** Setzt das Passwort über den Einmal-Link (Einladung oder Zurücksetzen durch den Admin). */
export async function customerSetPasswordByLink(id: string, password: string): Promise<{ ok: boolean; error?: string }> {
  if (password.length < 10) return { ok: false, error: "Bitte mindestens 10 Zeichen wählen." };
  const c = await load(id);
  if (!c) return { ok: false, error: "Zugang unbekannt." };
  c.passwordHash = hashPassword(password);
  c.mustChange = false;
  await save(c);
  return { ok: true };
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
