import fs from "node:fs";
import path from "node:path";

/**
 * Speicher: ein einfacher Schlüssel Wert Speicher.
 *
 * Warum so einfach? Konfiguration (ein Dokument, wenige Versionen) und Anfragen (wenige pro Tag)
 * brauchen keine eigenen Tabellen. Eine Tabelle "kv" in Neon Postgres reicht und ist in Minuten
 * über den Vercel Marketplace eingerichtet.
 *
 * Reihenfolge:
 *  1. DATABASE_URL gesetzt: Neon Postgres (Produktion)
 *  2. lokal ohne DATABASE_URL: Datei in .data/kv.json (nur Entwicklung)
 *  3. auf Vercel ohne DATABASE_URL: Arbeitsspeicher (geht beim nächsten Start verloren, nur zum Ausprobieren)
 */

export interface KV {
  get<T = unknown>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  list<T = unknown>(prefix: string): Promise<{ key: string; value: T }[]>;
}

class MemoryKV implements KV {
  protected data = new Map<string, unknown>();
  async get<T>(key: string) {
    const v = this.data.get(key);
    return v === undefined ? null : (JSON.parse(JSON.stringify(v)) as T);
  }
  async set(key: string, value: unknown) {
    this.data.set(key, JSON.parse(JSON.stringify(value)));
  }
  async del(key: string) {
    this.data.delete(key);
  }
  async list<T>(prefix: string) {
    return [...this.data.entries()].filter(([k]) => k.startsWith(prefix)).map(([key, value]) => ({ key, value: JSON.parse(JSON.stringify(value)) as T }));
  }
}

class FileKV extends MemoryKV {
  private file = path.join(process.cwd(), ".data", "kv.json");
  private loaded = false;
  private load() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, "utf8")) as Record<string, unknown>;
      this.data = new Map(Object.entries(raw));
    } catch {
      /* Datei fehlt noch, ist okay */
    }
  }
  private save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(Object.fromEntries(this.data), null, 2));
  }
  async get<T>(key: string) {
    this.load();
    return super.get<T>(key);
  }
  async set(key: string, value: unknown) {
    this.load();
    await super.set(key, value);
    this.save();
  }
  async del(key: string) {
    this.load();
    await super.del(key);
    this.save();
  }
  async list<T>(prefix: string) {
    this.load();
    return super.list<T>(prefix);
  }
}

class NeonKV implements KV {
  private sql: any;
  private ready: Promise<void> | null = null;
  constructor(private url: string) {}
  private async db() {
    if (!this.sql) {
      const { neon } = await import("@neondatabase/serverless");
      this.sql = neon(this.url);
    }
    if (!this.ready) {
      this.ready = this.sql`create table if not exists kv (key text primary key, value jsonb not null, updated_at timestamptz not null default now())`.then(() => undefined);
    }
    await this.ready;
    return this.sql;
  }
  async get<T>(key: string) {
    const sql = await this.db();
    const rows = await sql`select value from kv where key = ${key}`;
    return rows.length ? (rows[0].value as T) : null;
  }
  async set(key: string, value: unknown) {
    const sql = await this.db();
    await sql`insert into kv (key, value, updated_at) values (${key}, ${JSON.stringify(value)}::jsonb, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
  }
  async del(key: string) {
    const sql = await this.db();
    await sql`delete from kv where key = ${key}`;
  }
  async list<T>(prefix: string) {
    const sql = await this.db();
    const like = prefix.replace(/[\\%_]/g, (c) => "\\" + c) + "%";
    const rows = await sql`select key, value from kv where key like ${like} order by key`;
    return rows.map((r: any) => ({ key: r.key as string, value: r.value as T }));
  }
}

const g = globalThis as unknown as { __kv?: KV };

export function kv(): KV {
  if (!g.__kv) {
    const url = process.env.DATABASE_URL;
    if (url) g.__kv = new NeonKV(url);
    else if (process.env.VERCEL) g.__kv = new MemoryKV();
    else g.__kv = new FileKV();
  }
  return g.__kv;
}
