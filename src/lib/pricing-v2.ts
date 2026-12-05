import { discountedMargin, marginFor, roundTo, sellPrice } from "./pricing";
import { KONFIGURATOR as K, type KCfg, type Lvl, type OptionDef } from "./konfigurator.config";
import type { InternalLine, InternalQuote, PublicQuote } from "./types";

/** Preislogik V2. Alle Werte kommen aus konfigurator.config.ts. Rechnet nur auf dem Server. */

export type SelV2 = {
  art: "short" | "long" | "both";
  qtyShort: number;
  qtyLong: number;
  longMinutes: number;
  types: string[];
  material: string;
  look: string;
  options: string[];
  platforms: string[];
  /** Thumbnails je Langvideo (1 bis 3). Kurzvideos haben immer eines. */
  thumbLong: number;
};

export const defaultSelV2 = (c: KCfg = K): SelV2 => ({
  art: c.defaults.art, qtyShort: c.defaults.qtyShort, qtyLong: c.defaults.qtyLong, longMinutes: c.defaults.longMinutes,
  types: [], material: c.defaults.material, look: c.defaults.look, options: [], platforms: [], thumbLong: 1,
});

const clamp = (v: unknown, min: number, max: number, fb: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fb; };
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Sichtbare Optionen: Bei AUFWAND_BAUKASTEN=aus nur die Bestandsoptionen. */
export const visibleOptions = (c: KCfg = K): OptionDef[] => c.options.filter((o) => o.enabled !== false && (c.flags.AUFWAND_BAUKASTEN || o.legacy));

/** Look aus den Schaltern ableiten: ein Preset oder "mix" (Eigener Mix). */
export function lookOf(options: string[], c: KCfg = K): string {
  const set = new Set(options);
  const hit = c.looks.find((l) => l.options.length === set.size && l.options.every((o) => set.has(o)));
  return hit ? hit.id : "mix";
}

/** Prüft und begrenzt eine Auswahl aus dem Browser. Nie dem Client vertrauen. */
export function normalizeV2(raw: unknown, c: KCfg = K): SelV2 {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const q = c.quantity;
  const valid = new Map(visibleOptions(c).map((o) => [o.id, o]));
  const seenExclusive = new Set<string>();
  const options: string[] = [];
  for (const id of [...new Set(strs(r.options))]) {
    const o = valid.get(id);
    if (!o) continue;
    if (o.exclusive) { if (seenExclusive.has(o.exclusive)) continue; seenExclusive.add(o.exclusive); }
    options.push(id);
  }
  const art = r.art === "long" || r.art === "both" ? r.art : "short";
  const mats = c.material.filter((m) => m.enabled);
  return {
    art,
    qtyShort: clamp(r.qtyShort, q.short.min, q.short.max, c.defaults.qtyShort),
    qtyLong: clamp(r.qtyLong, q.long.min, q.long.max, c.defaults.qtyLong),
    longMinutes: Math.round(clamp(r.longMinutes, q.longMinutes.min, q.longMinutes.max, c.defaults.longMinutes) / q.longMinutes.step) * q.longMinutes.step,
    types: [...new Set(strs(r.types))].filter((t) => c.nutzung.some((n) => n.id === t)),
    material: (mats.find((m) => m.id === r.material) ?? mats[0]).id,
    look: lookOf(options, c),
    thumbLong: clamp(r.thumbLong, 1, valid.get("thumb")?.longCount ?? 3, 1),
    options,
    platforms: [...new Set(strs(r.platforms))].filter((p) => c.platforms.some((x) => x.id === p)),
  };
}

export const levelFor = (minutes: number, c: KCfg = K): Lvl => (!c.flags.AUFWAND_BAUKASTEN || minutes <= c.levelThresholds.simpleMax ? "simple" : minutes <= c.levelThresholds.mediumMax ? "medium" : "complex");

export function effortMinutes(sel: SelV2, c: KCfg = K) {
  const mat = c.material.find((m) => m.id === sel.material)?.minutes ?? 0;
  const opts = sel.options.reduce((s, id) => s + (c.options.find((o) => o.id === id)?.minutes ?? 0), 0);
  const pub = sel.options.includes("publish") ? c.publishing.minutesPerPlatform * Math.max(1, sel.platforms.length) : 0;
  const perVideo = c.effortMinutes.base + mat + opts + pub;
  const qS = sel.art === "long" ? 0 : sel.qtyShort;
  const qL = sel.art === "short" ? 0 : sel.qtyLong;
  const lf = c.langFaktor * (sel.longMinutes / 10);
  return { perVideo, perMonth: Math.round(perVideo * qS + perVideo * lf * qL), level: levelFor(perVideo, c) };
}

type Raw = { key: string; label: string; detail?: string; once: boolean; cost: number; sell: number; sellFirst: number };

export function computeV2(sel: SelV2, c: KCfg = K) {
  const qS = sel.art === "long" ? 0 : sel.qtyShort;
  const qL = sel.art === "short" ? 0 : sel.qtyLong;
  const videos = qS + qL;
  const eff = effortMinutes(sel, c);
  const lf = c.langFaktor * (sel.longMinutes / 10);
  const tier = [...c.volumeTiers].filter((t) => videos >= t.fromVideos).sort((a, b) => b.fromVideos - a.fromVideos)[0];
  const vol = 1 - (tier?.discountPct ?? 0) / 100;
  const sd = c.startDiscount;
  const mt = c.marginTable;
  const raws: Raw[] = [];

  /** Posten aus Einkauf: Marge aus Override oder Tabelle, Startrabatt senkt die Marge, Rundung je Zeile. */
  const costLine = (key: string, label: string, detail: string | undefined, unitCost: number, qty: number, marginPct: number | undefined, volume: boolean): Raw => {
    const m = marginFor(unitCost, mt, marginPct);
    const m1 = discountedMargin(m, sd.marginReductionPts, sd.minMarginPct);
    const f = volume ? vol : 1;
    const sell = roundTo(qty * sellPrice(unitCost, m) * f, c.rounding);
    return { key, label, detail, once: false, cost: qty * unitCost, sell, sellFirst: Math.min(sell, roundTo(qty * sellPrice(unitCost, m1) * f, c.rounding)) };
  };

  if (qS > 0) { const b = c.base.short[eff.level]; raws.push(costLine("edit-short", "Schnitt Kurzvideos", `${qS} Stück`, b.cost, qS, b.marginPct, true)); }
  if (qL > 0) { const b = c.base.long[eff.level]; raws.push(costLine("edit-long", "Schnitt Langvideos", `${qL} Stück, je ${sel.longMinutes} Minuten`, b.cost * (sel.longMinutes / 5), qL, b.marginPct, true)); }

  for (const id of sel.options) {
    const o = c.options.find((x) => x.id === id)!;
    if (o.service === "onboarding") { raws.push({ key: id, label: o.label, detail: "einmalig", once: true, cost: 0, sell: c.onboardingExtendedFee, sellFirst: c.onboardingExtendedFee }); continue; }
    if (o.service === "consulting") { raws.push(costLine(id, o.label, "monatlich", o.cost!, 1, o.marginPct, false)); continue; }
    if (videos === 0) continue;
    // Langvideos: Preis wächst mit der Länge (lf). Bei Optionen mit Auswahl 1 bis n je Video (Thumbnail) zählt stattdessen die gewählte Anzahl.
    const mult = o.longCount ? sel.thumbLong : lf;
    const platDetail = id === "publish" && sel.platforms.length ? sel.platforms.map((p) => c.platforms.find((x) => x.id === p)?.label ?? p).join(", ") : undefined;
    const detail = platDetail ?? (o.longCount && qL > 0 ? `${sel.thumbLong} je Langvideo` : undefined);
    if (o.fixed !== undefined) {
      // Option mit festem Verkaufspreis je Video (neue Optionen): kein Startrabatt, Einkauf unbekannt (0).
      const sell = roundTo((qS * o.fixed + qL * o.fixed * mult) * vol, c.rounding);
      raws.push({ key: id, label: o.label, detail, once: false, cost: 0, sell, sellFirst: sell });
    } else {
      const a = costLine(id, o.label, detail, o.cost ?? 0, qS, o.marginPct, true);
      const b = costLine(id, o.label, detail, (o.cost ?? 0) * mult, qL, o.marginPct ?? marginFor(o.cost ?? 0, mt), true);
      raws.push({ ...a, cost: a.cost + b.cost, sell: a.sell + b.sell, sellFirst: a.sellFirst + b.sellFirst });
    }
  }
  raws.push({ key: "setup", label: "Einrichtung", detail: "einmalig", once: true, cost: 0, sell: c.setupFee, sellFirst: c.setupFee });

  const monthly = raws.filter((r) => !r.once);
  const once = raws.filter((r) => r.once);
  const monthlySell = monthly.reduce((s, r) => s + r.sell, 0);
  const monthlyFirst = monthly.reduce((s, r) => s + r.sellFirst, 0);
  const monthlyCost = monthly.reduce((s, r) => s + r.cost, 0);
  const empty = videos === 0;
  const belowMin = !empty && monthlySell < c.minMonthly;

  const internal: InternalQuote = {
    empty, videos,
    lines: raws.map((r): InternalLine => ({ key: r.key, label: r.label, detail: r.detail, once: r.once, cost: r.cost, marginPct: r.sell > 0 ? ((r.sell - r.cost) / r.sell) * 100 : 0, sell: r.sell, sellFirstMonth: r.sellFirst })),
    monthlySell, monthlySellFirstMonth: monthlyFirst, monthlyCost, monthlyProfit: monthlySell - monthlyCost,
    onceSell: once.reduce((s, r) => s + r.sell, 0), onceCost: 0, belowMin, minMonthly: c.minMonthly, volumeDiscountPct: tier?.discountPct ?? 0,
  };
  const hide = empty || belowMin;
  const cust = (r: Raw) => ({ key: r.key, label: r.label, detail: r.detail, amount: r.sell });
  const saving = monthlySell - monthlyFirst;
  const pub: PublicQuote = hide
    ? { empty, belowMin, hint: null, monthly: null, perVideo: null, videos, firstMonth: null, lines: [], once: [], onceTotal: 0, minTermMonths: null, callLink: null }
    : {
        empty: false, belowMin: false, hint: null, monthly: monthlySell, perVideo: roundTo(monthlySell / videos, c.rounding), videos,
        firstMonth: saving > 0 ? { monthly: monthlyFirst, saving } : null,
        lines: monthly.map(cust), once: once.map(cust), onceTotal: internal.onceSell, minTermMonths: null, callLink: null,
      };
  return { internal, pub, eff, qS, qL };
}

/** Aufpreis je Schalter bei aktueller Menge: Preis mit umgeschaltetem Schalter minus aktueller Preis. */
export function optionDeltas(sel: SelV2, c: KCfg = K): Record<string, number> {
  const base = computeV2(sel, c).internal.monthlySell;
  const out: Record<string, number> = {};
  for (const o of visibleOptions(c)) {
    const on = sel.options.includes(o.id);
    let next = on ? sel.options.filter((x) => x !== o.id) : [...sel.options, o.id];
    if (!on && o.exclusive) next = next.filter((x) => x === o.id || c.options.find((y) => y.id === x)?.exclusive !== o.exclusive);
    out[o.id] = computeV2(normalizeV2({ ...sel, options: next }, c), c).internal.monthlySell - base;
  }
  return out;
}

/** "ab X Euro pro Video": Grundpreis eines einfachen Kurzvideos aus der Konfiguration. */
export function fromPerVideo(c: KCfg = K): number {
  const b = c.base.short.simple;
  return roundTo(sellPrice(b.cost, marginFor(b.cost, c.marginTable, b.marginPct)), c.rounding);
}
