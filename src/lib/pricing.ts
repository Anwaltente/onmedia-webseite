import type { Config, InternalLine, InternalQuote, Level, MarginRow, PublicQuote, Selection } from "./types";
import { defaultSelection } from "./seed";
import { makeT } from "./text";

/*
 * Zentrale Preislogik. Reine Funktionen ohne Seiteneffekte, damit sie sich gut testen lassen.
 *
 * Formel: Verkaufspreis = Einkauf / (1 - Marge)
 * Beispiel: 10 Euro Einkauf bei 30 Prozent Marge ergeben 10 / 0,7 = 14,29 Euro. Nicht Einkauf mal 1,3.
 */

/** Verkaufspreis aus Einkauf und Marge in Prozent. Marge wird auf 0 bis 95 begrenzt. */
export function sellPrice(cost: number, marginPct: number): number {
  const m = Math.min(Math.max(marginPct, 0), 95) / 100;
  return cost / (1 - m);
}

/** Marge aus der Margentabelle: from <= Einkauf < to. Ohne Treffer gilt die letzte Zeile. */
export function marginFor(cost: number, table: MarginRow[], override?: number): number {
  if (typeof override === "number" && Number.isFinite(override)) return override;
  if (table.length === 0) return 0;
  const sorted = [...table].sort((a, b) => a.from - b.from);
  const row = sorted.find((r) => cost >= r.from && (r.to === null || cost < r.to));
  return (row ?? sorted[sorted.length - 1]).marginPct;
}

/** Runden auf volle Euro oder halbe Euro. */
export function roundTo(value: number, mode: "euro" | "half"): number {
  return mode === "half" ? Math.round(value * 2) / 2 : Math.round(value);
}

/** Marge im Startmonat: um Punkte gesenkt, aber nie unter den Mindestwert und nie über die normale Marge. */
export function discountedMargin(marginPct: number, reductionPts: number, minMarginPct: number): number {
  return Math.min(marginPct, Math.max(marginPct - reductionPts, minMarginPct));
}

const clampInt = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.round(n), min), max);
};

const enabledLevels = (levels: Level[]) => {
  const e = levels.filter((l) => l.enabled);
  return e.length ? e : levels;
};

const pickLevel = (levels: Level[], id: unknown): Level => {
  const list = enabledLevels(levels);
  return list.find((l) => l.id === id) ?? list[0];
};

/** Prüft und begrenzt eine Auswahl aus dem Browser. Nie dem Client vertrauen. */
export function normalizeSelection(cfg: Config, raw: unknown): Selection {
  const base = defaultSelection(cfg);
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const k = (r.kinds && typeof r.kinds === "object" ? r.kinds : {}) as Record<string, any>;
  const q = cfg.quantity;
  const a = cfg.addons;

  const typeIds = new Set(cfg.videoTypes.filter((t) => t.enabled).map((t) => t.id));
  const platformIds = new Set(cfg.publishing.platforms.filter((p) => p.enabled).map((p) => p.id));
  const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const subtitle = pickLevel(a.subtitles.levels, r.subtitles);
  const animation = pickLevel(a.animation.levels, r.animation);

  return {
    kinds: {
      short: cfg.kinds.short.enabled && k.short === true,
      long: cfg.kinds.long.enabled && k.long === true,
    },
    types: [...new Set(strArr(r.types))].filter((t) => typeIds.has(t)),
    qtyShort: clampInt(r.qtyShort, q.short.min, q.short.max, base.qtyShort),
    qtyLong: clampInt(r.qtyLong, q.long.min, q.long.max, base.qtyLong),
    longMinutes: clampInt(r.longMinutes, q.longMinutes.min, q.longMinutes.max, base.longMinutes),
    effortShort: pickLevel(cfg.shortEffort, r.effortShort).id,
    effortLong: pickLevel(cfg.longEffort, r.effortLong).id,
    subtitles: a.subtitles.enabled ? subtitle.id : "none",
    animation: a.animation.enabled ? animation.id : "none",
    thumbnails: a.thumbnails.enabled ? clampInt(r.thumbnails, 0, a.thumbnails.maxPerVideo, 0) : 0,
    // Ältere Anfragen kannten nur "thumbnails" für alle Videos: das zählt dann auch als Vorschaubild für Kurzvideos.
    thumbShort: a.thumbnails.enabled && a.thumbnails.maxPerVideo >= 1 && (r.thumbShort === true || (r.thumbShort === undefined && Number(r.thumbnails) > 0)),
    colorGrading: a.colorGrading.enabled && r.colorGrading === true,
    soundDesign: a.soundDesign.enabled && r.soundDesign === true,
    publishing: cfg.publishing.enabled && r.publishing === true,
    platforms: [...new Set(strArr(r.platforms))].filter((p) => platformIds.has(p)),
    consulting: cfg.consulting.enabled && r.consulting === true,
    onboardingExtended: cfg.onboarding.extended.enabled && r.onboardingExtended === true,
    express: cfg.delivery.express.enabled && r.express === true,
  };
}

type Part = { key: string; label: string; detail?: string; once: boolean; unitCost: number; qty: number; marginPct?: number; volume: boolean };

/** Berechnet das interne Angebot inklusive Einkauf, Marge und Gewinn. */
export function computeQuote(cfg: Config, sel: Selection): InternalQuote {
  const s = cfg.settings;
  const rounding = s.rounding;
  const parts: Part[] = [];
  const t = makeT(cfg.ui);

  const qShort = sel.kinds.short ? sel.qtyShort : 0;
  const qLong = sel.kinds.long ? sel.qtyLong : 0;
  const videos = qShort + qLong;

  // Schnitt der Videos
  if (qShort > 0) {
    const lvl = pickLevel(cfg.shortEffort, sel.effortShort);
    parts.push({
      key: "edit-short",
      label: t("lineEditShort"),
      detail: t("lineEditShortDetail", { count: qShort, level: lvl.label }),
      once: false,
      unitCost: lvl.cost,
      qty: qShort,
      marginPct: lvl.marginPct,
      volume: true,
    });
  }
  if (qLong > 0) {
    const lvl = pickLevel(cfg.longEffort, sel.effortLong);
    parts.push({
      key: "edit-long",
      label: t("lineEditLong"),
      detail: t("lineEditLongDetail", { count: qLong, minutes: sel.longMinutes, level: lvl.label }),
      once: false,
      unitCost: lvl.cost * (sel.longMinutes / 5),
      qty: qLong,
      marginPct: lvl.marginPct,
      volume: true,
    });
  }

  // Zusatzleistungen, gelten pro Video
  if (videos > 0) {
    const a = cfg.addons;
    const sub = pickLevel(a.subtitles.levels, sel.subtitles);
    if (a.subtitles.enabled && sub.cost > 0)
      parts.push({ key: "subtitles", label: a.subtitles.label, detail: sub.label, once: false, unitCost: sub.cost, qty: videos, marginPct: sub.marginPct, volume: true });
    const ani = pickLevel(a.animation.levels, sel.animation);
    if (a.animation.enabled && ani.cost > 0)
      parts.push({ key: "animation", label: a.animation.label, detail: ani.label, once: false, unitCost: ani.cost, qty: videos, marginPct: ani.marginPct, volume: true });
    // Langvideos: bis zu maxPerVideo Thumbnails pro Video. Kurzvideos: genau ein Vorschaubild.
    if (a.thumbnails.enabled && qLong > 0 && sel.thumbnails > 0)
      parts.push({
        key: "thumbnails",
        label: a.thumbnails.label,
        detail: t("lineThumbsDetail", { count: sel.thumbnails }),
        once: false,
        unitCost: a.thumbnails.costPerPiece * sel.thumbnails,
        qty: qLong,
        marginPct: a.thumbnails.marginPct,
        volume: true,
      });
    if (a.thumbnails.enabled && qShort > 0 && sel.thumbShort)
      parts.push({ key: "thumb-short", label: t("lineThumbShort"), once: false, unitCost: a.thumbnails.costPerPiece, qty: qShort, marginPct: a.thumbnails.marginPct, volume: true });
    if (a.colorGrading.enabled && sel.colorGrading)
      parts.push({ key: "color", label: a.colorGrading.label, once: false, unitCost: a.colorGrading.cost, qty: videos, marginPct: a.colorGrading.marginPct, volume: true });
    if (a.soundDesign.enabled && sel.soundDesign)
      parts.push({ key: "sound", label: a.soundDesign.label, once: false, unitCost: a.soundDesign.cost, qty: videos, marginPct: a.soundDesign.marginPct, volume: true });
    if (cfg.delivery.express.enabled && sel.express)
      parts.push({ key: "express", label: cfg.delivery.express.label, once: false, unitCost: cfg.delivery.express.cost, qty: videos, marginPct: cfg.delivery.express.marginPct, volume: true });
    if (cfg.publishing.enabled && sel.publishing) {
      const p = cfg.publishing;
      const detail = sel.platforms.length ? sel.platforms.map((id) => p.platforms.find((x) => x.id === id)?.label ?? id).join(", ") : undefined;
      if (p.mode === "perVideo")
        parts.push({ key: "publishing", label: t("linePublishing"), detail, once: false, unitCost: p.cost, qty: videos, marginPct: p.marginPct, volume: true });
      else parts.push({ key: "publishing", label: t("linePublishing"), detail, once: false, unitCost: p.cost, qty: 1, marginPct: p.marginPct, volume: false });
    }
  }

  // Beratung
  if (cfg.consulting.enabled && sel.consulting) {
    const c = cfg.consulting;
    parts.push({ key: "consulting", label: t("lineConsulting"), detail: c.mode === "once" ? t("lineOnce") : t("lineMonthly"), once: c.mode === "once", unitCost: c.cost, qty: 1, marginPct: c.marginPct, volume: false });
  }

  // Einmalige Posten
  const onceParts: Part[] = [];
  onceParts.push({ key: "setup", label: t("lineSetup"), detail: t("lineOnce"), once: true, unitCost: 0, qty: 1, volume: false });
  if (cfg.onboarding.extended.enabled && sel.onboardingExtended)
    onceParts.push({ key: "onboarding-ext", label: t("lineOnboardingExt"), detail: t("lineOnce"), once: true, unitCost: cfg.onboarding.extended.cost, qty: 1, marginPct: cfg.onboarding.extended.marginPct, volume: false });

  // Mengenrabatt
  let volumePct = 0;
  if (s.volumeTiers.enabled) {
    const tier = [...s.volumeTiers.tiers].filter((t) => videos >= t.fromVideos).sort((x, y) => y.fromVideos - x.fromVideos)[0];
    volumePct = tier ? tier.discountPct : 0;
  }

  const sd = s.startDiscount;
  const lines: InternalLine[] = [];

  for (const p of [...parts, ...onceParts]) {
    if (p.key === "onboarding-ext") {
      // Festpreis: der Verkaufspreis ist eingestellt, der Einkauf nur für die interne Sicht.
      const fee = cfg.onboarding.extendedFee;
      const cost = cfg.onboarding.extended.cost;
      lines.push({ key: p.key, label: p.label, detail: p.detail, once: true, cost, marginPct: fee > 0 ? ((fee - cost) / fee) * 100 : 0, sell: fee, sellFirstMonth: fee });
      continue;
    }
    if (p.key === "setup") {
      // Einrichtungspauschale ist ein fester Verkaufspreis, kein Einkauf mit Marge.
      lines.push({ key: p.key, label: p.label, detail: p.detail, once: true, cost: 0, marginPct: 100, sell: cfg.onboarding.setupFee, sellFirstMonth: cfg.onboarding.setupFee });
      continue;
    }
    const m = marginFor(p.unitCost, cfg.marginTable, p.marginPct);
    const m1 = sd.enabled ? discountedMargin(m, sd.marginReductionPts, sd.minMarginPct) : m;
    const factor = p.volume ? 1 - volumePct / 100 : 1;
    const sell = roundTo(p.qty * sellPrice(p.unitCost, m) * factor, rounding);
    const sell1 = p.once ? sell : Math.min(sell, roundTo(p.qty * sellPrice(p.unitCost, m1) * factor, rounding));
    const cost = p.qty * p.unitCost;
    // Tatsächliche Marge nach Rabatt und Rundung
    const effective = sell > 0 ? ((sell - cost) / sell) * 100 : 0;
    lines.push({ key: p.key, label: p.label, detail: p.detail, once: p.once, cost, marginPct: effective, sell, sellFirstMonth: sell1 });
  }

  const monthly = lines.filter((l) => !l.once);
  const once = lines.filter((l) => l.once);
  const monthlySell = monthly.reduce((x, l) => x + l.sell, 0);
  const monthlySellFirstMonth = monthly.reduce((x, l) => x + l.sellFirstMonth, 0);
  const monthlyCost = monthly.reduce((x, l) => x + l.cost, 0);
  const minMonthly = s.minMonthly.enabled ? s.minMonthly.value : null;
  const empty = videos === 0;

  return {
    empty,
    videos,
    lines,
    monthlySell,
    monthlySellFirstMonth,
    monthlyCost,
    monthlyProfit: monthlySell - monthlyCost,
    onceSell: once.reduce((x, l) => x + l.sell, 0),
    onceCost: once.reduce((x, l) => x + l.cost, 0),
    belowMin: !empty && minMonthly !== null && monthlySell < minMonthly,
    minMonthly,
    volumeDiscountPct: volumePct,
  };
}

const fmtNum = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 2 });

/** Macht aus dem internen Angebot das, was der Besucher sehen darf. */
export function toPublicQuote(cfg: Config, q: InternalQuote): PublicQuote {
  const noPrice = q.empty || q.belowMin;
  const s = cfg.settings;
  const hint = q.empty ? cfg.texts.nothingSelected : q.belowMin ? cfg.texts.belowMin.replace("{min}", fmtNum(q.minMonthly ?? 0)) : null;

  if (noPrice) {
    return { empty: q.empty, belowMin: q.belowMin, hint, monthly: null, perVideo: null, videos: q.videos, firstMonth: null, lines: [], once: [], onceTotal: 0, minTermMonths: null, callLink: null };
  }

  const cust = (l: InternalLine) => ({ key: l.key, label: l.label, detail: l.detail, amount: l.sell });
  const saving = q.monthlySell - q.monthlySellFirstMonth;
  const callLink = s.videoCall.enabled && s.videoCall.link && q.monthlySell >= s.videoCall.thresholdEur ? s.videoCall.link : null;

  return {
    empty: false,
    belowMin: false,
    hint: null,
    monthly: q.monthlySell,
    perVideo: q.videos > 0 ? roundTo(q.monthlySell / q.videos, s.rounding) : null,
    videos: q.videos,
    firstMonth: s.startDiscount.enabled && saving > 0 ? { monthly: q.monthlySellFirstMonth, saving } : null,
    lines: q.lines.filter((l) => !l.once).map(cust),
    once: q.lines.filter((l) => l.once).map(cust),
    onceTotal: q.onceSell,
    minTermMonths: s.minTerm.enabled ? s.minTerm.months : null,
    callLink,
  };
}
