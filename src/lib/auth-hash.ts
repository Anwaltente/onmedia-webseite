import crypto from "node:crypto";

/** Hash Format: scrypt$salt$hash (Hex). Getrennt von auth.ts, damit das Skript ohne Next.js läuft. */
export function hashPassword(password: string, salt = crypto.randomBytes(16).toString("hex")): string {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}
