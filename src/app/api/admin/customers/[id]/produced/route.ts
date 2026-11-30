import { guardAdmin } from "@/lib/auth";
import { addProduced, adminView } from "@/lib/customers";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** +1 oder -1 für ein fertig bearbeitetes Kurz- oder Langvideo in der laufenden Periode. Jede Änderung steht im Protokoll, ein Minus braucht einen Grund. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  if ((b.kind !== "short" && b.kind !== "long") || (b.delta !== 1 && b.delta !== -1)) return Response.json({ error: "Ungültige Angabe." }, { status: 400 });
  const reason = typeof b.reason === "string" ? b.reason.trim().slice(0, 200) : "";
  if (b.delta === -1 && !reason) return Response.json({ error: "Bitte nenne einen Grund für die Korrektur." }, { status: 400 });
  const c = await addProduced(id, b.kind, b.delta, typeof b.month === "string" ? b.month : undefined);
  if (!c) return Response.json({ error: "Kunde unbekannt." }, { status: 404 });
  await audit({ role: "admin", label: "Admin" }, `Zähler ${b.delta > 0 ? "plus" : "minus"} eins`, c.company || c.name, `${b.kind === "short" ? "Kurzvideo" : "Langvideo"}${reason ? `, Grund: ${reason}` : ""}`);
  return Response.json({ customer: adminView(c) });
}
