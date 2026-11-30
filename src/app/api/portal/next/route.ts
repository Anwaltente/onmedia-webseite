import { setNextSelection } from "@/lib/customers";
import { getPublished } from "@/lib/config-store";
import { normalizeSelection } from "@/lib/pricing";
import { guardCustomer } from "@/lib/portal-auth";

export const dynamic = "force-dynamic";

/** Änderungswunsch für den Folgemonat speichern (selection) oder zurücknehmen (selection: null). */
export async function POST(req: Request) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  const body = await req.json().catch(() => ({}));
  const sel = body.selection === null ? null : normalizeSelection(await getPublished(), body.selection);
  if (sel && !sel.kinds.short && !sel.kinds.long) return Response.json({ error: "Bitte wähle mindestens Kurz- oder Langvideos." }, { status: 400 });
  const c = await setNextSelection(g.customer.id, sel);
  return c ? Response.json({ ok: true, nextFrom: c.nextFrom }) : Response.json({ error: "Kunde unbekannt." }, { status: 404 });
}
