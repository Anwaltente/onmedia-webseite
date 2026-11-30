import crypto from "node:crypto";
import { kv } from "./store";

/**
 * Änderungsprotokoll: wer hat wann was gemacht. Jede administrative Aktion landet hier.
 * shortcut: Auflistung lädt alle Einträge und sortiert im Speicher. Gut für einige tausend Einträge, danach Tabelle mit Index.
 */

export type Who = { role: "admin" | "cutter" | "customer" | "system"; label: string };
export type AuditEntry = { at: string; role: Who["role"]; actor: string; action: string; target?: string; detail?: string };

export async function audit(who: Who, action: string, target?: string, detail?: string): Promise<void> {
  const at = new Date().toISOString();
  const e: AuditEntry = { at, role: who.role, actor: who.label, action, ...(target ? { target } : {}), ...(detail ? { detail: detail.slice(0, 500) } : {}) };
  await kv().set(`audit:${at}-${crypto.randomBytes(3).toString("hex")}`, e);
}

export async function listAudit(limit = 300): Promise<AuditEntry[]> {
  const all = (await kv().list<AuditEntry>("audit:")).map((x) => x.value);
  return all.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

/** Entfernt Protokolleinträge, die älter sind als die angegebenen Monate. */
export async function purgeAudit(months: number): Promise<number> {
  const limit = new Date();
  limit.setUTCMonth(limit.getUTCMonth() - months);
  const cut = limit.toISOString();
  let n = 0;
  for (const { key, value } of await kv().list<AuditEntry>("audit:")) if (value.at < cut) { await kv().del(key); n++; }
  return n;
}
