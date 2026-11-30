import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { kv } from "./store";
export { hashPassword } from "./auth-hash";

/**
 * Admin Login.
 * - Passwort steht nie im Code, nur als Hash (scrypt) oder in einer Umgebungsvariable.
 * - Sitzungen liegen serverseitig im Speicher, im Cookie steht nur ein zufälliges Token.
 * - Rate Limit gegen Rätselraten: fünf Fehlversuche pro 15 Minuten und IP.
 */

const COOKIE = "om_admin";
const SESSION_HOURS = 8;
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;

export const adminEnabled = () => process.env.ADMIN_ENABLED !== "false";

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export function passwordConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD_HASH || process.env.ADMIN_PASSWORD);
}

export function checkPassword(input: string): boolean {
  const stored = process.env.ADMIN_PASSWORD_HASH;
  if (stored) {
    const [scheme, salt, hash] = stored.split("$");
    if (scheme !== "scrypt" || !salt || !hash) return false;
    const a = Buffer.from(hash, "hex");
    const b = crypto.scryptSync(input, salt, a.length);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const plain = process.env.ADMIN_PASSWORD;
  if (!plain) return false;
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(plain).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unbekannt").trim();
}

type Attempts = { count: number; first: number };

/** Gibt true zurück, wenn die IP gerade gesperrt ist. */
export async function isLockedOut(ip: string): Promise<boolean> {
  const a = await kv().get<Attempts>(`rl:login:${sha(ip)}`);
  return Boolean(a && Date.now() - a.first < WINDOW_MS && a.count >= MAX_FAILS);
}

export async function registerFail(ip: string): Promise<void> {
  const key = `rl:login:${sha(ip)}`;
  const a = await kv().get<Attempts>(key);
  const fresh = !a || Date.now() - a.first >= WINDOW_MS;
  await kv().set(key, fresh ? { count: 1, first: Date.now() } : { count: a!.count + 1, first: a!.first });
}

export async function clearFails(ip: string): Promise<void> {
  await kv().del(`rl:login:${sha(ip)}`);
}

export async function createSession(): Promise<void> {
  const token = crypto.randomBytes(32).toString("hex");
  const expires = Date.now() + SESSION_HOURS * 3600 * 1000;
  await kv().set(`session:${sha(token)}`, { expires });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await kv().del(`session:${sha(token)}`);
  jar.delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  if (!adminEnabled()) return false;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return false;
  const s = await kv().get<{ expires: number }>(`session:${sha(token)}`);
  if (!s) return false;
  if (s.expires < Date.now()) {
    await kv().del(`session:${sha(token)}`);
    return false;
  }
  return true;
}

/**
 * Für Admin API Routen. Prüft Sitzung und bei schreibenden Anfragen, dass sie von der eigenen Seite kommen.
 * Gibt null zurück, wenn alles passt, sonst eine fertige Fehlerantwort.
 */
export async function guardAdmin(req: Request): Promise<Response | null> {
  if (!adminEnabled()) return new Response("Nicht gefunden", { status: 404 });
  if (!(await isAdmin())) return Response.json({ error: "Bitte melde dich an." }, { status: 401 });
  if (req.method !== "GET") {
    const origin = req.headers.get("origin");
    const host = req.headers.get("host");
    if (origin && host && new URL(origin).host !== host) return Response.json({ error: "Anfrage abgelehnt." }, { status: 403 });
  }
  return null;
}

/** Einfaches Limit für öffentliche Formulare: max pro Stunde und IP. */
export async function publicRateLimit(scope: string, ip: string, max = 8): Promise<boolean> {
  const key = `rl:${scope}:${sha(ip)}`;
  const a = await kv().get<Attempts>(key);
  const now = Date.now();
  if (!a || now - a.first > 3600_000) {
    await kv().set(key, { count: 1, first: now });
    return true;
  }
  if (a.count >= max) return false;
  await kv().set(key, { count: a.count + 1, first: a.first });
  return true;
}
