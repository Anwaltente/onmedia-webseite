import { guardAdmin } from "@/lib/auth";
import { adminSetPassword, adminView, deleteCustomer, getCustomer, updateCustomer, type CustomerInput } from "@/lib/customers";
import { getPublished } from "@/lib/config-store";
import { normalizeSelection } from "@/lib/pricing";

export const dynamic = "force-dynamic";

const str = (v: unknown) => (typeof v === "string" ? v : undefined);

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  if (typeof b.password === "string") {
    const r = await adminSetPassword(id, b.password);
    if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  }
  const input: CustomerInput = {
    name: str(b.name), company: str(b.company), email: str(b.email), phone: str(b.phone), notes: str(b.notes),
    startDate: str(b.startDate), cancelRequestedOn: b.cancelRequestedOn === null ? "" : str(b.cancelRequestedOn),
    minTermMonths: Number.isInteger(b.minTermMonths) ? b.minTermMonths : undefined,
    selection: b.selection ? normalizeSelection(await getPublished(), b.selection) : undefined,
  };
  const r = await updateCustomer(id, input);
  return r.ok ? Response.json({ customer: adminView(r.customer) }) : Response.json({ error: r.error }, { status: 400 });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  if (!(await getCustomer(id))) return Response.json({ error: "Kunde unbekannt." }, { status: 404 });
  await deleteCustomer(id);
  return Response.json({ ok: true });
}
