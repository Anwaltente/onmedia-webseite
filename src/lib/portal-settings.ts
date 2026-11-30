import { kv } from "./store";

/** Einstellungen des Kundenportals: erlaubte Link-Anbieter, Pflichtfelder, Fristen. Im Admin pflegbar. */

export type Provider = { name: string; hosts: string[] };
export type OptionalField = "wishDate" | "refs" | "format" | "platform" | "targetMinutes" | "assets";

export type PortalSettings = {
  providers: Provider[];
  /** Titel, Link zum Rohmaterial und Briefing sind immer Pflicht. Hier die übrigen Felder. */
  required: Record<OptionalField, boolean>;
  /** Änderungswünsche für den nächsten Vertragsmonat sind bis so viele Tage vor dessen Beginn möglich. */
  changeDeadlineDays: number;
  defaultQueueLimit: number;
  /** Aufbewahrung fertiger Einreichungen in Monaten (für die Bereinigung im Admin). */
  retentionMonths: number;
};

export const DEFAULT_SETTINGS: PortalSettings = {
  providers: [
    { name: "Dropbox", hosts: ["dropbox.com", "dropboxusercontent.com", "db.tt"] },
    { name: "Google Drive", hosts: ["drive.google.com", "docs.google.com"] },
    { name: "WeTransfer", hosts: ["wetransfer.com", "we.tl"] },
    { name: "OneDrive", hosts: ["onedrive.live.com", "1drv.ms", "sharepoint.com"] },
    { name: "iCloud", hosts: ["icloud.com"] },
    { name: "pCloud", hosts: ["pcloud.com", "pcloud.link"] },
    { name: "MEGA", hosts: ["mega.nz"] },
    { name: "SwissTransfer", hosts: ["swisstransfer.com"] },
  ],
  required: { wishDate: false, refs: false, format: false, platform: false, targetMinutes: false, assets: false },
  changeDeadlineDays: 5,
  defaultQueueLimit: 5,
  retentionMonths: 24,
};

const KEY = "portal:settings";
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export async function getSettings(): Promise<PortalSettings> {
  const s = await kv().get<Partial<PortalSettings>>(KEY);
  const d = clone(DEFAULT_SETTINGS);
  return s ? { ...d, ...s, required: { ...d.required, ...(s.required ?? {}) }, providers: Array.isArray(s.providers) ? s.providers : d.providers } : d;
}

const int = (v: unknown, min: number, max: number, fb: number) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : fb);

/** Prüft und speichert Einstellungen aus dem Admin. Unbrauchbare Werte fallen auf den Stand davor zurück. */
export async function saveSettings(input: unknown): Promise<PortalSettings> {
  const cur = await getSettings();
  const r = (input && typeof input === "object" ? input : {}) as Record<string, any>;
  const providers: Provider[] = Array.isArray(r.providers)
    ? r.providers
        .map((p: any) => ({ name: String(p?.name ?? "").trim().slice(0, 40), hosts: (Array.isArray(p?.hosts) ? p.hosts : []).map((h: unknown) => String(h).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")).filter((h: string) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(h)) }))
        .filter((p: Provider) => p.name && p.hosts.length)
    : cur.providers;
  const required = { ...cur.required };
  for (const k of Object.keys(required) as OptionalField[]) if (typeof r.required?.[k] === "boolean") required[k] = r.required[k];
  const next: PortalSettings = {
    providers,
    required,
    changeDeadlineDays: int(r.changeDeadlineDays, 0, 28, cur.changeDeadlineDays),
    defaultQueueLimit: int(r.defaultQueueLimit, 1, 50, cur.defaultQueueLimit),
    retentionMonths: int(r.retentionMonths, 1, 120, cur.retentionMonths),
  };
  await kv().set(KEY, next);
  return next;
}

/** Link zum Rohmaterial: nur https, nur Anbieter aus der Liste. Gibt den erkannten Anbieter zurück. */
export function checkLink(raw: string, providers: Provider[]): { ok: true; url: string; provider: string } | { ok: false; error: string } {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return { ok: false, error: "Das ist kein gültiger Link." }; }
  if (u.protocol !== "https:") return { ok: false, error: "Bitte einen Link mit https verwenden." };
  if (u.username || u.password) return { ok: false, error: "Der Link darf keine Zugangsdaten enthalten. Nutze das Passwortfeld." };
  const host = u.hostname.toLowerCase();
  const hit = providers.find((p) => p.hosts.some((h) => host === h || host.endsWith(`.${h}`)));
  if (!hit) return { ok: false, error: `Dieser Anbieter ist nicht freigegeben. Erlaubt: ${providers.map((p) => p.name).join(", ")}.` };
  return { ok: true, url: u.toString(), provider: hit.name };
}

/** Beliebiger https Link (Referenzen, Download des fertigen Videos). Keine Skriptlinks. */
export function checkHttps(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" || u.username || u.password) return { ok: false, error: "Bitte einen https Link verwenden." };
    return { ok: true, url: u.toString() };
  } catch { return { ok: false, error: "Das ist kein gültiger Link." }; }
}
