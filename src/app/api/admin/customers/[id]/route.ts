import { guardAdmin } from "@/lib/auth";
import { adminSetPassword, adminView, deleteCustomer, getCustomer, updateCustomer, type CustomerInput } from "@/lib/customers";
import { getPublished } from "@/lib/config-store";
import { normalizeSelection } from "@/lib/pricing";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const str = (v: unknown) => (typeof v === "string" ? v : undefined);
const bool = (v: unknown) => (typeof v === "boolean" ? v : undefined);

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const before = await getCustomer(id);
  if (typeof b.password === "string") {
    const r = await adminSetPassword(id, b.password);
    if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
    await audit({ role: "admin", label: "Admin" }, "Passwort gesetzt", before?.company || before?.name);
  }
  const input: CustomerInput = {
    name: str(b.name), company: str(b.company), email: str(b.email), phone: str(b.phone), notes: str(b.notes),
    startDate: str(b.startDate), cancelRequestedOn: b.cancelRequestedOn === null ? "" : str(b.cancelRequestedOn),
    minTermMonths: Number.isInteger(b.minTermMonths) ? b.minTermMonths : undefined,
    billing: b.billing === "bedarf" || b.billing === "monat" ? b.billing : undefined,
    selection: b.selection ? normalizeSelection(await getPublished(), b.selection) : undefined,
    submission: bool(b.submission), queueLimit: Number.isInteger(b.queueLimit) ? b.queueLimit : undefined, allowExpress: bool(b.allowExpress),
    emailOnDone: bool(b.emailOnDone), autoApplyChanges: bool(b.autoApplyChanges), tiles: b.tiles && typeof b.tiles === "object" ? b.tiles : undefined,
    docsGrant: b.docsGrant && typeof b.docsGrant === "object" ? b.docsGrant : undefined,
  };
  const r = await updateCustomer(id, input);
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  const changed = Object.keys(b).filter((k) => k !== "password").join(", ");
  if (changed) await audit({ role: "admin", label: "Admin" }, "Kunde geändert", r.customer.company || r.customer.name, changed);
  return Response.json({ customer: adminView(r.customer) });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const c = await getCustomer(id);
  if (!c) return Response.json({ error: "Kunde unbekannt." }, { status: 404 });
  await deleteCustomer(id);
  await audit({ role: "admin", label: "Admin" }, "Kunde gelöscht", c.company || c.name, "mit allen Einreichungen und Vorlagen");
  return Response.json({ ok: true });
}
