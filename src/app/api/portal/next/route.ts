import { submitChange, withdrawChange } from "@/lib/customers";
import { getPublished } from "@/lib/config-store";
import { normalizeSelection } from "@/lib/pricing";
import { getSettings } from "@/lib/portal-settings";
import { guardCustomer } from "@/lib/portal-auth";
import { audit } from "@/lib/audit";
import { mails, sendMail } from "@/lib/notify";

export const dynamic = "force-dynamic";

/** Änderungswunsch für den nächsten Vertragsmonat speichern, oder mit selection: null zurücknehmen. */
export async function POST(req: Request) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  const c = g.customer;
  const body = await req.json().catch(() => ({}));
  const who = { role: "customer" as const, label: c.company || c.name };
  if (c.billing === "bedarf") return Response.json({ error: "Bei Abrechnung nach Bedarf gibt es keine Monatsmenge, die du ändern musst." }, { status: 400 });
  if (body.selection === null) {
    await withdrawChange(c.id);
    await audit(who, "Änderungswunsch zurückgenommen");
    return Response.json({ ok: true });
  }
  const sel = normalizeSelection(await getPublished(), body.selection);
  if (!sel.kinds.short && !sel.kinds.long) return Response.json({ error: "Bitte wähle mindestens Kurz- oder Langvideos." }, { status: 400 });
  const r = await submitChange(c.id, sel, (await getSettings()).changeDeadlineDays);
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  const cr = r.customer.changeRequest!;
  await audit(who, "Änderungswunsch", undefined, `${cr.status === "pending" ? "wartet auf Freigabe" : "übernommen"}, gilt ab ${cr.validFrom}`);
  if (cr.status === "pending") { const m = mails.changeRequest(who.label); await sendMail({ to: process.env.MAIL_TO ?? "", ...m }); }
  return Response.json({ ok: true, status: cr.status, validFrom: cr.validFrom, late: r.late });
}
