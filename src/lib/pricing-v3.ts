import { roundTo } from "./pricing";
import { KONFIGURATOR as K, type KCfg } from "./konfigurator.config";
import type { InternalLine, InternalQuote, PublicQuote } from "./types";

/** Preislogik V3 nach Konfigurator_V3_Preislogik.md. Feste Verkaufspreise aus konfigurator.config.ts. Rechnet nur auf dem Server. */

export type Effect = "calm" | "dynamic" | "story";
export type Subs = "none" | "std" | "anim";
export type Overlay = "none" | "simple" | "anim";

export type Billing = "monat" | "bedarf";

export type SelV3 = {
  /** Abrechnung: feste Monatsmenge oder Nach Bedarf (Preis pro Video, Menge nur geschätzt). */
  billing: Billing;
  /** White Label: "für meine Kunden". Ändert den Preis nicht. */
  white: boolean;
  platforms: string[];
  qtyShort: number;
  qtyLong: number;
  longMinutes: number;
  /** Mehrere Aufnahmen statt einer. */
  multi: boolean;
  effect: Effect;
  subs: Subs;
  overlay: Overlay;
  tone: boolean;
  music: boolean;
  sfx: boolean;
  color: boolean;
  /** Thumbnails je Langvideo, 0 bis 3. */
  thumbs: number;
  publish: boolean;
  clips: boolean;
  express: boolean;
  consulting: boolean;
  onboardingExt: boolean;
};

export const defaultSelV3 = (c: KCfg = K): SelV3 => ({
  billing: "monat", white: false, platforms: [...c.defaults.platforms], qtyShort: c.defaults.qtyShort, qtyLong: c.defaults.qtyLong, longMinutes: c.defaults.longMinutes,
  multi: false, effect: "calm", subs: "none", overlay: "none", tone: false, music: false, sfx: false, color: false, thumbs: 0,
  publish: false, clips: false, express: false, consulting: false, onboardingExt: false,
});

const clamp = (v: unknown, min: number, max: number, fb: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fb; };
const oneOf = <T extends string>(v: unknown, all: readonly T[], fb: T): T => (all.includes(v as T) ? (v as T) : fb);
const flag = (v: unknown) => v === true;

/** Welche Töpfe aktiv sind, ergibt sich aus den gewählten Plattformen. */
export const pots = (platforms: string[], c: KCfg = K) => ({
  short: c.platforms.some((p) => p.kind === "short" && platforms.includes(p.id)),
  long: c.platforms.some((p) => p.kind === "long" && platforms.includes(p.id)),
});

/** Prüft und begrenzt eine Auswahl aus dem Browser. Nie dem Client vertrauen. */
export function normalizeV3(raw: unknown, c: KCfg = K): SelV3 {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const q = c.quantity;
  const platforms = c.platforms.map((p) => p.id).filter((id) => Array.isArray(r.platforms) && r.platforms.includes(id));
  const pot = pots(platforms, c);
  const multi = flag(r.multi);
  const effect = oneOf<Effect>(r.effect, ["calm", "dynamic", "story"], "calm");
  return {
    billing: oneOf<Billing>(r.billing, ["monat", "bedarf"], "monat"),
    white: flag(r.white), platforms,
    qtyShort: clamp(r.qtyShort, q.short.min, q.short.max, c.defaults.qtyShort),
    qtyLong: clamp(r.qtyLong, q.long.min, q.long.max, c.defaults.qtyLong),
    longMinutes: Math.round(clamp(r.longMinutes, q.longMinutes.min, q.longMinutes.max, c.defaults.longMinutes) / q.longMinutes.step) * q.longMinutes.step,
    multi,
    effect: effect === "story" && !multi ? "calm" : effect,
    subs: pot.short ? oneOf<Subs>(r.subs, ["none", "std", "anim"], "none") : "none",
    overlay: oneOf<Overlay>(r.overlay, ["none", "simple", "anim"], "none"),
    tone: flag(r.tone), music: flag(r.music), sfx: flag(r.sfx), color: flag(r.color),
    thumbs: pot.long ? clamp(r.thumbs, 0, 3, 0) : 0,
    publish: flag(r.publish), clips: pot.long && flag(r.clips), express: flag(r.express), consulting: flag(r.consulting), onboardingExt: flag(r.onboardingExt),
  };
}

type Raw = { key: string; label: string; detail?: string; once: boolean; sell: number };
type Vol = "full" | "half" | "none";

export function computeV3(sel: SelV3, c: KCfg = K) {
  const P = c.prices;
  const pot = pots(sel.platforms, c);
  const qS = pot.short ? sel.qtyShort : 0;
  const qL = pot.long ? sel.qtyLong : 0;
  const L = sel.longMinutes;
  const videos = qS + qL;
  const lf = (P.longFactor * L) / 10; // Faktor für Optionen bei Langvideos
  const bedarf = sel.billing === "bedarf";
  const markup = bedarf ? 1 + P.bedarfMarkupPct / 100 : 1;
  const tier = bedarf ? undefined : [...c.volumeTiers].filter((t) => videos >= t.fromVideos).sort((a, b) => b.fromVideos - a.fromVideos)[0];
  const pct = tier?.discountPct ?? 0;
  const factor = (v: Vol) => (v === "full" ? (100 - pct) / 100 : v === "half" ? (100 - pct / 2) / 100 : 1);
  const raws: Raw[] = [];
  const add = (key: string, label: string, detail: string | undefined, amount: number, vol: Vol, once = false) => {
    if (amount > 0 || once) raws.push({ key, label, detail, once, sell: roundTo(amount * factor(vol) * (key === "consulting" ? 1 : markup), c.rounding) });
  };

  const baseShort = qS * P.shortBase;
  const baseLong = qL * (P.longBase + P.longPerMinute * (L - 1));
  if (qS > 0) add("edit-short", "Kurzvideos", `${qS} Stück`, baseShort, "full");
  if (qL > 0) add("edit-long", "Langvideos", `${qL} Stück, je ${L} Minuten`, baseLong, "full");
  const perOpt = (short: number, longPerVideo: number) => qS * short + qL * longPerVideo;
  if (sel.multi) add("multi", "Mehrere Aufnahmen", undefined, perOpt(P.multiShort, P.multiLongPerMinute * L), "half");
  if (sel.effect === "dynamic") add("effect", "Schneller, dynamischer Schnitt", undefined, perOpt(P.effectDynamic, P.effectDynamic * lf), "half");
  if (sel.effect === "story") add("effect", "Erzählschnitt", undefined, perOpt(P.effectStory, P.effectStory * lf), "half");
  if (sel.subs !== "none") add("subs", sel.subs === "anim" ? "Untertitel animiert" : "Untertitel", undefined, qS * (sel.subs === "anim" ? P.subAnim : P.subStd), "half");
  if (sel.overlay === "simple") add("overlay", "Einblendungen einfach", undefined, perOpt(P.overlaySimpleShort, P.overlaySimpleLongPerMinute * L), "half");
  if (sel.overlay === "anim") add("overlay", "Einblendungen animiert", undefined, perOpt(P.overlayAnimShort, P.overlayAnimLongPerMinute * L), "half");
  if (sel.tone) add("tone", "Ton verbessern", undefined, perOpt(P.tone, P.tone * lf), "half");
  if (sel.music) add("music", "Musik", undefined, perOpt(P.music, P.music * lf), "half");
  if (sel.sfx) add("sfx", "Soundeffekte", undefined, perOpt(P.sfx, P.sfx * lf), "half");
  if (sel.color) add("color", "Color Correction", undefined, perOpt(P.color, P.color * lf), "half");
  if (sel.thumbs > 0 && qL > 0) add("thumb", "Thumbnails", `${sel.thumbs} je Langvideo`, qL * sel.thumbs * P.thumb, "half");
  if (sel.publish) add("publish", "Veröffentlichung", undefined, videos * P.publish, "half");
  if (sel.clips && qL > 0) add("clips", "Kurzclips aus Langvideos", undefined, qL * P.clips, "half");
  if (sel.express) add("express", "Express", "Aufschlag auf den Grundpreis", ((baseShort + baseLong) * P.expressPct) / 100, "none");
  if (sel.consulting) add("consulting", "Beratung", "monatlich", P.consulting, "none");

  const empty = videos === 0;
  const monthly = empty ? [] : raws;
  const monthlySell = monthly.reduce((s, r) => s + r.sell, 0);
  const belowMin = !empty && !bedarf && monthlySell < P.minMonthly;
  const onboardFee = monthlySell < P.onboardingLowBelow ? P.onboardingLow : monthlySell <= P.onboardingMidUpTo ? P.onboardingMid : P.onboardingHigh;
  const once: Raw[] = [{ key: "onboarding", label: "Onboarding", detail: "einmalig", once: true, sell: onboardFee }];
  if (sel.onboardingExt) once.push({ key: "onboarding-ext", label: "Onboarding erweitert", detail: "einmalig", once: true, sell: P.onboardingExtended });
  const first = roundTo((monthlySell * (100 - P.firstMonthPct)) / 100, c.rounding);

  const internal: InternalQuote = {
    empty, videos,
    lines: [...monthly, ...once].map((r): InternalLine => ({ key: r.key, label: r.label, detail: r.detail, once: r.once, cost: 0, marginPct: 0, sell: r.sell, sellFirstMonth: r.once ? r.sell : r.sell })),
    monthlySell, monthlySellFirstMonth: first, monthlyCost: 0, monthlyProfit: monthlySell,
    onceSell: once.reduce((s, r) => s + r.sell, 0), onceCost: 0, belowMin, minMonthly: P.minMonthly, volumeDiscountPct: pct,
  };
  const hide = empty || belowMin;
  // Nach Bedarf: Preis je Video ohne die feste Beratung; bei Kurz und Lang getrennt je Format.
  const consultingSell = monthly.find((r) => r.key === "consulting")?.sell ?? 0;
  const solo = (k: "short" | "long") => {
    const m = computeV3({ ...sel, consulting: false, qtyShort: k === "short" ? sel.qtyShort : 0, qtyLong: k === "long" ? sel.qtyLong : 0 }, c).internal.monthlySell;
    return roundTo(m / (k === "short" ? qS : qL), c.rounding);
  };
  const perShort = bedarf && qS > 0 && qL > 0 ? solo("short") : null;
  const perLong = bedarf && qS > 0 && qL > 0 ? solo("long") : null;
  const cust = (r: Raw) => ({ key: r.key, label: r.label, detail: r.detail, amount: r.sell });
  const pub: PublicQuote = hide
    ? { billing: sel.billing, empty, belowMin, hint: null, monthly: null, perVideo: null, videos, firstMonth: null, lines: [], once: [], onceTotal: 0, minTermMonths: null, callLink: null, volumeDiscountPct: pct }
    : {
        billing: sel.billing, perShort, perLong,
        empty: false, belowMin: false, hint: null, monthly: monthlySell, perVideo: roundTo((bedarf ? monthlySell - consultingSell : monthlySell) / videos, c.rounding), videos,
        firstMonth: !bedarf && first < monthlySell ? { monthly: first, saving: monthlySell - first } : null,
        lines: monthly.map(cust), once: once.map(cust), onceTotal: internal.onceSell, minTermMonths: null, callLink: null, volumeDiscountPct: pct,
      };
  return { internal, pub, qS, qL, pot };
}

/** Auswahl-Schlüssel, die der Kunde schalten kann. Aufpreis = Preis mit Option minus Preis ohne Option (in derselben Gruppe). */
type Patch = (s: SelV3) => SelV3;
const CHOICES: Record<string, { on: Patch; off: Patch }> = {
  multi: { on: (s) => ({ ...s, multi: true }), off: (s) => ({ ...s, multi: false }) },
  "effect:dynamic": { on: (s) => ({ ...s, effect: "dynamic" }), off: (s) => ({ ...s, effect: "calm" }) },
  "effect:story": { on: (s) => ({ ...s, multi: true, effect: "story" }), off: (s) => ({ ...s, effect: "calm" }) },
  "subs:std": { on: (s) => ({ ...s, subs: "std" }), off: (s) => ({ ...s, subs: "none" }) },
  "subs:anim": { on: (s) => ({ ...s, subs: "anim" }), off: (s) => ({ ...s, subs: "none" }) },
  "overlay:simple": { on: (s) => ({ ...s, overlay: "simple" }), off: (s) => ({ ...s, overlay: "none" }) },
  "overlay:anim": { on: (s) => ({ ...s, overlay: "anim" }), off: (s) => ({ ...s, overlay: "none" }) },
  tone: { on: (s) => ({ ...s, tone: true }), off: (s) => ({ ...s, tone: false }) },
  music: { on: (s) => ({ ...s, music: true }), off: (s) => ({ ...s, music: false }) },
  sfx: { on: (s) => ({ ...s, sfx: true }), off: (s) => ({ ...s, sfx: false }) },
  color: { on: (s) => ({ ...s, color: true }), off: (s) => ({ ...s, color: false }) },
  "thumb:1": { on: (s) => ({ ...s, thumbs: 1 }), off: (s) => ({ ...s, thumbs: 0 }) },
  "thumb:2": { on: (s) => ({ ...s, thumbs: 2 }), off: (s) => ({ ...s, thumbs: 0 }) },
  "thumb:3": { on: (s) => ({ ...s, thumbs: 3 }), off: (s) => ({ ...s, thumbs: 0 }) },
  publish: { on: (s) => ({ ...s, publish: true }), off: (s) => ({ ...s, publish: false }) },
  clips: { on: (s) => ({ ...s, clips: true }), off: (s) => ({ ...s, clips: false }) },
  express: { on: (s) => ({ ...s, express: true }), off: (s) => ({ ...s, express: false }) },
  consulting: { on: (s) => ({ ...s, consulting: true }), off: (s) => ({ ...s, consulting: false }) },
};
export function choiceDeltas(sel: SelV3, c: KCfg = K): Record<string, number> {
  const m = (s: SelV3) => computeV3(normalizeV3(s, c), c).internal.monthlySell;
  const out: Record<string, number> = {};
  for (const [k, ch] of Object.entries(CHOICES)) out[k] = m(ch.on(sel)) - m(ch.off(sel));
  out.onboardingExt = c.prices.onboardingExtended; // einmalig, kein Monatsposten
  return out;
}

/** "ab X Euro pro Video": Grundpreis eines Kurzvideos. */
export const fromPerVideo = (c: KCfg = K): number => c.prices.shortBase;

/**
 * Preis je Video für jede Auswahl (ohne Mengenrabatt, ohne Mindestpreis): gerechnet mit 10 Videos, geteilt durch 10.
 * short = je Kurzvideo, long = je Langvideo in der gewählten Länge. Beratung ist ein fester Monatsbetrag und hat keinen Preis je Video.
 */
export function choiceUnits(sel: SelV3, c: KCfg = K): Record<string, { short: number; long: number }> {
  const shortId = c.platforms.find((p) => p.kind === "short")!.id;
  const longId = c.platforms.find((p) => p.kind === "long")!.id;
  const s = choiceDeltas({ ...sel, platforms: [shortId], qtyShort: 10, qtyLong: 0 }, c);
  const l = choiceDeltas({ ...sel, platforms: [longId], qtyShort: 0, qtyLong: 10 }, c);
  const out: Record<string, { short: number; long: number }> = {};
  for (const k of Object.keys(CHOICES)) out[k] = { short: Math.round(s[k] * 10) / 100, long: Math.round(l[k] * 10) / 100 };
  return out;
}
