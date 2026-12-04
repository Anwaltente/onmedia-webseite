import { test } from "node:test";
import assert from "node:assert/strict";
import { computeQuote, discountedMargin, marginFor, normalizeSelection, roundTo, sellPrice, toPublicQuote } from "./pricing";
import { defaultSelection, seedConfig } from "./seed";
import { publicConfig } from "./sanitize";
import type { Config, Selection } from "./types";

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const near = (a: number, b: number, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} ist nicht nahe an ${b}`);

function sel(over: Partial<Selection> = {}): Selection {
  return { ...defaultSelection(seedConfig), ...over };
}

test("Formel: Einkauf geteilt durch (1 minus Marge), nicht Einkauf mal 1,3", () => {
  near(sellPrice(10, 30), 14.2857, 0.001);
  assert.notEqual(Math.round(sellPrice(10, 30) * 100), 1300);
  near(sellPrice(20, 40), 33.333, 0.001);
  near(sellPrice(35, 50), 70, 0.001);
  near(sellPrice(45, 50), 90, 0.001);
});

test("Margentabelle: Klassen und Ränder", () => {
  const t = seedConfig.marginTable;
  assert.equal(marginFor(10, t), 30);
  assert.equal(marginFor(14.99, t), 30);
  assert.equal(marginFor(15, t), 40);
  assert.equal(marginFor(29.99, t), 40);
  assert.equal(marginFor(30, t), 50);
  assert.equal(marginFor(500, t), 50);
  assert.equal(marginFor(10, t, 25), 25, "Override gewinnt");
});

test("Rundung auf volle und halbe Euro", () => {
  assert.equal(roundTo(14.2857, "euro"), 14);
  assert.equal(roundTo(14.2857, "half"), 14.5);
  assert.equal(roundTo(14.74, "half"), 14.5);
  assert.equal(roundTo(14.76, "half"), 15);
});

test("Startrabatt: Marge minus 10 Punkte, nie unter Mindestmarge, nie über der normalen", () => {
  assert.equal(discountedMargin(40, 10, 20), 30);
  assert.equal(discountedMargin(25, 10, 20), 20);
  assert.equal(discountedMargin(20, 10, 20), 20);
  assert.equal(discountedMargin(15, 10, 20), 15, "liegt die Marge schon unter dem Mindestwert, wird sie nicht angehoben");
});

test("Startwerte Kurzvideos: die Voreinstellung ergibt genau den Mindestpreis von 98 Euro, ohne einen Klick", () => {
  const q = computeQuote(seedConfig, defaultSelection(seedConfig));
  const edit = q.lines.find((l) => l.key === "edit-short")!;
  assert.equal(edit.sell, 98);
  assert.equal(q.monthlySell, 98);
  assert.equal(q.belowMin, false);
  assert.equal(seedConfig.settings.minMonthly.value, 98);
  assert.equal(toPublicQuote(seedConfig, q).monthly, 98);
});

test("Ein Video weniger als die Voreinstellung liegt unter dem Mindestpreis", () => {
  assert.equal(computeQuote(seedConfig, sel({ qtyShort: 6 })).belowMin, true);
});

test("Mindestzusammenarbeit: darunter kein Preis, nur ein Hinweis", () => {
  const q = computeQuote(seedConfig, sel({ qtyShort: 5 })); // 5 x 14 = 71 Euro
  assert.equal(q.belowMin, true);
  const pub = toPublicQuote(seedConfig, q);
  assert.equal(pub.monthly, null);
  assert.equal(pub.perVideo, null);
  assert.ok(pub.hint && pub.hint.includes("98"));
  assert.deepEqual(pub.lines, []);
});

test("Mindestzusammenarbeit lässt sich abschalten", () => {
  const cfg = clone(seedConfig);
  cfg.settings.minMonthly.enabled = false;
  const q = computeQuote(cfg, sel({ qtyShort: 5 }));
  assert.equal(q.belowMin, false);
  assert.ok(toPublicQuote(cfg, q).monthly! > 0);
});

test("Leere Auswahl liefert den Hinweis zur Auswahl", () => {
  const q = computeQuote(seedConfig, sel({ kinds: { short: false, long: false } }));
  assert.equal(q.empty, true);
  assert.equal(toPublicQuote(seedConfig, q).hint, seedConfig.texts.nothingSelected);
});

test("Startrabatt im ersten Monat senkt den Preis, aber nie unter die Mindestmarge", () => {
  const sd = seedConfig.settings.startDiscount;
  const q = computeQuote(seedConfig, sel({ qtyShort: 30, effortShort: "medium" }));
  assert.ok(q.monthlySellFirstMonth < q.monthlySell);
  for (const l of q.lines.filter((x) => !x.once)) {
    const firstMargin = ((l.sellFirstMonth - l.cost) / l.sellFirstMonth) * 100;
    // Rundung darf die Marge um maximal einen halben Euro pro Zeile verschieben
    const slack = (0.5 / l.sellFirstMonth) * 100;
    assert.ok(firstMargin >= Math.min(sd.minMarginPct, l.marginPct) - slack - 0.001, `Marge ${firstMargin} in ${l.key} zu niedrig`);
  }
  const pub = toPublicQuote(seedConfig, q);
  assert.equal(pub.firstMonth!.saving, q.monthlySell - q.monthlySellFirstMonth);
});

test("Startrabatt aus: kein Rabatt sichtbar", () => {
  const cfg = clone(seedConfig);
  cfg.settings.startDiscount.enabled = false;
  const q = computeQuote(cfg, sel({ qtyShort: 30 }));
  assert.equal(q.monthlySell, q.monthlySellFirstMonth);
  assert.equal(toPublicQuote(cfg, q).firstMonth, null);
});

test("Mengenstaffel ist standardmäßig aus und wirkt, wenn eingeschaltet", () => {
  assert.equal(seedConfig.settings.volumeTiers.enabled, false);
  const off = computeQuote(seedConfig, sel({ qtyShort: 40 }));
  const cfg = clone(seedConfig);
  cfg.settings.volumeTiers.enabled = true;
  const on = computeQuote(cfg, sel({ qtyShort: 40 }));
  assert.equal(on.volumeDiscountPct, 5);
  assert.ok(on.monthlySell < off.monthlySell);
});

test("Langvideos: Preis wächst mit Länge und Stufe", () => {
  const base = { kinds: { short: false, long: true }, qtyLong: 2 } as const;
  const a = computeQuote(seedConfig, sel({ ...base, longMinutes: 10, effortLong: "simple" }));
  const b = computeQuote(seedConfig, sel({ ...base, longMinutes: 20, effortLong: "simple" }));
  const c = computeQuote(seedConfig, sel({ ...base, longMinutes: 10, effortLong: "complex" }));
  assert.ok(b.monthlySell > a.monthlySell);
  assert.ok(c.monthlySell > a.monthlySell);
  // 10 Minuten = 2 mal 5 Minuten: Einkauf 24 pro Video, Marge 30 Prozent
  assert.equal(a.lines.find((l) => l.key === "edit-long")!.cost, 48);
});

test("Gemischte Mengen: Kurz und Lang addieren sich, Zusätze gelten für alle Videos", () => {
  const q = computeQuote(seedConfig, sel({ kinds: { short: true, long: true }, qtyShort: 10, qtyLong: 2, colorGrading: true }));
  assert.equal(q.videos, 12);
  const color = q.lines.find((l) => l.key === "color")!;
  assert.equal(color.cost, 48);
  assert.ok(q.lines.some((l) => l.key === "edit-short") && q.lines.some((l) => l.key === "edit-long"));
});

test("Zusätze erhöhen den Preis, Express und Veröffentlichung pro Video", () => {
  const plain = computeQuote(seedConfig, sel({ qtyShort: 20 }));
  const full = computeQuote(
    seedConfig,
    sel({ qtyShort: 20, kinds: { short: true, long: true }, qtyLong: 2, subtitles: "complex", animation: "medium", thumbnails: 2, thumbShort: true, colorGrading: true, soundDesign: true, express: true, publishing: true, platforms: ["instagram"] }),
  );
  assert.ok(full.monthlySell > plain.monthlySell);
  for (const key of ["subtitles", "animation", "thumbnails", "thumb-short", "color", "sound", "express", "publishing"]) assert.ok(full.lines.some((l) => l.key === key), key);
});

test("Thumbnails: Kurzvideos höchstens ein Vorschaubild, Langvideos bis zu drei, je nur für die eigene Art", () => {
  const short = computeQuote(seedConfig, sel({ qtyShort: 10, thumbnails: 3, thumbShort: true }));
  assert.ok(short.lines.some((l) => l.key === "thumb-short"));
  assert.ok(!short.lines.some((l) => l.key === "thumbnails"), "keine Thumbnails ohne Langvideos");
  const long = computeQuote(seedConfig, sel({ kinds: { short: false, long: true }, qtyLong: 2, thumbnails: 3, thumbShort: true }));
  assert.ok(long.lines.some((l) => l.key === "thumbnails"));
  assert.ok(!long.lines.some((l) => l.key === "thumb-short"), "kein Vorschaubild ohne Kurzvideos");
  const one = computeQuote(seedConfig, sel({ kinds: { short: false, long: true }, qtyLong: 2, thumbnails: 1 })).lines.find((l) => l.key === "thumbnails")!;
  const three = computeQuote(seedConfig, sel({ kinds: { short: false, long: true }, qtyLong: 2, thumbnails: 3 })).lines.find((l) => l.key === "thumbnails")!;
  assert.ok(three.sell > one.sell);
  assert.equal(normalizeSelection(seedConfig, { thumbnails: 50 }).thumbnails, 3);
  assert.equal(normalizeSelection(seedConfig, { thumbShort: true }).thumbShort, true);
  assert.equal(normalizeSelection(seedConfig, { thumbnails: 2 }).thumbShort, true, "ältere Anfragen bleiben gültig");
});

test("Erweitertes Onboarding kostet den eingestellten Festpreis", () => {
  const q = computeQuote(seedConfig, sel({ qtyShort: 20, onboardingExtended: true }));
  assert.equal(q.lines.find((l) => l.key === "onboarding-ext")!.sell, seedConfig.onboarding.extendedFee);
  assert.equal(seedConfig.onboarding.extendedFee, 100);
  const cfg = clone(seedConfig);
  cfg.onboarding.extendedFee = 120;
  assert.equal(computeQuote(cfg, sel({ qtyShort: 20, onboardingExtended: true })).lines.find((l) => l.key === "onboarding-ext")!.sell, 120);
});

test("Veröffentlichung pauschal: eine Zeile, unabhängig von der Menge", () => {
  const cfg = clone(seedConfig);
  cfg.publishing.mode = "flat";
  cfg.publishing.cost = 30;
  const q = computeQuote(cfg, sel({ qtyShort: 20, publishing: true }));
  const pub = q.lines.find((l) => l.key === "publishing")!;
  assert.equal(pub.cost, 30);
});

test("Einmalige Posten: Einrichtung ist immer dabei, Onboarding und Beratung einmalig", () => {
  const q = computeQuote(seedConfig, sel({ qtyShort: 20, onboardingExtended: true, consulting: true }));
  const once = q.lines.filter((l) => l.once).map((l) => l.key).sort();
  assert.deepEqual(once, ["consulting", "onboarding-ext", "setup"]);
  assert.equal(q.lines.find((l) => l.key === "setup")!.sell, 150);
  const pub = toPublicQuote(seedConfig, q);
  assert.equal(pub.onceTotal, q.onceSell);
});

test("Beratung monatlich landet in den Monatsposten", () => {
  const cfg = clone(seedConfig);
  cfg.consulting.mode = "monthly";
  const q = computeQuote(cfg, sel({ qtyShort: 20, consulting: true }));
  assert.ok(q.lines.some((l) => l.key === "consulting" && !l.once));
});

test("Rundung wirkt auf Zeilen und die Summe ist die Summe der Zeilen", () => {
  const cfg = clone(seedConfig);
  cfg.settings.rounding = "half";
  const q = computeQuote(cfg, sel({ qtyShort: 7, effortShort: "medium", subtitles: "simple" }));
  for (const l of q.lines) assert.equal(l.sell * 2, Math.round(l.sell * 2));
  assert.equal(q.monthlySell, q.lines.filter((l) => !l.once).reduce((x, l) => x + l.sell, 0));
});

test("Videocall-Link erscheint erst ab der Preisgrenze", () => {
  const cfg = clone(seedConfig);
  cfg.settings.videoCall = { enabled: true, thresholdEur: 500, link: "https://example.com/termin" };
  const low = toPublicQuote(cfg, computeQuote(cfg, sel({ qtyShort: 10 })));
  const high = toPublicQuote(cfg, computeQuote(cfg, sel({ qtyShort: 100, effortShort: "complex" })));
  assert.equal(low.callLink, null);
  assert.equal(high.callLink, "https://example.com/termin");
});

test("Pro Video: Monatssumme geteilt durch Anzahl der Videos", () => {
  const pub = toPublicQuote(seedConfig, computeQuote(seedConfig, sel({ qtyShort: 20 })));
  assert.equal(pub.perVideo, Math.round(pub.monthly! / 20));
});

test("Normalisierung begrenzt Mengen und verwirft unbekannte Werte", () => {
  const n = normalizeSelection(seedConfig, {
    kinds: { short: true, long: "ja" },
    qtyShort: 99999,
    qtyLong: -5,
    longMinutes: 3,
    effortShort: "gibt-es-nicht",
    subtitles: "x",
    thumbnails: 50,
    types: ["social", "hack"],
    platforms: ["instagram", "myspace"],
    express: "true",
  });
  assert.equal(n.qtyShort, 100);
  assert.equal(n.qtyLong, 0);
  assert.equal(n.longMinutes, 5);
  assert.equal(n.kinds.long, false);
  assert.equal(n.effortShort, seedConfig.shortEffort[0].id);
  assert.equal(n.subtitles, "none");
  assert.equal(n.thumbnails, 3);
  assert.deepEqual(n.types, ["social"]);
  assert.deepEqual(n.platforms, ["instagram"]);
  assert.equal(n.express, false);
});

test("Abgeschaltete Optionen können nicht per Client erzwungen werden", () => {
  const cfg: Config = clone(seedConfig);
  cfg.addons.colorGrading.enabled = false;
  cfg.delivery.express.enabled = false;
  cfg.kinds.long.enabled = false;
  const n = normalizeSelection(cfg, { kinds: { short: true, long: true }, colorGrading: true, express: true });
  assert.equal(n.colorGrading, false);
  assert.equal(n.express, false);
  assert.equal(n.kinds.long, false);
});

test("Öffentliche Konfiguration enthält weder Einkauf noch Marge", () => {
  const pub = JSON.stringify(publicConfig(seedConfig));
  assert.ok(!/"cost"/.test(pub), "cost darf nicht ausgeliefert werden");
  assert.ok(!/marginPct/.test(pub), "marginPct darf nicht ausgeliefert werden");
  assert.ok(!/marginTable|marginReductionPts|minMarginPct|costPerPiece/.test(pub));
});

test("Öffentliches Angebot enthält weder Einkauf noch Marge", () => {
  const pub = JSON.stringify(toPublicQuote(seedConfig, computeQuote(seedConfig, sel({ qtyShort: 30 }))));
  assert.ok(!/cost|margin|profit/i.test(pub));
});
