import { updateAccount } from "@/lib/customers";
import { guardCustomer } from "@/lib/portal-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  const b = await req.json().catch(() => ({}));
  const c = await updateAccount(g.customer.id, { company: typeof b.company === "string" ? b.company : undefined, notifyEmail: typeof b.notifyEmail === "boolean" ? b.notifyEmail : undefined });
  return c ? Response.json({ ok: true }) : Response.json({ error: "Konto nicht gefunden." }, { status: 404 });
}
