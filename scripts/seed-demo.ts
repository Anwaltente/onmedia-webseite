/**
 * Beispieldaten für die lokale Entwicklung: zwei Kunden, ein Cutter, zwei PDFs. Alles ist als Beispiel benannt.
 * Aufruf: npm run seed-demo   (läuft nur ohne DATABASE_URL, also nie gegen die echte Datenbank)
 * Zugänge: a@beispiel.test, b@beispiel.test, cutter@beispiel.test, Passwort für alle: Beispiel-Passwort-2026
 */
import { createCustomer, customerChangePassword, updateCustomer } from "../src/lib/customers";
import { createCutter, cutterSetOwnPassword } from "../src/lib/cutters";
import { defaultSelection, seedConfig } from "../src/lib/seed";
import { saveDoc } from "../src/lib/docs";

async function main() {
  if (process.env.DATABASE_URL) throw new Error("Abgebrochen: DATABASE_URL ist gesetzt. Die Beispieldaten gehören nicht in die echte Datenbank.");
  const PW = "Beispiel-Passwort-2026";
  const sel = { ...defaultSelection(seedConfig), kinds: { short: true, long: true }, qtyShort: 12, qtyLong: 2, subtitles: "simple", thumbShort: true };
  for (const [name, company, email] of [["Anna Beispiel", "Beispiel Alpha GmbH", "a@beispiel.test"], ["Ben Beispiel", "Beispiel Beta AG", "b@beispiel.test"]]) {
    const r = await createCustomer({ name, company, email, password: PW + "-start", selection: sel as any, startDate: new Date().toISOString().slice(0, 10) });
    if (!r.ok) { console.log(email, r.error); continue; }
    await customerChangePassword(r.customer.id, PW);
    await updateCustomer(r.customer.id, { submission: true });
  }
  const c = await createCutter({ name: "Beispiel Cutter", email: "cutter@beispiel.test", password: PW + "-start" });
  if (c.ok) await cutterSetOwnPassword(c.cutter.id, PW); else console.log(c.error);
  const pdf = Buffer.from("%PDF-1.4\n% Beispieldokument\n");
  await saveDoc({ title: "Onboarding (Beispiel)", description: "Beispieldokument für alle Kunden", scope: "all", fileName: "onboarding.pdf", data: pdf });
  await saveDoc({ title: "Erweitertes Onboarding (Beispiel)", description: "Nur bei gebuchtem erweiterten Onboarding", scope: "onboardingExtended", fileName: "erweitert.pdf", data: pdf });
  console.log("Beispieldaten angelegt. Passwort für alle Zugänge:", PW);
}
main();
