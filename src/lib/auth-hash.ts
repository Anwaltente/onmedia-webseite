import crypto from "node:crypto";

/** Hash Format: scrypt$salt$hash (Hex). Getrennt von auth.ts, damit das Skript ohne Next.js läuft. */
export function hashPassword(password: string, salt = crypto.randomBytes(16).toString("hex")): string {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

/** Prüft ein Passwort gegen einen Hash im Format scrypt$salt$hash. */
export function verifyPassword(input: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = crypto.scryptSync(input, salt, a.length);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
