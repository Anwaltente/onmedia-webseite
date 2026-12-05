import { KONFIGURATOR, type Group, type KCfg, type OptionDef } from "./konfigurator.config";
import { kv } from "./store";

/** Im Admin änderbare Teile des Konfigurators V2. Alles andere kommt aus konfigurator.config.ts. Gespeichert unter "konfigurator:v2". */
export type KOverride = {
  options?: OptionDef[];
  groups?: { id: Group; label: string }[];
  minMonthly?: number;
  setupFee?: number;
  onboardingExtendedFee?: number;
  levelThresholds?: { simpleMax: number; mediumMax: number };
};
const KEY = "konfigurator:v2";

export const loadOverride = async (): Promise<KOverride> => (await kv().get<KOverride>(KEY)) ?? {};
export const saveOverride = (o: KOverride) => kv().set(KEY, o);

export function applyOverride(o: KOverride): KCfg {
  return { ...KONFIGURATOR, ...(o.options ? { options: o.options } : {}), ...(o.groups ? { groups: o.groups } : {}),
    minMonthly: o.minMonthly ?? KONFIGURATOR.minMonthly, setupFee: o.setupFee ?? KONFIGURATOR.setupFee,
    onboardingExtendedFee: o.onboardingExtendedFee ?? KONFIGURATOR.onboardingExtendedFee, levelThresholds: o.levelThresholds ?? KONFIGURATOR.levelThresholds };
}
/** Die gültige Konfiguration (Standard plus Änderungen aus dem Admin). Nur auf dem Server. */
export const loadCfg = async (): Promise<KCfg> => applyOverride(await loadOverride().catch(() => ({})));

const num = (v: unknown, min: number, max: number): number | undefined => {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : NaN;
};
const slug = /^[a-z][a-z0-9_]{1,29}$/;

/** Prüft Eingaben aus dem Admin. Gibt die bereinigte Änderung oder eine Fehlermeldung zurück. */
export function cleanOverride(input: any): KOverride | string {
  const out: KOverride = {};
  const groups = Array.isArray(input?.groups) ? input.groups : KONFIGURATOR.groups;
  const gids = new Set<string>();
  out.groups = [];
  for (const g of groups) {
    const label = String(g?.label ?? "").trim().slice(0, 60);
    if (!KONFIGURATOR.groups.some((d) => d.id === g?.id) || !label) return "Kategorie ungültig.";
    gids.add(g.id); out.groups.push({ id: g.id, label });
  }
  if (!Array.isArray(input?.options) || input.options.length > 80) return "Optionen ungültig.";
  const seen = new Set<string>();
  out.options = [];
  for (const o of input.options) {
    const id = String(o?.id ?? "");
    const label = String(o?.label ?? "").trim().slice(0, 80);
    if (!slug.test(id)) return `Kennung "${id}" ungültig (Kleinbuchstaben, Ziffern, Unterstrich, 2 bis 30 Zeichen).`;
    if (seen.has(id)) return `Kennung "${id}" gibt es doppelt.`;
    seen.add(id);
    if (!label) return "Jede Option braucht einen Namen.";
    if (!gids.has(o.group)) return `Option "${label}": Kategorie ungültig.`;
    const minutes = num(o.minutes ?? 0, 0, 240), cost = num(o.cost, 0, 10000), marginPct = num(o.marginPct, 0, 95), fixed = num(o.fixed, 0, 10000), longCount = num(o.longCount, 1, 5);
    for (const v of [minutes, cost, marginPct, fixed, longCount]) if (Number.isNaN(v)) return `Option "${label}": Zahl ungültig.`;
    const service = o.service === "consulting" || o.service === "onboarding" ? o.service : undefined;
    if (service !== "onboarding" && cost === undefined && fixed === undefined) return `Option "${label}": bitte einen Preis angeben (fest oder Einkauf).`;
    const exclusive = o.exclusive ? String(o.exclusive).slice(0, 30) : undefined;
    out.options.push({
      id, group: o.group, label, info: String(o.info ?? "").trim().slice(0, 200), minutes: minutes ?? 0, perVideo: o.perVideo !== false && !service,
      ...(cost !== undefined ? { cost } : {}), ...(marginPct !== undefined ? { marginPct } : {}), ...(fixed !== undefined ? { fixed } : {}),
      ...(longCount !== undefined ? { longCount } : {}), ...(exclusive ? { exclusive } : {}), ...(service ? { service } : {}),
      ...(o.legacy === true ? { legacy: true } : {}), ...(o.enabled === false ? { enabled: false } : {}),
    });
  }
  for (const k of ["minMonthly", "setupFee", "onboardingExtendedFee"] as const) {
    const v = num(input?.[k], 0, 100000);
    if (Number.isNaN(v)) return `${k} ungültig.`;
    if (v !== undefined) out[k] = v;
  }
  const t = input?.levelThresholds;
  if (t) {
    const a = num(t.simpleMax, 1, 500), b = num(t.mediumMax, 1, 500);
    if (a === undefined || b === undefined || Number.isNaN(a) || Number.isNaN(b) || a >= b) return "Stufengrenzen ungültig (erste kleiner als zweite).";
    out.levelThresholds = { simpleMax: a, mediumMax: b };
  }
  return out;
}
