import { test } from "node:test";
import assert from "node:assert/strict";
import { N, fieldName, flattenTexts, groupOf, mergeTexts } from "./new-texts";

test("Texte der Startseite: Änderungen gelten, leere und unbekannte werden ignoriert", () => {
  const m = mergeTexts({ h1: "Neu", "faq.items.0.a": "Antwort neu", "pk.biz.cards.0.price": "  ", "gibt.es.nicht": "x", "pk.biz.cards.0.id": "hack" });
  assert.equal(m.h1, "Neu");
  assert.equal(m.faq.items[0].a, "Antwort neu");
  assert.equal(m.pk.biz.cards[0].price, N.pk.biz.cards[0].price);
  assert.equal(m.pk.biz.cards[0].id, N.pk.biz.cards[0].id, "technische id bleibt unverändert");
  assert.notEqual(N.h1, "Neu", "Standardtext im Code bleibt unberührt");
});

test("Admin-Liste: jeder Text hat eine Gruppe und einen Namen, ids fehlen", () => {
  const f = flattenTexts();
  assert.ok(f.length > 100);
  assert.ok(f.every(([k]) => !k.split(".").includes("id")));
  assert.ok(f.every(([k]) => groupOf(k) !== "Sonstiges"), f.filter(([k]) => groupOf(k) === "Sonstiges").map(([k]) => k).join(", "));
  assert.equal(fieldName("faq.items.2.q"), "3. Frage");
});

test("Texte der Startseite enthalten keine Gedankenstriche und kein Wort KI", () => {
  for (const [k, v] of flattenTexts()) {
    assert.ok(!/[–—]/.test(v), `${k}: Gedankenstrich`);
    assert.ok(!/\bKI\b/.test(v), `${k}: KI`);
  }
});
