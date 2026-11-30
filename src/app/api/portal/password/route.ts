import { customerChangePassword } from "@/lib/customers";
import { guardCustomer } from "@/lib/portal-auth";

export const dynamic = "force-dynamic";

/** Der Kunde ändert sein Startpasswort einmal selbst. Danach lehnt customerChangePassword jede Änderung ab. */
export async function POST(req: Request) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  const body = await req.json().catch(() => ({}));
  const r = await customerChangePassword(g.customer.id, typeof body.password === "string" ? body.password : "");
  return r.ok ? Response.json({ ok: true }) : Response.json({ error: r.error }, { status: 400 });
}
