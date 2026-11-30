import { guardAdmin } from "@/lib/auth";
import { addProduced, adminView } from "@/lib/customers";

export const dynamic = "force-dynamic";

/** +1 oder -1 für ein fertig bearbeitetes Kurz- oder Langvideo im laufenden Monat (oder im angegebenen Monat). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  if ((b.kind !== "short" && b.kind !== "long") || (b.delta !== 1 && b.delta !== -1)) return Response.json({ error: "Ungültige Angabe." }, { status: 400 });
  const c = await addProduced(id, b.kind, b.delta, typeof b.month === "string" ? b.month : undefined);
  return c ? Response.json({ customer: adminView(c) }) : Response.json({ error: "Kunde unbekannt." }, { status: 404 });
}
