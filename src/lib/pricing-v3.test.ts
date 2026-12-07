import assert from "node:assert/strict";
import test from "node:test";
import { choiceDeltas, choiceUnits, computeV3, defaultSelV3, normalizeV3 } from "./pricing-v3";
import { cleanOverride } from "./konfigurator.store";
import { KONFIGURATOR } from "./konfigurator.config";

const SHORT = ["instagram"];
const LONG = ["youtube"];
const sel = (o: object = {}) => normalizeV3({ ...defaultSelV3(), ...o });
const price = (o: object = {}) => computeV3(sel(o)).internal.monthlySell;

test("V3 Beispiele aus der Spezifikation: Kurz und Lang", () => {
  assert.equal(price({ platforms: SHORT, qtyShort: 7 }), 98);
  assert.equal(price({ platforms: SHORT, qtyShort: 10 }), 140);
  assert.equal(price({ platforms: SHORT, qtyShort: 20 }), 280);
  assert.equal(price({ platforms: SHORT, qtyShort: 30 }), 399); // 420 minus 21
  assert.equal(price({ platforms: [...SHORT, ...LONG], qtyShort: 7, qtyLong: 1, longMinutes: 10 }), 148);
  assert.equal(price({ platforms: LONG, qtyLong: 5, longMinutes: 10 }), 250);
});

test("V3 Langvideo Grundpreis: 14 plus 4 je Minute ab der zweiten", () => {
  const base = (m: number) => computeV3(sel({ platforms: LONG, qtyLong: 1, longMinutes: m })).internal.lines.find((l) => l.key === "edit-long")!.sell;
  assert.equal(base(10), 50);
  assert.equal(base(30), 130);
  assert.equal(base(60), 250);
});

test("V3 Optionen und Express", () => {
  assert.equal(price({ platforms: SHORT, qtyShort: 7, subs: "anim" }), 154);
  assert.equal(price({ platforms: SHORT, qtyShort: 10, express: true }), 196);
  assert.equal(price({ platforms: SHORT, qtyShort: 7, consulting: true }), 173);
  // Kein Mindestpreis: auch 5 Videos haben einen Preis
  assert.equal(computeV3(sel({ platforms: SHORT, qtyShort: 5 })).internal.belowMin, false);
  assert.ok(computeV3(sel({ platforms: SHORT, qtyShort: 5 })).pub.monthly! > 0);
});

test("V3 Beispiel: 10 Kurz, mehrere Aufnahmen, Untertitel, Color, Veröffentlichung = 425 (Ton entfällt)", () => {
  assert.equal(price({ platforms: SHORT, qtyShort: 10, multi: true, subs: "std", color: true, publish: true }), 425);
});

test("V3 Mengenrabatt: halb auf Optionen", () => {
  assert.equal(price({ platforms: SHORT, qtyShort: 30, subs: "anim" }), 633);
});

test("V3 Langvideo 30 Min mit mehreren Aufnahmen = 160 (ohne Ton)", () => {
  assert.equal(price({ platforms: LONG, qtyLong: 1, longMinutes: 30, multi: true }), 160);
});

test("V3 Erster Monat 10 Prozent, Onboarding gestaffelt", () => {
  const r = computeV3(sel({ platforms: SHORT, qtyShort: 7 }));
  assert.equal(r.pub.firstMonth?.monthly, 88);
  assert.equal(r.internal.onceSell, 50);
  assert.equal(computeV3(sel({ platforms: SHORT, qtyShort: 30, subs: "anim" })).internal.onceSell, 100); // 633
  assert.equal(computeV3(sel({ platforms: SHORT, qtyShort: 100, subs: "anim" })).internal.onceSell, 150);
});

test("V3 Regeln: Erzählschnitt braucht mehrere Aufnahmen, Untertitel nur Kurz, Thumbnails nur Lang, White Label ohne Preisänderung", () => {
  assert.equal(sel({ platforms: SHORT, effect: "story" }).effect, "calm");
  assert.equal(sel({ platforms: SHORT, multi: true, effect: "story" }).effect, "story");
  assert.equal(sel({ platforms: LONG, subs: "std" }).subs, "none");
  assert.equal(sel({ platforms: SHORT, thumbs: 2 }).thumbs, 0);
  assert.equal(sel({ platforms: LONG, thumbs: 2 }).thumbs, 2);
  assert.equal(price({ platforms: SHORT, white: true }), price({ platforms: SHORT }));
  assert.equal(computeV3(sel({ platforms: [] })).internal.empty, true);
});

test("V3 Aufpreise je Auswahl und Admin-Prüfung", () => {
  const d = choiceDeltas(sel({ platforms: SHORT, qtyShort: 10 }));
  assert.equal(d["subs:anim"], 80);
  assert.equal(d.express, 56);
  assert.equal(typeof cleanOverride({ prices: { shortBase: "15" } }), "object");
  assert.equal(typeof cleanOverride({ prices: { shortBase: "-1" } }), "string");
});

test("V3 Preis je Video je Auswahl", () => {
  const u = choiceUnits(sel({ platforms: [...SHORT, ...LONG], qtyShort: 7, qtyLong: 1, longMinutes: 10 }));
  assert.deepEqual(u["effect:dynamic"], { short: 6, long: 21 });
  assert.deepEqual(u.express, { short: 5.6, long: 20 });
  assert.deepEqual(u.publish, { short: 12.5, long: 12.5 });
  assert.deepEqual(u["subs:anim"], { short: 8, long: 0 });
  assert.equal(u["thumb:2"].long, 16);
});

test("Nach Bedarf: 20 Prozent Aufschlag, kein Mengenrabatt, Monatsmenge unverändert", () => {
  const m = (o: object = {}) => computeV3(sel({ platforms: SHORT, qtyShort: 7, ...o }));
  assert.equal(m().internal.monthlySell, 98); // Monatsmenge wie vorher
  assert.equal(m({ billing: "bedarf" }).internal.monthlySell, 118); // 98 mal 1,2 gerundet
  assert.equal(m({ billing: "bedarf" }).pub.perVideo, 17); // 16,86 auf ganze Euro gerundet
  assert.equal(m().pub.perVideo, 14); // Standard: 98 Euro, 14 Euro pro Video
  assert.equal(m({ billing: "bedarf" }).pub.billing, "bedarf");
  // Kein Mengenrabatt: 30 Videos kosten genau 30 mal 14 mal 1,2 gerundet, ohne die 5 Prozent
  assert.equal(m({ billing: "bedarf", qtyShort: 30 }).internal.monthlySell, 504);
  assert.equal(m({ billing: "bedarf", qtyShort: 30 }).pub.volumeDiscountPct, 0);
  assert.equal(m({ qtyShort: 30 }).internal.monthlySell, 399);
  // Auch unter 98 Euro wird ein Preis je Video gezeigt, kein Mindestpreis
  assert.notEqual(m({ billing: "bedarf", qtyShort: 3 }).pub.perVideo, null);
  assert.ok(m({ qtyShort: 3 }).pub.monthly! > 0);
});

test("Nach Bedarf: Kurz und Lang getrennt, Beratung ohne Aufschlag, kein Startrabatt, Einrichtung nach Schätzung", () => {
  const b = computeV3(sel({ billing: "bedarf", platforms: [...SHORT, ...LONG], qtyShort: 7, qtyLong: 1, consulting: true }));
  assert.equal(b.pub.perShort, 17);
  assert.equal(b.pub.perLong, 60); // 50 mal 1,2
  assert.equal(b.internal.lines.find((l) => l.key === "consulting"), undefined); // Monatliche Beratung gibt es nur bei Monatsmenge
  const mm = computeV3(sel({ platforms: [...SHORT, ...LONG], qtyShort: 7, qtyLong: 1, consulting: true }));
  assert.equal(mm.internal.lines.find((l) => l.key === "consulting")!.sell, 75); // Pauschale ohne Aufschlag
  assert.equal(mm.pub.perShort, 14); // Pauschale zählt nicht in den Preis pro Video
  assert.equal(mm.pub.perLong, 50); // Standard-Langvideo: 14 plus 9 Minuten mal 4
  assert.equal(b.pub.firstMonth, null); // kein Erstmonatsrabatt bei Nach Bedarf
  const small = computeV3(sel({ billing: "bedarf", platforms: SHORT, qtyShort: 7 }));
  assert.equal(small.pub.once.find((l) => l.key === "onboarding")!.amount, 50); // Beispielmonat unter 500
  const big = computeV3(sel({ billing: "bedarf", platforms: SHORT, qtyShort: 50 }));
  assert.equal(big.pub.once.find((l) => l.key === "onboarding")!.amount, 100); // 840 Euro
});

test("Nach Bedarf: Admin-Felder wirken, ungültige Abrechnung fällt auf Monatsmenge", () => {
  assert.equal(normalizeV3({ billing: "quatsch" }).billing, "monat");
  const cfg = KONFIGURATOR;
  const hoch = { ...cfg, prices: { ...cfg.prices, bedarfMarkupPct: 50 } };
  assert.equal(computeV3(normalizeV3({ billing: "bedarf", platforms: SHORT, qtyShort: 7 }, hoch), hoch).internal.monthlySell, 147);
  assert.deepEqual(cleanOverride({ prices: { bedarfMarkupPct: "30", bedarfMinBilling: "100" } }), { prices: { bedarfMarkupPct: 30 } });
});
