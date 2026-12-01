import { kv } from "./store";
import { seedConfig } from "./seed";
import type { Config } from "./types";
import { completeFaq, completeSections } from "./site";

/**
 * Konfiguration laden und speichern.
 * Entwurf (draft) wird im Admin bearbeitet und über die Vorschau getestet.
 * Veröffentlicht (published) sehen die Besucher.
 * Ohne gespeicherte Konfiguration gilt die Seed-Datei, auch wenn das Admin-Panel abgeschaltet ist.
 */

export type Version = { version: number; savedAt: string; config: Config };

const K_DRAFT = "config:draft";
const K_PUBLISHED = "config:published";
const K_HISTORY = "config:history";
const MAX_HISTORY = 25;

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/** Ergänzt fehlende Felder aus dem Seed, falls eine ältere Konfiguration gespeichert ist. */
function withDefaults(stored: Partial<Config> | null): Config {
  if (!stored) return clone(seedConfig);
  const merge = (base: any, over: any): any => {
    if (Array.isArray(base) || typeof base !== "object" || base === null) return over === undefined ? base : over;
    const out: any = { ...base };
    for (const k of Object.keys(over ?? {})) out[k] = k in base ? merge(base[k], over[k]) : over[k];
    return out;
  };
  const c = merge(seedConfig, stored) as Config;
  c.site.sections = completeSections(c.site.sections);
  c.site.faq.items = completeFaq(c.site.faq.items);
  return c;
}

export async function getPublished(): Promise<Config> {
  return withDefaults(await kv().get<Config>(K_PUBLISHED));
}

export async function getDraft(): Promise<Config> {
  const d = await kv().get<Config>(K_DRAFT);
  return d ? withDefaults(d) : getPublished();
}

export async function saveDraft(cfg: Config): Promise<void> {
  await kv().set(K_DRAFT, cfg);
}

export async function getHistory(): Promise<Version[]> {
  return (await kv().get<Version[]>(K_HISTORY)) ?? [];
}

/** Veröffentlicht den Entwurf und merkt sich die Version. */
export async function publish(cfg: Config): Promise<Version> {
  const history = await getHistory();
  const next: Version = { version: (history[0]?.version ?? 0) + 1, savedAt: new Date().toISOString(), config: clone(cfg) };
  await kv().set(K_HISTORY, [next, ...history].slice(0, MAX_HISTORY));
  await kv().set(K_PUBLISHED, cfg);
  await kv().set(K_DRAFT, cfg);
  return next;
}

export async function restore(version: number): Promise<Version | null> {
  const history = await getHistory();
  const v = history.find((x) => x.version === version);
  if (!v) return null;
  return publish(v.config);
}

/** Grobe Prüfung, damit ein kaputtes JSON im Editor nicht den Konfigurator lahmlegt. */
export function validateConfig(input: unknown): { ok: true; config: Config } | { ok: false; error: string } {
  if (!input || typeof input !== "object") return { ok: false, error: "Die Konfiguration ist kein Objekt." };
  const c = withDefaults(input as Partial<Config>);
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;
  if (!Array.isArray(c.steps) || c.steps.length === 0) return { ok: false, error: "Es fehlen die Schritte." };
  if (!c.steps.some((s) => s.id === "summary" && s.enabled)) return { ok: false, error: "Der Schritt Zusammenfassung muss aktiv bleiben." };
  if (!Array.isArray(c.marginTable) || c.marginTable.length === 0) return { ok: false, error: "Die Margentabelle darf nicht leer sein." };
  for (const r of c.marginTable) if (!num(r.from) || !(r.to === null || num(r.to)) || !num(r.marginPct) || r.marginPct >= 100) return { ok: false, error: "Margentabelle: Werte müssen Zahlen sein, Marge unter 100 Prozent." };
  for (const [name, levels] of [["Kurzvideo Aufwand", c.shortEffort], ["Langvideo Aufwand", c.longEffort], ["Untertitel", c.addons.subtitles.levels], ["Animation", c.addons.animation.levels]] as const) {
    if (!Array.isArray(levels) || levels.length === 0) return { ok: false, error: `${name}: mindestens eine Stufe nötig.` };
    if (!levels.some((l) => l.enabled)) return { ok: false, error: `${name}: mindestens eine Stufe muss aktiv sein.` };
    if (new Set(levels.map((l) => l.id)).size !== levels.length) return { ok: false, error: `${name}: Stufen brauchen eindeutige IDs.` };
    for (const l of levels) if (!num(l.cost)) return { ok: false, error: `${name}: Einkauf muss eine Zahl ab 0 sein.` };
  }
  if (!num(c.onboarding.setupFee)) return { ok: false, error: "Einrichtungspauschale muss eine Zahl ab 0 sein." };
  if (!num(c.onboarding.extendedFee)) return { ok: false, error: "Preis des erweiterten Onboardings muss eine Zahl ab 0 sein." };
  if (c.settings.startDiscount.minMarginPct >= 100) return { ok: false, error: "Mindestmarge muss unter 100 Prozent liegen." };
  return { ok: true, config: c };
}
