import crypto from "node:crypto";
import { cookies } from "next/headers";
import { kv } from "./store";
import { clientIp } from "./auth";
import { getCustomer, type Customer } from "./customers";

/**
 * Anmeldung im Kundenbereich. Wie beim Admin: im Cookie steht nur ein zufälliges Token,
 * die Sitzung liegt serverseitig. Fünf Fehlversuche pro 15 Minuten und IP, dann Sperre.
 */

const COOKIE = "om_kunde";
const HOURS = 24;
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

type Attempts = { count: number; first: number };

export async function portalLockedOut(): Promise<boolean> {
  const a = await kv().get<Attempts>(`rl:portal:${sha(await clientIp())}`);
  return Boolean(a && Date.now() - a.first < WINDOW_MS && a.count >= MAX_FAILS);
}
export async function portalFail(): Promise<void> {
  const key = `rl:portal:${sha(await clientIp())}`;
  const a = await kv().get<Attempts>(key);
  const fresh = !a || Date.now() - a.first >= WINDOW_MS;
  await kv().set(key, fresh ? { count: 1, first: Date.now() } : { count: a!.count + 1, first: a!.first });
}
export async function portalClearFails(): Promise<void> {
  await kv().del(`rl:portal:${sha(await clientIp())}`);
}

export async function createPortalSession(customerId: string): Promise<void> {
  const token = crypto.randomBytes(32).toString("hex");
  await kv().set(`psession:${sha(token)}`, { customerId, expires: Date.now() + HOURS * 3600 * 1000 });
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: HOURS * 3600 });
}

export async function destroyPortalSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await kv().del(`psession:${sha(token)}`);
  jar.delete(COOKIE);
}

/** Der angemeldete Kunde oder null. */
export async function currentCustomer(): Promise<Customer | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await kv().get<{ customerId: string; expires: number }>(`psession:${sha(token)}`);
  if (!s) return null;
  if (s.expires < Date.now()) {
    await kv().del(`psession:${sha(token)}`);
    return null;
  }
  return getCustomer(s.customerId);
}

/** Schreibende Anfragen müssen von der eigenen Seite kommen. Gibt null zurück, wenn alles passt. */
export function sameOrigin(req: Request): Response | null {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return Response.json({ error: "Anfrage abgelehnt." }, { status: 403 });
  return null;
}

/** Für Kunden-API-Routen: Kunde laden oder fertige Fehlerantwort. */
export async function guardCustomer(req: Request): Promise<{ customer: Customer } | { denied: Response }> {
  const bad = sameOrigin(req);
  if (bad) return { denied: bad };
  const customer = await currentCustomer();
  if (!customer) return { denied: Response.json({ error: "Bitte melde dich an." }, { status: 401 }) };
  return { customer };
}
