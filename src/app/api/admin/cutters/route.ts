import { guardAdmin } from "@/lib/auth";
import { createCutter, cutterView, listCutters } from "@/lib/cutters";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  return Response.json({ cutters: (await listCutters()).map(cutterView) });
}

export async function POST(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const b = await req.json().catch(() => ({}));
  const r = await createCutter({ name: String(b.name ?? ""), email: String(b.email ?? ""), password: String(b.password ?? ""), allCustomers: b.allCustomers !== false, customerIds: Array.isArray(b.customerIds) ? b.customerIds : [] });
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  await audit({ role: "admin", label: "Admin" }, "Cutter angelegt", r.cutter.name);
  return Response.json({ cutter: cutterView(r.cutter) });
}
