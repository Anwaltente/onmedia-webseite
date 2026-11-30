import crypto from "node:crypto";
import { kv } from "./store";

/** Einmal-Links zum Passwort setzen (Einladung und Zurücksetzen). Im Speicher liegt nur der Hash des Tokens. */

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export type TokenRole = "customer" | "cutter";
type Rec = { role: TokenRole; id: string; expires: number };

export async function createResetToken(role: TokenRole, id: string, hours = 72): Promise<string> {
  const token = crypto.randomBytes(24).toString("base64url");
  await kv().set(`reset:${sha(token)}`, { role, id, expires: Date.now() + hours * 3600_000 } satisfies Rec);
  return token;
}

/** Liest den Token, ohne ihn zu verbrauchen (für die Anzeige der Seite). */
export async function peekResetToken(token: string): Promise<Rec | null> {
  const r = await kv().get<Rec>(`reset:${sha(token)}`);
  if (!r) return null;
  if (r.expires < Date.now()) { await kv().del(`reset:${sha(token)}`); return null; }
  return r;
}

export async function consumeResetToken(token: string): Promise<Rec | null> {
  const r = await peekResetToken(token);
  if (r) await kv().del(`reset:${sha(token)}`);
  return r;
}
