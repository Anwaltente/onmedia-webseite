import { DEFAULT_PRICES, KONFIGURATOR, PRICE_LABELS, type KCfg, type PriceKey, type Prices } from "./konfigurator.config";
import { kv } from "./store";

/** Im Admin änderbar: alle Preise (feste Verkaufspreise). Gespeichert unter "konfigurator:v3". */
export type KOverride = { prices?: Partial<Prices> };
const KEY = "konfigurator:v3";

export const loadOverride = async (): Promise<KOverride> => (await kv().get<KOverride>(KEY)) ?? {};
export const saveOverride = (o: KOverride) => kv().set(KEY, o);

export const applyOverride = (o: KOverride): KCfg => ({ ...KONFIGURATOR, prices: { ...DEFAULT_PRICES, ...(o.prices ?? {}) } });
/** Die gültige Konfiguration (Standard plus Änderungen aus dem Admin). Nur auf dem Server. */
export const loadCfg = async (): Promise<KCfg> => applyOverride(await loadOverride().catch(() => ({})));

/** Prüft Eingaben aus dem Admin. Nur bekannte Preisfelder, nur Zahlen von 0 bis 100000. Gespeichert werden nur Abweichungen vom Standard. */
export function cleanOverride(input: any): KOverride | string {
  const src = input?.prices;
  if (!src || typeof src !== "object") return "Preise fehlen.";
  const prices: Partial<Prices> = {};
  for (const k of Object.keys(PRICE_LABELS) as PriceKey[]) {
    if (src[k] === undefined || src[k] === "") continue;
    const n = Number(src[k]);
    if (!Number.isFinite(n) || n < 0 || n > 100000) return `${PRICE_LABELS[k]}: Zahl ungültig.`;
    const v = Math.round(n * 100) / 100;
    if (v !== DEFAULT_PRICES[k]) prices[k] = v;
  }
  if ((prices.onboardingLowBelow ?? DEFAULT_PRICES.onboardingLowBelow) >= (prices.onboardingMidUpTo ?? DEFAULT_PRICES.onboardingMidUpTo)) return "Die erste Onboarding-Grenze muss kleiner als die zweite sein.";
  return Object.keys(prices).length ? { prices } : {};
}
