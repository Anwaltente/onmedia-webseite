import assert from "node:assert/strict";
import test from "node:test";
import { KONFIGURATOR as K } from "./konfigurator.config";
import { computeV2, defaultSelV2, effortMinutes, lookOf, normalizeV2, optionDeltas } from "./pricing-v2";

const sel = (o: object = {}) => normalizeV2({ ...defaultSelV2(), ...o });
const price = (o: object = {}) => computeV2(sel(o)).internal.monthlySell;

test("V2: Voreinstellung ist 98 Euro, 10 einfache Kurzvideos 140 Euro", () => {
  assert.equal(price(), 98);
  assert.equal(price({ qtyShort: 10 }), 140);
  assert.equal(effortMinutes(sel()).level, "simple");
});

test("V2: 7 Kurzvideos plus 1 Langvideo ergibt 158 Euro", () => {
  assert.equal(price({ art: "both", qtyLong: 1 }), 158);
});

test("V2: Satz ist 1 Euro je Minute, Look wird aus den Schaltern abgeleitet", () => {
  assert.equal(K.satzProMinute, 1);
  assert.equal(lookOf([]), "clean");
  assert.equal(lookOf(["music", "tone_clean", "sub_anim"]), "social");
  assert.equal(lookOf(["music"]), "mix");
});

test("V2: Stufe aus Minuten, Mindestpreis, Schalter ohne Aufpreis-Doppelwahl bei Untertiteln", () => {
  assert.equal(effortMinutes(sel({ material: "clips" })).level, "simple"); // 18 Minuten, Schwelle 26
  assert.equal(effortMinutes(sel({ material: "interview", options: ["story_cut", "sounddesign"] })).level, "medium"); // 47 Minuten
  assert.equal(computeV2(sel({ qtyShort: 6 })).internal.belowMin, true);
  assert.deepEqual(sel({ options: ["sub_std", "sub_anim"] }).options, ["sub_std"]);
  assert.deepEqual(sel({ options: ["gibtsnicht"] }).options, []);
});

test("V2: Aufpreis je Schalter ist positiv und stimmt mit dem Gesamtpreis überein", () => {
  const d = optionDeltas(sel());
  assert.ok(d.music > 0);
  assert.equal(price({ options: ["music"] }) - price(), d.music);
});

test("V2: Kunde sieht in den Posten nie Minuten oder Stufen", () => {
  const q = computeV2(sel({ art: "both", options: ["sub_anim", "music"] })).pub;
  assert.ok(!/einfach|mittel|aufwendig|Minuten je Video|Stufe/i.test(JSON.stringify(q.lines.map((l) => l.detail ?? ""))));
});

test("Öffentlicher Katalog enthält weder Minuten noch Einkauf noch Marge", async () => {
  const { publicCatalog } = await import("./konfigurator.public");
  const s = JSON.stringify(publicCatalog());
  for (const w of ["minutes", "cost", "marginPct", "fixed", "effort"]) assert.ok(!s.includes(`"${w}"`), w);
});
