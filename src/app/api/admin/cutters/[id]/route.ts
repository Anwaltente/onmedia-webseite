import { guardAdmin } from "@/lib/auth";
import { cutterView, deleteCutter, getCutter, updateCutter } from "@/lib/cutters";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const r = await updateCutter(id, {
    name: typeof b.name === "string" ? b.name : undefined, email: typeof b.email === "string" ? b.email : undefined,
    blocked: typeof b.blocked === "boolean" ? b.blocked : undefined, allCustomers: typeof b.allCustomers === "boolean" ? b.allCustomers : undefined,
    customerIds: Array.isArray(b.customerIds) ? b.customerIds : undefined, notify: typeof b.notify === "boolean" ? b.notify : undefined,
    password: typeof b.password === "string" ? b.password : undefined,
  });
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  await audit({ role: "admin", label: "Admin" }, "Cutter geändert", r.cutter.name, Object.keys(b).filter((k) => k !== "password").join(", "));
  return Response.json({ cutter: cutterView(r.cutter) });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const c = await getCutter(id);
  if (!c) return Response.json({ error: "Cutter unbekannt." }, { status: 404 });
  await deleteCutter(id);
  await audit({ role: "admin", label: "Admin" }, "Cutter gelöscht", c.name);
  return Response.json({ ok: true });
}
