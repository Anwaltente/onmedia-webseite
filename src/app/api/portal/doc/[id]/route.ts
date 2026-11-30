import { currentCustomer } from "@/lib/portal-auth";
import { customerMaySee, getDoc, readDocFile, verifyDocSignature } from "@/lib/docs";

export const dynamic = "force-dynamic";

/** Der eigentliche Download. Braucht Anmeldung, gültige Signatur (an Kunde und Dokument gebunden) und die Freigabe. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await currentCustomer();
  const { id } = await params;
  const u = new URL(req.url);
  const d = await getDoc(id);
  if (!c || !d || !verifyDocSignature(id, c.id, u.searchParams.get("exp"), u.searchParams.get("sig")) || !customerMaySee(c, d)) return new Response("Nicht gefunden", { status: 404 });
  const file = await readDocFile(id);
  if (!file) return new Response("Nicht gefunden", { status: 404 });
  return new Response(new Uint8Array(file), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${d.fileName}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
