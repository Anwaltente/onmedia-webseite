import assert from "node:assert/strict";
import test from "node:test";
import { KONFIGURATOR } from "./konfigurator.config";
import { requestMailText, sendCustomerMail } from "./mail";
import { computeV3, normalizeV3 } from "./pricing-v3";
import { configSummary, personalReason } from "./summary";

const r = (o: object) => computeV3(normalizeV3({ platforms: ["instagram"], qtyShort: 7, ...o }));

test("Persönliches Angebot: über 1.000 Euro, ab 20 Videos oder White Label, Schwellen aus der Config", () => {
  const c = KONFIGURATOR.personalOffer;
  const sel = (o: object) => normalizeV3({ platforms: ["instagram"], qtyShort: 7, ...o });
  assert.equal(personalReason(sel({}), r({}).pub, c), null);
  assert.equal(personalReason(sel({ white: true }), r({}).pub, c), "whiteLabel");
  assert.equal(personalReason(sel({ qtyShort: 20 }), r({ qtyShort: 20 }).pub, c), "menge");
  assert.equal(personalReason(sel({ qtyShort: 19 }), r({ qtyShort: 19 }).pub, c), null);
  assert.equal(personalReason(sel({ qtyShort: 60, subs: "anim" }), r({ qtyShort: 60, subs: "anim" }).pub, c), "preis");
});

test("Zusammenfassung für WhatsApp: höchstens 5 Zeilen mit Videos, Extras, Preis pro Video, Modus", () => {
  const sel = normalizeV3({ platforms: ["instagram", "youtube"], qtyShort: 7, qtyLong: 1, billing: "bedarf", subs: "std" });
  const lines = configSummary(sel, computeV3(sel).pub, { instagram: "Instagram", youtube: "YouTube" });
  assert.ok(lines.length <= 4);
  assert.match(lines[0], /7 Kurzvideos und 1 Langvideos/);
  assert.match(lines[2], /pro Kurzvideo.*pro Langvideo/);
  assert.match(lines[3], /Nach Bedarf/);
});

test("Mails: Kunde bekommt genau eine Mail mit Konfiguration, WhatsApp, Cal.com und Impressum-Adresse; Mail an uns nennt Modus, Probevideo und Adresse", async () => {
  process.env.RESEND_API_KEY = "x"; process.env.MAIL_FROM = "von@example.test";
  const sent: any[] = [];
  const f = globalThis.fetch;
  globalThis.fetch = (async (_u: any, o: any) => { sent.push(JSON.parse(o.body)); return { ok: true } as Response; }) as typeof fetch;
  try {
    const sel = normalizeV3({ platforms: ["instagram"], qtyShort: 7 });
    const q = computeV3(sel);
    const req: any = { id: "1", kind: "konfigurator", createdAt: "2026-12-07T10:00:00Z", status: "neu", trial: true, consentAt: "", quote: q.internal, contact: { name: "Ohne Namen", company: "", email: "kunde@example.test", phone: "", message: "" }, v2: { sel, white: false, quelle: "utm_source=x", profil: "", save: true, billing: "monat", perVideo: 14 } };
    const res = await sendCustomerMail(req, { lines: configSummary(sel, q.pub), contactEmail: "info@example.test", whatsapp: "https://wa.me/1", cal: "https://cal.com/x" });
    assert.equal(res.sent, true);
    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0].to, ["kunde@example.test"]);
    for (const part of ["7 Kurzvideos", "Preis pro Video: 14 Euro", "Monatsmenge", "https://wa.me/1", "https://cal.com/x", "info@example.test", "Probevideo"]) assert.ok(sent[0].text.includes(part), part);
    const own = requestMailText(req);
    for (const part of ["Probevideo gewünscht: JA", "kunde@example.test", "Monatsmenge", "Preis pro Video: 14 Euro", "utm_source=x"]) assert.ok(own.includes(part), part);
  } finally { globalThis.fetch = f; }
});
