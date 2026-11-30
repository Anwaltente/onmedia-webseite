import { test } from "node:test";
import assert from "node:assert/strict";

// Arbeitsspeicher statt Datei, damit der Test nichts auf die Platte schreibt.
process.env.VERCEL = "1";
delete process.env.DATABASE_URL;

import { addDays } from "./contract-dates";
import { createCustomer, decideChange, getCustomer, nextPeriodStart, periodAfterNext, periodStart, submitChange, today, updateCustomer, withdrawChange, type Customer } from "./customers";
import { bumpAsCutter, deleteTemplate, getVideo, listTemplates, listVideos, queueInfo, saveTemplate, submitVideo, updateVideo, type Actor } from "./videos";
import { createCutter, cutterSees, updateCutter, verifyCutterLogin, type Cutter } from "./cutters";
import { DEFAULT_SETTINGS, checkHttps, checkLink, type PortalSettings } from "./portal-settings";
import { addBusinessDays, earliestDelivery } from "./delivery";
import { customerMaySee, saveDoc, signedDocUrl, verifyDocSignature, deleteDoc, docsFor } from "./docs";
import { createResetToken, consumeResetToken, peekResetToken } from "./tokens";
import { defaultSelection, seedConfig } from "./seed";
import { audit, listAudit } from "./audit";

const terms = seedConfig.site.terms;
const settings: PortalSettings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
const sel = { ...defaultSelection(seedConfig), kinds: { short: true, long: true }, qtyShort: 10, qtyLong: 2, subtitles: "simple" };
let n = 0;
async function customer(over: Record<string, unknown> = {}, flags: Partial<Customer> = {}): Promise<Customer> {
  const r = await createCustomer({ name: "Kunde", company: `Firma ${++n}`, email: `k${n}-${Math.random().toString(36).slice(2)}@example.de`, password: "startpasswort", selection: sel as any, startDate: "2020-01-15", ...over });
  assert.ok(r.ok);
  const c = (r as any).customer as Customer;
  await updateCustomer(c.id, { submission: true, ...flags } as any);
  return (await getCustomer(c.id))!;
}
async function cutter(over: Partial<{ allCustomers: boolean; customerIds: string[] }> = {}): Promise<Cutter> {
  const r = await createCutter({ name: `Cutter ${++n}`, email: `c${n}-${Math.random().toString(36).slice(2)}@example.de`, password: "startpasswort", ...over });
  assert.ok(r.ok);
  return (r as any).cutter;
}
const valid = (over: Record<string, unknown> = {}) => ({ title: "Reel Herbst", rawUrl: "https://www.dropbox.com/s/abc/roh", briefing: "Locker, mit Musik, Logo am Ende.", ...over });
const submit = async (c: Customer, over: Record<string, unknown> = {}) => submitVideo(c, valid(over), settings, terms);
const ok = async (c: Customer, over: Record<string, unknown> = {}) => { const r = await submit(c, over); assert.ok(r.ok, (r as any).error); return (r as any).video as { id: string; customerId: string; status: string };  };
const asCustomer = (customer: Customer): Actor => ({ role: "customer", customer });
const asCutter = (cutter: Cutter): Actor => ({ role: "cutter", cutter });
const admin: Actor = { role: "admin" };

test("Einreichung: Pflichtfelder, https, nur freigegebene Anbieter, Skriptlinks abgelehnt", async () => {
  const c = await customer();
  assert.equal((await submit(c, { title: "" })).ok, false);
  assert.equal((await submit(c, { briefing: "kurz" })).ok, false);
  assert.equal((await submit(c, { rawUrl: "http://dropbox.com/x" })).ok, false, "nur https");
  assert.equal((await submit(c, { rawUrl: "javascript:alert(1)" })).ok, false);
  assert.equal((await submit(c, { rawUrl: "https://boese-seite.example/roh" })).ok, false, "Anbieter nicht in der Liste");
  assert.equal((await submit(c, { rawUrl: "https://user:pw@dropbox.com/x" })).ok, false, "keine Zugangsdaten im Link");
  assert.equal((await submit(c, { rawUrl: "https://evil.com/dropbox.com" })).ok, false, "Anbieter nur im Hostnamen");
  assert.equal((await submit(c, { rawUrl: "https://notdropbox.com/x" })).ok, false, "ähnlicher Hostname");
  assert.equal((await submit(c, { refs: ["http://x.de"] })).ok, false);
  assert.equal((await submit(c, { refs: ["a", "b", "c", "d", "e", "f"].map((x) => `https://${x}.example`) })).ok, false, "höchstens 5 Referenzen");
  assert.equal((await submit(c, { wishDate: "2001-01-01" })).ok, false, "Wunschtermin in der Vergangenheit");
  assert.equal((await submit(c, { targetMinutes: 999 })).ok, false);
  const good = await submit(c, { rawUrl: "https://sub.wetransfer.com/downloads/abc", refs: ["https://youtu.be/xyz"], format: "short", platform: "reel" });
  assert.ok(good.ok);
  assert.equal((good as any).video.provider, "WeTransfer");
});

test("Einreichung: Pflichtfelder aus den Einstellungen, gebuchte Zusätze, Express nur freigegeben", async () => {
  const c = await customer();
  const strict: PortalSettings = { ...settings, required: { ...settings.required, format: true, wishDate: true } };
  assert.equal((await submitVideo(c, valid(), strict, terms)).ok, false);
  assert.ok((await submitVideo(c, valid({ format: "long", wishDate: addDays(today(), 30) }), strict, terms)).ok);
  assert.equal((await submit(c, { extras: ["animation"] })).ok, false, "Animation ist nicht gebucht");
  assert.ok((await submit(c, { extras: ["subtitles"] })).ok, "Untertitel sind gebucht");
  assert.equal((await submit(c, { express: true })).ok, false, "Express nicht freigeschaltet");
  const e = await customer({}, { allowExpress: true });
  const r = await submit(e, { express: true, format: "short" });
  assert.ok(r.ok);
});

test("Einreichung nur mit Schalter, Warteschlange hat ein Limit je Kunde", async () => {
  const off = await customer({}, { submission: false });
  assert.equal((await submit(off)).ok, false);
  const c = await customer({}, { queueLimit: 2 });
  await ok(c); await ok(c);
  const third = await submit(c);
  assert.equal(third.ok, false);
  assert.match((third as any).error, /belegt/);
  const q = await queueInfo((await getCustomer(c.id))!);
  assert.deepEqual([q.used, q.limit, q.free], [2, 2, false]);
});

test("Kunde A sieht und ändert nie Daten von Kunde B", async () => {
  const a = await customer(), b = await customer();
  const va = await ok(a), vb = await ok(b);
  const seenA = (await listVideos(asCustomer(a))).map((v) => v.id);
  assert.ok(seenA.includes(va.id) && !seenA.includes(vb.id));
  assert.ok(!(await listVideos(asCustomer(a), { customerId: b.id })).length, "auch nicht mit Filter auf den anderen Kunden");
  const r = await updateVideo(asCustomer(a), vb.id, { status: "done", downloadUrl: "https://x.de/y", format: "short" });
  assert.equal(r.ok, false);
  assert.equal((await getVideo(vb.id))!.status, "queue");
  assert.equal((await updateVideo(asCustomer(a), va.id, { cutterNote: "hallo" })).ok, false, "Kunden bearbeiten nichts");
});

test("Cutter sehen nur ihren Bereich und von Kunden nur den Firmennamen", async () => {
  const a = await customer(), b = await customer();
  const va = await ok(a), vb = await ok(b);
  const all = await cutter();
  const only = await cutter({ allCustomers: false, customerIds: [a.id] });
  const idsAll = (await listVideos(asCutter(all))).map((v) => v.id);
  assert.ok(idsAll.includes(va.id) && idsAll.includes(vb.id));
  const idsOnly = (await listVideos(asCutter(only))).map((v) => v.id);
  assert.ok(idsOnly.includes(va.id) && !idsOnly.includes(vb.id));
  assert.equal((await updateVideo(asCutter(only), vb.id, { status: "progress" })).ok, false, "fremder Bereich");
  assert.equal((await updateVideo(asCutter(only), va.id, { status: "progress" })).ok, true);
  const json = JSON.stringify(await listVideos(asCutter(all)));
  assert.ok(!json.includes(a.email) && !json.includes("startpasswort") && !json.includes("passwordHash"), "keine Kontaktdaten und keine Hashes");
  assert.equal(cutterSees({ allCustomers: false, customerIds: [], blocked: false }, a.id), false);
  assert.equal(cutterSees({ allCustomers: true, customerIds: [], blocked: true }, a.id), false, "gesperrt sieht nichts");
  assert.equal(await bumpAsCutter(only, b.id, "short"), null, "Zähler nur im eigenen Bereich");
  assert.ok(await bumpAsCutter(only, a.id, "short"));
});

test("Status: Fertig nur mit Link und Format, zählt genau einmal, auch nach erneutem Öffnen", async () => {
  const c = await customer();
  const v = await ok(c, { format: "" });
  const cu = await cutter();
  assert.equal((await updateVideo(asCutter(cu), v.id, { status: "done" })).ok, false, "ohne Link");
  assert.equal((await updateVideo(asCutter(cu), v.id, { status: "done", downloadUrl: "https://x.de/fertig" })).ok, false, "ohne Format");
  assert.equal((await updateVideo(asCutter(cu), v.id, { status: "done", downloadUrl: "javascript:x", format: "short" })).ok, false, "kein Skriptlink");
  const done = await updateVideo(asCutter(cu), v.id, { status: "done", downloadUrl: "https://x.de/fertig", format: "short" });
  assert.ok(done.ok && done.becameDone);
  const key = periodStart(c.startDate);
  assert.equal((await getCustomer(c.id))!.produced[key].short, 1);
  await updateVideo(asCutter(cu), v.id, { status: "progress" });
  const again = await updateVideo(asCutter(cu), v.id, { status: "done" });
  assert.ok(again.ok && !again.becameDone);
  assert.equal((await getCustomer(c.id))!.produced[key].short, 1, "keine doppelte Zählung");
  await bumpAsCutter(cu, c.id, "short").catch(() => null);
});

test("Der Kunde sieht den Download Link erst, wenn das Video fertig ist, und die Rückfrage deutlich", async () => {
  const c = await customer();
  const v = await ok(c, { format: "short" });
  const cu = await cutter();
  await updateVideo(asCutter(cu), v.id, { downloadUrl: "https://x.de/vorab", flag: "Es fehlt die Szene am Strand." });
  let mine = (await listVideos(asCustomer(c)))[0];
  assert.equal(mine.downloadUrl, "", "noch nicht fertig");
  assert.equal(mine.flag?.text, "Es fehlt die Szene am Strand.");
  await updateVideo(asCutter(cu), v.id, { status: "done" });
  mine = (await listVideos(asCustomer(c)))[0];
  assert.equal(mine.downloadUrl, "https://x.de/vorab");
  assert.equal(mine.flag, null, "Rückfrage ist mit Fertig erledigt");
});

test("Cutter sperren und entsperren, Login nur ohne Sperre", async () => {
  const cu = await cutter();
  assert.ok(await verifyCutterLogin(cu.email, "startpasswort"));
  await updateCutter(cu.id, { blocked: true });
  assert.equal(await verifyCutterLogin(cu.email, "startpasswort"), null);
  await updateCutter(cu.id, { blocked: false });
  assert.ok(await verifyCutterLogin(cu.email, "startpasswort"));
  assert.equal(await verifyCutterLogin(cu.email, "falsch"), null);
});

test("Liefertermin aus den zentralen Zeiten: Werktage, Express nur Kurzvideos, Langvideos je 10 Minuten", () => {
  assert.equal(addBusinessDays("2026-11-27", 1), "2026-11-30", "Freitag plus ein Werktag ist Montag");
  assert.equal(addBusinessDays("2026-11-30", 2), "2026-12-02");
  assert.equal(earliestDelivery(terms, { format: "short" }, "2026-11-30"), "2026-12-02", "48 Stunden gleich 2 Werktage");
  assert.equal(earliestDelivery(terms, { format: "short", express: true }, "2026-11-30"), "2026-12-01", "24 Stunden gleich 1 Werktag");
  assert.equal(earliestDelivery(terms, { format: "long", minutes: 25 }, "2026-11-30"), "2026-12-08", "3 Blöcke mal 2 Werktage");
  assert.equal(earliestDelivery(terms, { format: "long", minutes: 25, express: true }, "2026-11-30"), "2026-12-08", "Express gilt nicht für Langvideos");
});

test("Dokumente: nur PDF, Version ersetzt die Datei, Sichtbarkeit nach Buchung und Handfreigabe", async () => {
  const pdf = Buffer.from("%PDF-1.4\n% test\n");
  assert.equal((await saveDoc({ title: "X", description: "", scope: "all", data: Buffer.from("kein pdf hier") })).ok, false);
  assert.equal((await saveDoc({ title: "X", description: "", scope: "all" })).ok, false, "ohne Datei");
  const r = await saveDoc({ title: "Onboarding", description: "", scope: "all", fileName: "a.pdf", data: pdf });
  assert.ok(r.ok);
  const doc = (r as any).doc;
  assert.equal(doc.version, 1);
  const v2 = await saveDoc({ id: doc.id, title: "Onboarding", description: "neu", scope: "all", fileName: "a.pdf", data: pdf });
  assert.equal((v2 as any).doc.version, 2);
  const ext = (await saveDoc({ title: "Erweitert", description: "", scope: "onboardingExtended", data: pdf })) as any;
  const plain = await customer(), booked = await customer({ selection: { ...sel, onboardingExtended: true } });
  assert.ok(customerMaySee(plain, doc) && !customerMaySee(plain, ext.doc), "Standard ja, erweitert nein");
  assert.ok(customerMaySee(booked, ext.doc), "gebucht: automatisch");
  assert.ok(customerMaySee({ ...plain, docsGrant: { [ext.doc.id]: true } }, ext.doc), "von Hand freigegeben");
  assert.ok(!customerMaySee({ ...booked, docsGrant: { [ext.doc.id]: false } }, ext.doc), "von Hand gesperrt");
  assert.ok(!customerMaySee({ ...plain, tiles: { ...plain.tiles, documents: false } }, doc), "Bereich ausgeblendet");
  assert.ok((await docsFor(plain)).some((d) => d.id === doc.id));
  assert.equal(await deleteDoc(doc.id), true);
});

test("Signierte Download Links: an Kunde und Dokument gebunden, laufen ab, nicht fälschbar", () => {
  const url = new URL(signedDocUrl("abcdef123456", "kunde1", 300), "http://x");
  const exp = url.searchParams.get("exp"), sig = url.searchParams.get("sig");
  assert.ok(verifyDocSignature("abcdef123456", "kunde1", exp, sig));
  assert.ok(!verifyDocSignature("abcdef123456", "kunde2", exp, sig), "anderer Kunde");
  assert.ok(!verifyDocSignature("fedcba654321", "kunde1", exp, sig), "anderes Dokument");
  assert.ok(!verifyDocSignature("abcdef123456", "kunde1", String(Number(exp) + 1000), sig), "Ablaufzeit verlängert");
  assert.ok(!verifyDocSignature("abcdef123456", "kunde1", exp, "x" + sig!.slice(1)), "Signatur verändert");
  const old = new URL(signedDocUrl("abcdef123456", "kunde1", -10), "http://x");
  assert.ok(!verifyDocSignature("abcdef123456", "kunde1", old.searchParams.get("exp"), old.searchParams.get("sig")), "abgelaufen");
});

test("Änderungswunsch: automatisch oder nach Freigabe, Stichtag verschiebt auf den übernächsten Vertragsmonat", async () => {
  const auto = await customer({ startDate: "2020-01-15" });
  const wish = { ...sel, qtyShort: 30 };
  const r = await submitChange(auto.id, wish as any, 0);
  assert.ok(r.ok);
  assert.equal((r as any).customer.changeRequest.status, "approved");
  assert.equal((r as any).customer.nextFrom, nextPeriodStart("2020-01-15"));
  assert.equal((r as any).late, false);
  // Stichtag längst vorbei: gilt erst ab dem übernächsten Vertragsmonat
  const late = await submitChange(auto.id, wish as any, 28);
  const l = late as any;
  assert.ok(l.ok);
  if (today() > addDays(nextPeriodStart("2020-01-15"), -28)) { assert.equal(l.late, true); assert.equal(l.customer.changeRequest.validFrom, periodAfterNext("2020-01-15")); }
  await updateCustomer(auto.id, { autoApplyChanges: false });
  const pend = await customer({}, { autoApplyChanges: false });
  const p = await submitChange(pend.id, wish as any, 0);
  assert.equal((p as any).customer.changeRequest.status, "pending");
  assert.equal((p as any).customer.nextSelection, null, "erst nach Freigabe");
  const approved = await decideChange(pend.id, "approve", { selection: { ...wish, qtyShort: 25 } as any });
  assert.equal(approved!.changeRequest!.status, "approved");
  assert.equal(approved!.nextSelection!.qtyShort, 25, "angepasst übernommen");
  const rej = await customer({}, { autoApplyChanges: false });
  await submitChange(rej.id, wish as any, 0);
  const d = await decideChange(rej.id, "reject", { note: "Nicht möglich" });
  assert.equal(d!.changeRequest!.status, "rejected");
  assert.equal(d!.nextSelection, null);
  assert.equal((await withdrawChange(pend.id))!.changeRequest, null);
  const noCfg = await customer({}, { tiles: { overview: true, board: true, documents: true, config: false } });
  assert.equal((await submitChange(noCfg.id, wish as any, 0)).ok, false, "Anpassung ist ausgeblendet");
});

test("Einmal Links zum Passwort setzen: nur einmal, mit Ablauf", async () => {
  const t = await createResetToken("customer", "abc");
  assert.equal((await peekResetToken(t))!.role, "customer");
  assert.ok(await consumeResetToken(t));
  assert.equal(await consumeResetToken(t), null, "nur einmal");
  assert.equal(await peekResetToken("erfunden"), null);
  const expired = await createResetToken("cutter", "x", -1);
  assert.equal(await peekResetToken(expired), null, "abgelaufen");
});

test("Vorlagen: je Kunde getrennt, löschen nur die eigenen", async () => {
  const a = await customer(), b = await customer();
  const t = await saveTemplate(a.id, "Reel Standard", { briefing: "Locker.", format: "short" });
  assert.ok(t);
  assert.equal((await listTemplates(b.id)).length, 0);
  assert.equal(await deleteTemplate(b.id, t!.id), false, "fremde Vorlage");
  assert.equal(await deleteTemplate(a.id, t!.id), true);
  assert.equal(await saveTemplate(a.id, "  ", {}), null);
});

test("Links prüfen und Protokoll", async () => {
  assert.equal(checkLink("https://drive.google.com/x", DEFAULT_SETTINGS.providers).ok, true);
  assert.equal(checkHttps("ftp://x").ok, false);
  await audit({ role: "admin", label: "Admin" }, "Test", "Ziel", "Detail");
  assert.ok((await listAudit()).some((e) => e.action === "Test" && e.actor === "Admin"));
});
