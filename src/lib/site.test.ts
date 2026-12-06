import { test } from "node:test";
import assert from "node:assert/strict";
import { publicSite, seedSite } from "./site";
import { seedConfig } from "./seed";
import { publicConfig } from "./sanitize";

const base = () => ({ site: structuredClone(seedSite), settings: seedConfig.settings });

test("Platzhalter werden aus den zentralen Lieferzeiten gefüllt, keiner bleibt stehen", () => {
  const out = JSON.stringify(publicSite(base()));
  // {name}, {date}, {amount}, {used}, {limit}, {hours} und {n} füllt der Kundenbereich erst beim Anzeigen mit echten Werten.
  assert.ok(!/\{\w+\}/.test(out.replace(/\{(name|date|amount|used|limit|hours|n|einfachN|bedarfMin|bedarfMax|einrichtungAb|sum)\}/g, "")), "unaufgelöster Platzhalter");
  assert.ok(out.includes("24 Stunden"));
});

test("Kundenstimme erscheint nur mit Freigabe und Haken", () => {
  const b = base();
  const t = { id: "t", quote: "Gut", name: "A", role: "", company: "", photo: "", approvedBy: "", approvedOn: "", published: true };
  b.site.testimonials = [t];
  assert.equal(publicSite(b).testimonials.length, 0);
  b.site.testimonials = [{ ...t, approvedBy: "A", approvedOn: "2026-01-01" }];
  assert.equal(publicSite(b).testimonials.length, 1);
  b.site.testimonials = [{ ...t, approvedBy: "A", approvedOn: "2026-01-01", published: false }];
  assert.equal(publicSite(b).testimonials.length, 0);
});

test("Kennzahlen nur eingeblendet und mit Wert; Banner nur im Zeitraum", () => {
  const b = base();
  b.site.stats = [{ id: "a", label: "x", value: "", asOf: "", enabled: true }, { id: "b", label: "y", value: "9", asOf: "", enabled: false }, { id: "c", label: "z", value: "3", asOf: "", enabled: true }];
  assert.deepEqual(publicSite(b).stats.map((s) => s.id), ["c"]);
  b.site.promos.banner = { enabled: true, text: "Hi", linkLabel: "", linkUrl: "", start: "2026-12-01", end: "2026-12-31" };
  assert.equal(publicSite(b, new Date("2026-11-30")).promos.banner.enabled, false);
  assert.equal(publicSite(b, new Date("2026-12-31T20:00:00")).promos.banner.enabled, true);
});

test("Anonymisierte Referenz verrät den Kunden nicht; unveröffentlichte fehlen", () => {
  const b = base();
  b.site.references = b.site.references.map((r, i) => ({ ...r, anonymous: i === 0, published: i < 2 }));
  const out = publicSite(b).references;
  assert.equal(out.length, 2);
  assert.equal(out[0].client, "");
});

test("Öffentlich nirgends alte Flatrate Preise, keine Einkaufswerte", () => {
  const pub = JSON.stringify({ s: publicSite(base()), c: publicConfig(seedConfig) });
  for (const old of ["399", "699", "1.399", "—", "–"]) assert.ok(!pub.includes(old), `gefunden: ${old}`);
  assert.ok(!/"cost"|marginPct/.test(pub));
});

test("Beschriftungen: jede steht im Seed, Platzhalter werden gefüllt", async () => {
  const { LABEL_DEFS, publicSite, seedSite } = await import("./site");
  const { seedConfig } = await import("./seed");
  for (const [k] of LABEL_DEFS) assert.ok(typeof seedSite.labels[k] === "string", k);
  assert.equal(publicSite(seedConfig).labels.heroChip2, "Entwurf nach 48 h");
});

test("Instagram: Link aus Handle, nur https, unveröffentlichte Kanäle bleiben unsichtbar", async () => {
  const { instagramUrl } = await import("./site");
  assert.equal(instagramUrl({ url: "", handle: "@onmedia.edit" }), "https://www.instagram.com/onmedia.edit/");
  assert.equal(instagramUrl({ url: "https://www.instagram.com/x/", handle: "" }), "https://www.instagram.com/x/");
  assert.equal(instagramUrl({ url: "javascript:alert(1)", handle: "" }), "");
  assert.equal(instagramUrl({ url: "", handle: "böse handle" }), "");
  const c = JSON.parse(JSON.stringify(seedConfig));
  c.site.instagram[0].published = false;
  assert.equal(publicSite(c).instagram.length, c.site.instagram.length - 1);
});
