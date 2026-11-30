import { test } from "node:test";
import assert from "node:assert/strict";

// Arbeitsspeicher statt Datei, damit der Test nichts auf die Platte schreibt.
process.env.VERCEL = "1";
delete process.env.DATABASE_URL;

import { getDraft, getHistory, getPublished, publish, restore, saveDraft, validateConfig } from "./config-store";
import { listRequests, parseContact, saveRequest, setStatus, toCsv } from "./requests";
import { seedConfig } from "./seed";

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

test("Ohne gespeicherte Konfiguration gilt der Seed", async () => {
  assert.deepEqual(await getPublished(), seedConfig);
});

test("Entwurf bleibt privat, Veröffentlichen macht ihn live und legt Versionen an", async () => {
  const c = clone(seedConfig);
  c.settings.minMonthly.value = 250;
  await saveDraft(c);
  assert.equal((await getPublished()).settings.minMonthly.value, 100, "Besucher sehen den Entwurf nicht");
  assert.equal((await getDraft()).settings.minMonthly.value, 250);
  const v1 = await publish(c);
  assert.equal(v1.version, 1);
  assert.equal((await getPublished()).settings.minMonthly.value, 250);

  const c2 = clone(c);
  c2.settings.minMonthly.value = 300;
  assert.equal((await publish(c2)).version, 2);
  const back = await restore(1);
  assert.equal(back!.version, 3, "Zurücksetzen erzeugt eine neue Version");
  assert.equal((await getPublished()).settings.minMonthly.value, 250);
  assert.equal((await getHistory()).length, 3);
  assert.equal(await restore(99), null);
});

test("Ältere gespeicherte Konfiguration wird mit Seed Feldern ergänzt", async () => {
  const old: any = clone(seedConfig);
  delete old.settings.videoCall;
  await saveDraft(old);
  assert.equal((await getDraft()).settings.videoCall.enabled, false);
});

test("Validierung lehnt kaputte Konfigurationen ab", () => {
  const bad = (mut: (c: any) => void) => {
    const c: any = clone(seedConfig);
    mut(c);
    return validateConfig(c).ok;
  };
  assert.equal(validateConfig(clone(seedConfig)).ok, true);
  assert.equal(bad((c) => (c.marginTable = [])), false);
  assert.equal(bad((c) => (c.marginTable[0].marginPct = 100)), false);
  assert.equal(bad((c) => (c.shortEffort[0].cost = -1)), false);
  assert.equal(bad((c) => c.shortEffort.forEach((l: any) => (l.enabled = false))), false);
  assert.equal(bad((c) => (c.shortEffort[1].id = c.shortEffort[0].id)), false);
  assert.equal(bad((c) => (c.steps.find((s: any) => s.id === "summary").enabled = false)), false);
  assert.equal(validateConfig(null).ok, false);
});

test("Anfragen: speichern, Status ändern, CSV ohne Formel Einschleusung", async () => {
  const p = parseContact({ name: "=HYPERLINK(\"x\")", company: "Bäckerei", email: "a@b.de", phone: "", message: "Hallo; Welt", consent: true });
  assert.ok(p.ok);
  const r = await saveRequest({ kind: "individuell", contact: (p as any).contact, consentAt: new Date().toISOString() });
  assert.equal(r.status, "neu");
  assert.equal((await listRequests()).length, 1);
  assert.equal(await setStatus(r.id, "angenommen"), true);
  assert.equal(await setStatus(r.id, "quatsch" as any), false);
  assert.equal(await setStatus("gibts-nicht", "neu"), false);
  assert.equal((await listRequests())[0].status, "angenommen");
  const csv = toCsv(await listRequests());
  assert.ok(csv.startsWith("﻿"));
  assert.ok(csv.includes(`"'=HYPERLINK`), "Zeile beginnt nicht mit =");
  assert.ok(csv.includes('"Hallo; Welt"'));
});

test("Kontaktdaten: Name, Mail und Einwilligung sind Pflicht", () => {
  assert.equal(parseContact({ name: "", email: "a@b.de", consent: true }).ok, false);
  assert.equal(parseContact({ name: "A", email: "keine-mail", consent: true }).ok, false);
  assert.equal(parseContact({ name: "A", email: "a@b.de", consent: false }).ok, false);
  assert.equal(parseContact({ name: "A", email: "a@b.de", consent: true }).ok, true);
});

import { publicConfig } from "./sanitize";
import { makeT } from "./text";

test("Beschriftungen: öffentlich sichtbar, ohne Kosten und Margen", () => {
  const pub = JSON.stringify(publicConfig(seedConfig));
  assert.ok(pub.includes("navNext"));
  assert.ok(!pub.includes("marginTable"));
  assert.ok(!pub.includes('"cost"'));
});

test("Beschriftungen: Platzhalter werden ersetzt", () => {
  const t = makeT({ a: "{count} Stück, {level}" });
  assert.equal(t("a", { count: 3, level: "Standard" }), "3 Stück, Standard");
  assert.equal(t("fehlt"), "fehlt");
});
