import { test } from "node:test";
import assert from "node:assert/strict";

// Arbeitsspeicher statt Datei, damit der Test nichts auf die Platte schreibt.
process.env.VERCEL = "1";
delete process.env.DATABASE_URL;

import { addMonths, addProduced, adminSetPassword, canCancel, createCustomer, customerChangePassword, deleteCustomer, earliestCancel, getCustomer, nextPeriodStart, periodStart, listCustomers, requestCancel, submitChange, withdrawChange, updateCustomer, verifyLogin, view } from "./customers";
import { defaultSelection, seedConfig } from "./seed";

const sel = defaultSelection(seedConfig);
const make = (over: Record<string, unknown> = {}) => createCustomer({ name: "Anna Beispiel", company: "Beispiel GmbH", email: `a${Math.random().toString(36).slice(2)}@example.de`, password: "startpasswort", selection: sel, startDate: "2026-01-15", ...over });

test("Monate addieren und am Monatsende begrenzen", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-11-30", 3), "2027-02-28");
  assert.equal(addMonths("2026-01-15", 3), "2026-04-15");
  assert.equal(addMonths("2026-12-10", 1), "2027-01-10");
});

test("Vertragsperioden beginnen am Abschlusstag: Beginn 30.11. heißt Änderungen ab 30.12.", () => {
  assert.equal(periodStart("2026-11-30", "2026-11-30"), "2026-11-30");
  assert.equal(nextPeriodStart("2026-11-30", "2026-11-30"), "2026-12-30");
  assert.equal(nextPeriodStart("2026-11-30", "2026-12-15"), "2026-12-30");
  assert.equal(periodStart("2026-11-30", "2026-12-29"), "2026-11-30");
  assert.equal(periodStart("2026-11-30", "2026-12-30"), "2026-12-30");
  assert.equal(nextPeriodStart("2026-11-30", "2026-12-30"), "2027-01-30");
  // Monatsende: der Tag driftet nicht ab (31. bleibt 31., wo es ihn gibt)
  assert.equal(periodStart("2026-01-31", "2026-02-28"), "2026-02-28");
  assert.equal(nextPeriodStart("2026-01-31", "2026-02-28"), "2026-03-31");
  assert.equal(nextPeriodStart("2026-01-31", "2026-03-31"), "2026-04-30");
  // Vertrag hat noch nicht begonnen: die erste Periode zählt, die nächste beginnt einen Monat nach Start
  assert.equal(periodStart("2027-03-10", "2026-11-30"), "2027-03-10");
  assert.equal(nextPeriodStart("2027-03-10", "2026-11-30"), "2027-04-10");
});

test("Kündigung erst nach der Mindestlaufzeit möglich", () => {
  const c = { startDate: "2026-01-15", minTermMonths: 3, cancelRequestedOn: null };
  assert.equal(earliestCancel(c), "2026-04-15");
  assert.equal(canCancel(c, "2026-04-14"), false);
  assert.equal(canCancel(c, "2026-04-15"), true);
  assert.equal(canCancel({ ...c, cancelRequestedOn: "2026-05-01" }, "2026-06-01"), false, "nur einmal");
});

test("Anlegen, Login und einmaliger Passwortwechsel durch den Kunden", async () => {
  const r = await make({ email: "kunde@example.de" });
  assert.ok(r.ok);
  const id = (r as any).customer.id as string;
  assert.ok(await verifyLogin("KUNDE@example.de", "startpasswort"), "E-Mail ohne Groß- und Kleinschreibung");
  assert.equal(await verifyLogin("kunde@example.de", "falsch"), null);
  assert.equal(await verifyLogin("unbekannt@example.de", "startpasswort"), null);
  assert.equal((await customerChangePassword(id, "kurz")).ok, false, "mindestens 10 Zeichen");
  assert.equal((await customerChangePassword(id, "startpasswort")).ok, false, "muss anders sein");
  assert.equal((await customerChangePassword(id, "mein-eigenes-passwort")).ok, true);
  assert.ok(await verifyLogin("kunde@example.de", "mein-eigenes-passwort"));
  assert.equal(await verifyLogin("kunde@example.de", "startpasswort"), null);
  assert.equal((await customerChangePassword(id, "noch-ein-anderes-passwort")).ok, false, "danach nur noch der Admin");
  assert.equal((await adminSetPassword(id, "admin-setzt-neu")).ok, true);
  assert.equal((await getCustomer(id))!.mustChange, true, "nach Admin-Reset darf der Kunde wieder einmal wechseln");
  assert.equal((await customerChangePassword(id, "wieder-eigenes-passwort")).ok, true);
});

test("Pflichtangaben und doppelte E-Mail-Adressen werden abgelehnt", async () => {
  assert.equal((await make({ name: "" })).ok, false);
  assert.equal((await make({ email: "keine-mail" })).ok, false);
  assert.equal((await make({ password: "kurz" })).ok, false);
  assert.equal((await make({ startDate: "15.01.2026" })).ok, false);
  assert.ok((await make({ email: "doppelt@example.de" })).ok);
  assert.equal((await make({ email: "Doppelt@example.de" })).ok, false);
});

test("Produzierte Videos: +1 und -1, nie unter 0, je Monat getrennt", async () => {
  const c = (await make()) as any;
  const id = c.customer.id;
  const cur = await addProduced(id, "short", 1);
  assert.equal(cur!.produced[periodStart(c.customer.startDate)].short, 1, "ohne Angabe zählt es in der laufenden Vertragsperiode");
  await addProduced(id, "short", -1);
  await addProduced(id, "short", 1, "2026-11");
  await addProduced(id, "short", 1, "2026-11");
  await addProduced(id, "long", 1, "2026-11");
  await addProduced(id, "short", 1, "2026-12");
  let x = (await getCustomer(id))!;
  assert.deepEqual(x.produced["2026-11"], { short: 2, long: 1 });
  assert.deepEqual(x.produced["2026-12"], { short: 1, long: 0 });
  await addProduced(id, "long", -1, "2026-11");
  x = (await addProduced(id, "long", -1, "2026-11"))!;
  assert.equal(x.produced["2026-11"].long, 0);
  assert.equal(await addProduced(id, "short", 1, "kaputt"), null);
});

test("Suche findet Name, Firma, E-Mail und Notiz", async () => {
  await make({ name: "Zora Suchtest", company: "Quarkwerk", email: "zora@suche.de", notes: "Spezialfall Bergbahn" });
  for (const q of ["zora", "QUARK", "suche.de", "bergbahn"]) assert.ok((await listCustomers(q)).some((c) => c.email === "zora@suche.de"), q);
  assert.equal((await listCustomers("gibtesnicht123")).length, 0);
});

test("Änderungswunsch für den Folgemonat wird erst dann zum Paket", async () => {
  const c = (await make()) as any;
  const id = c.customer.id;
  const next = { ...sel, qtyShort: 40 };
  const set = await submitChange(id, next, 0);
  assert.ok(set.ok);
  assert.equal((set as any).customer.selection.qtyShort, sel.qtyShort, "laufender Monat bleibt");
  assert.equal((set as any).customer.nextFrom, nextPeriodStart(c.customer.startDate), "gilt ab dem nächsten Periodenbeginn, nicht ab dem Monatsersten");
  assert.equal((await withdrawChange(id))!.nextSelection, null);
});

test("Kündigung: zu früh abgelehnt, danach einmal möglich, Admin kann zurücknehmen", async () => {
  const early = (await make({ startDate: new Date().toISOString().slice(0, 10), minTermMonths: 3 })) as any;
  const r1 = await requestCancel(early.customer.id);
  assert.equal(r1.ok, false);
  const old = (await make({ startDate: "2020-01-01" })) as any;
  assert.equal((await requestCancel(old.customer.id)).ok, true);
  assert.equal((await requestCancel(old.customer.id)).ok, false);
  const back = await updateCustomer(old.customer.id, { cancelRequestedOn: "" });
  assert.ok(back.ok && (back as any).customer.cancelRequestedOn === null);
});

test("Die Kundenansicht enthält weder Passwort-Hash noch interne Notiz", async () => {
  const c = (await make({ notes: "intern" })) as any;
  const v = JSON.stringify(view(c.customer));
  assert.ok(!v.includes("passwordHash") && !v.includes("intern") && !v.includes("scrypt"));
  assert.equal(await deleteCustomer(c.customer.id), true);
  assert.equal(await getCustomer(c.customer.id), null);
});
