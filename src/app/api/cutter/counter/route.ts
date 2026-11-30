import { guardCutter } from "@/lib/portal-auth";
import { bumpAsCutter } from "@/lib/videos";

export const dynamic = "force-dynamic";

/** Cutter: Zähler plus eins bei einem Kunden in seinem Bereich. */
export async function POST(req: Request) {
  const g = await guardCutter(req);
  if ("denied" in g) return g.denied;
  const b = await req.json().catch(() => ({}));
  if (b.kind !== "short" && b.kind !== "long") return Response.json({ error: "Ungültige Angabe." }, { status: 400 });
  const c = await bumpAsCutter(g.cutter, String(b.customerId ?? ""), b.kind);
  return c ? Response.json({ ok: true }) : Response.json({ error: "Kunde nicht gefunden." }, { status: 404 });
}
