import { guardCustomer } from "@/lib/portal-auth";
import { customerMaySee, getDoc, signedDocUrl } from "@/lib/docs";

export const dynamic = "force-dynamic";

/** Gibt einen Download Link zurück, der 5 Minuten gilt. Nur für Dokumente, die dieser Kunde sehen darf. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  const { id } = await params;
  const d = await getDoc(id);
  if (!d || !customerMaySee(g.customer, d)) return Response.json({ error: "Dokument nicht gefunden." }, { status: 404 });
  return Response.json({ url: signedDocUrl(d.id, g.customer.id) });
}
