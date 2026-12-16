import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStats, cleanCampaigns, describeSelection, isBot, record, stats, visitorId } from "./analytics";
import { defaultSelection, seedConfig } from "./seed";

const camp = [{ slug: "insta-mai", name: "Instagram Mai", target: "/", note: "", created: "" }];
const now = new Date().toISOString();
const pv = (o: object) => ({ pid: "p", at: now, vid: "a", path: "/", ref: "", camp: "", src: "", med: "", dev: "Handy", country: "DE", dur: 0, scroll: 0, ...o });

test("Besucher-Hash ist stabil am Tag, anders an anderen Tagen und enthält die IP nicht", () => {
  const d = new Date("2026-12-03T10:00:00Z");
  const a = visitorId("1.2.3.4", "UA", d);
  assert.equal(a, visitorId("1.2.3.4", "UA", d));
  assert.notEqual(a, visitorId("1.2.3.4", "UA", new Date("2026-12-04T10:00:00Z")));
  assert.notEqual(a, visitorId("1.2.3.5", "UA", d));
  assert.ok(!a.includes("1.2.3.4"));
});

test("Bots werden erkannt", () => {
  assert.ok(isBot("Googlebot/2.1"));
  assert.ok(isBot(""));
  assert.ok(!isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1"));
});

test("Auswertung: Kampagne gewinnt, Dauer pro Sitzung, Konfigurator und Anfrage", () => {
  const rows = {
    pvs: [
      pv({ pid: "p1", vid: "a", dur: 30 }),
      pv({ pid: "p2", vid: "a", path: "/konfigurator", camp: "insta-mai", dur: 90 }),
      pv({ pid: "p3", vid: "b", ref: "google.com", dur: 5 }),
      pv({ pid: "p4", vid: "c", path: "/", dur: 40 }),
      pv({ pid: "p5", vid: "c", path: "/danke" }),
    ],
    evs: [{ id: 1, at: now, pid: "e1", vid: "c", type: "submit", label: "Individuelle Anfrage", path: "/individuelle-anfrage" } as any],
    confs: [{ cid: "c1", vid: "a", at: now, upd: now, camp: "", sel: defaultSelection(seedConfig) as any, step: "summary", steps: ["kinds", "quantity", "summary"], monthly: 400, submitted: false }],
  };
  const s = buildStats(rows, camp, 7);
  assert.equal(s.totals.sessions, 3);
  assert.equal(s.totals.pageviews, 5);
  assert.equal(s.totals.avgSeconds, Math.round((120 + 5 + 40) / 3));
  assert.equal(s.totals.bounceRate, 33);
  assert.equal(s.totals.confStarted, 1);
  assert.equal(s.totals.requests, 1);
  // Nur /danke ohne Absenden ist keine Anfrage
  const nur = buildStats({ ...rows, evs: [] }, camp, 7);
  assert.equal(nur.totals.requests, 0);
  const labels = s.channels.map((c) => c.label);
  assert.deepEqual(labels.sort(), ["Direkt", "Instagram Mai", "google.com"].sort());
  assert.equal(s.channels.find((c) => c.label === "Instagram Mai")!.confStarted, 1);
  assert.equal(s.conf.steps.find((x) => x.id === "kinds")!.count, 1);
  assert.equal(s.series.length, 7);
});

test("Konfiguration wird lesbar beschrieben", () => {
  const sel = { ...defaultSelection(seedConfig), express: true } as any;
  const d = describeSelection(sel);
  assert.ok(d.some((x) => x.startsWith("Kurzvideos")));
  assert.ok(d.some((x) => x.includes("Express")));
});

test("Kampagnen: Kürzel prüfen, Ziel nur auf der eigenen Seite", () => {
  assert.equal(typeof cleanCampaigns([{ slug: "A B" }]), "string");
  assert.equal(typeof cleanCampaigns([{ slug: "ab" }, { slug: "ab" }]), "string");
  const ok = cleanCampaigns([{ slug: "Insta-Mai", name: "X", target: "https://evil.example" }]);
  assert.ok(Array.isArray(ok));
  assert.equal(ok[0].slug, "insta-mai");
  assert.equal(ok[0].target, "/");
});

test("Aufnahme und Auswertung im Speicher (ohne Datenbank)", async () => {
  delete process.env.DATABASE_URL;
  await record({ t: "pv", pid: "abcdef12", path: "/", ref: "https://www.google.com/", q: "?c=insta-mai", w: 390 }, "v1", "de", "www.onmedia-edit.de");
  await record({ t: "leave", pid: "abcdef12", dur: 42, scroll: 80 }, "v1", "", "");
  await record({ t: "conf", cid: "cid12345", sel: { kinds: { short: true, long: false }, qtyShort: 8, effortShort: "medium" }, step: "quantity", steps: ["kinds", "quantity"], monthly: 350, q: "?c=insta-mai" }, "v1", "", "");
  await record({ t: "conf", cid: "cid12345", sel: {}, step: "summary", steps: ["summary"], monthly: 360, submitted: true }, "v1", "", "");
  await record({ t: "pv", pid: "bad", path: "x" }, "v1", "", "");
  const s = await stats(7);
  assert.equal(s.totals.pageviews, 1);
  assert.equal(s.totals.avgSeconds, 42);
  assert.equal(s.conf.recent[0].steps.sort().join(), "kinds,quantity,summary");
  assert.equal(s.conf.recent[0].submitted, true);
});

test("Roboter mit mehreren Klicks in derselben Sekunde werden getrennt ausgewiesen", () => {
  const at = "2026-12-03T15:23:10.100Z";
  const click = (id: number, vid: string, label: string) => ({ id, at, pid: "p1", vid, type: "click" as const, label, path: "/" });
  const rows = {
    pvs: [pv({ pid: "p1", vid: "bot", dur: 0 }), pv({ pid: "p2", vid: "human", dur: 20 })],
    evs: [click(1, "bot", "a"), click(2, "bot", "b"), click(3, "bot", "c"), click(4, "human", "a")],
    confs: [],
  };
  const s = buildStats(rows as any, camp, 7);
  assert.equal(s.totals.sessions, 1);
  assert.equal(s.totals.bots, 1);
  assert.equal(s.totals.botPageviews, 1);
  assert.equal(s.totals.active, 1);
});

test("Feinmessung: kfg wird als eigener Typ mit bis zu 700 Zeichen gespeichert und von den alten Zählern nicht gelesen", async () => {
  const { record, store } = await import("./analytics");
  await record({ t: "ev", pid: "kfgtest01", k: "kfg", label: "change|" + "x".repeat(900), path: "/konfigurator" }, "vkfg", "DE", "h");
  const r = (await store().range("1970-01-01T00:00:00.000Z")).evs.filter((e) => e.pid === "kfgtest01");
  assert.equal(r.length, 1);
  assert.equal(r[0].type, "kfg");
  assert.equal(r[0].label.length, 700);
});

test("Startseite: Sammelmeldung wird gespeichert, Trichter und Formularauswertung stimmen", async () => {
  await record({ t: "pv", pid: "nwpid0001", path: "/", ref: "", ua: "x" }, "vn1", "DE", "www.onmedia-edit.de");
  await record({ t: "batch", pid: "nwpid0001", k: "nw", path: "/", items: ["scroll|p=50|ms=900", "fld|f=mail|ms=2000|len=12|ch=1", "fabandon|last=mail|sec=20|filled=2", "dwell|last=pakete|pakete=14|faq=3", "unfug", 7] }, "vn1", "DE", "www.onmedia-edit.de");
  await record({ t: "ev", pid: "nwpid0001", k: "evt", path: "/", label: "cta_click|stelle=hero|paket=keins" }, "vn1", "DE", "www.onmedia-edit.de");
  const s = await stats(1);
  const n = s.neu;
  assert.equal(n.funnel[0].count >= 1, true);
  assert.equal(n.funnel[1].count >= 1, true);
  assert.equal(n.scroll.find((x) => x.label === "50 %")?.count, 1);
  assert.equal(n.form.fields[0].label, "mail");
  assert.equal(n.form.abandoned, 1);
  assert.equal(n.sections.find((x) => x.label === "pakete")?.avgSeconds, 14);
});
