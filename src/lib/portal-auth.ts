import crypto from "node:crypto";
import { cookies } from "next/headers";
import { kv } from "./store";
import { clientIp } from "./auth";
import { getCustomer, type Customer } from "./customers";
import { getCutter, type Cutter } from "./cutters";

/**
 * Anmeldung für Kunden und Cutter. Wie beim Admin: im Cookie steht nur ein zufälliges Token,
 * die Sitzung liegt serverseitig. Fünf Fehlversuche pro 15 Minuten und IP, dann Sperre.
 * Kunden und Cutter haben getrennte Cookies und Sitzungen, ein Kundenzugang öffnet nie den Cutter Bereich.
 */

export type Role = "customer" | "cutter";
const CFG: Record<Role, { cookie: string; prefix: string }> = {
  customer: { cookie: "om_kunde", prefix: "psession" },
  cutter: { cookie: "om_cutter", prefix: "csession" },
};
const HOURS = 24;
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

type Attempts = { count: number; first: number };
const rlKey = async (role: Role) => `rl:${role === "customer" ? "portal" : "cutter"}:${sha(await clientIp())}`;

export async function lockedOut(role: Role): Promise<boolean> {
  const a = await kv().get<Attempts>(await rlKey(role));
  return Boolean(a && Date.now() - a.first < WINDOW_MS && a.count >= MAX_FAILS);
}
export async function loginFail(role: Role): Promise<void> {
  const key = await rlKey(role);
  const a = await kv().get<Attempts>(key);
  const fresh = !a || Date.now() - a.first >= WINDOW_MS;
  await kv().set(key, fresh ? { count: 1, first: Date.now() } : { count: a!.count + 1, first: a!.first });
}
export async function loginClear(role: Role): Promise<void> {
  await kv().del(await rlKey(role));
}

export async function createSession(role: Role, id: string): Promise<void> {
  const token = crypto.randomBytes(32).toString("hex");
  await kv().set(`${CFG[role].prefix}:${sha(token)}`, { id, expires: Date.now() + HOURS * 3600 * 1000 });
  (await cookies()).set(CFG[role].cookie, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: HOURS * 3600 });
}

export async function destroySession(role: Role): Promise<void> {
  const jar = await cookies();
  const token = jar.get(CFG[role].cookie)?.value;
  if (token) await kv().del(`${CFG[role].prefix}:${sha(token)}`);
  jar.delete(CFG[role].cookie);
}

async function sessionId(role: Role): Promise<string | null> {
  const token = (await cookies()).get(CFG[role].cookie)?.value;
  if (!token) return null;
  const key = `${CFG[role].prefix}:${sha(token)}`;
  // Ältere Kundensitzungen haben "customerId" statt "id".
  const s = await kv().get<{ id?: string; customerId?: string; expires: number }>(key);
  if (!s) return null;
  if (s.expires < Date.now()) { await kv().del(key); return null; }
  return s.id ?? s.customerId ?? null;
}

/** Der angemeldete Kunde oder null. */
export async function currentCustomer(): Promise<Customer | null> {
  const id = await sessionId("customer");
  return id ? getCustomer(id) : null;
}
/** Der angemeldete Cutter oder null. Gesperrte Cutter sind sofort draußen. */
export async function currentCutter(): Promise<Cutter | null> {
  const id = await sessionId("cutter");
  const c = id ? await getCutter(id) : null;
  return c && !c.blocked ? c : null;
}

export const createPortalSession = (customerId: string) => createSession("customer", customerId);
export const destroyPortalSession = () => destroySession("customer");
export const portalLockedOut = () => lockedOut("customer");
export const portalFail = () => loginFail("customer");
export const portalClearFails = () => loginClear("customer");

/** Schreibende Anfragen müssen von der eigenen Seite kommen. Gibt null zurück, wenn alles passt. */
export function sameOrigin(req: Request): Response | null {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return Response.json({ error: "Anfrage abgelehnt." }, { status: 403 });
  return null;
}

/** Für Kunden API Routen: Kunde laden oder fertige Fehlerantwort. */
export async function guardCustomer(req: Request): Promise<{ customer: Customer } | { denied: Response }> {
  const bad = req.method === "GET" ? null : sameOrigin(req);
  if (bad) return { denied: bad };
  const customer = await currentCustomer();
  if (!customer) return { denied: Response.json({ error: "Bitte melde dich an." }, { status: 401 }) };
  return { customer };
}

/** Für Cutter API Routen. */
export async function guardCutter(req: Request): Promise<{ cutter: Cutter } | { denied: Response }> {
  const bad = req.method === "GET" ? null : sameOrigin(req);
  if (bad) return { denied: bad };
  const cutter = await currentCutter();
  if (!cutter) return { denied: Response.json({ error: "Bitte melde dich an." }, { status: 401 }) };
  return { cutter };
}
