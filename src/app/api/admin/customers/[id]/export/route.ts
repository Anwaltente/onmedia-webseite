import { guardAdmin } from "@/lib/auth";
import { exportCustomer } from "@/lib/customers";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Auskunft: alle gespeicherten Daten eines Kunden als JSON Datei. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const data = await exportCustomer(id);
  if (!data) return Response.json({ error: "Kunde unbekannt." }, { status: 404 });
  await audit({ role: "admin", label: "Admin" }, "Kundendaten exportiert", data.customer.company || data.customer.name);
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="kunde-${id}.json"` } });
}
