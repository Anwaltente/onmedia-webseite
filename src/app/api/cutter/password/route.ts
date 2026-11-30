import { guardCutter } from "@/lib/portal-auth";
import { cutterSetOwnPassword } from "@/lib/cutters";

export const dynamic = "force-dynamic";

/** Der Cutter ersetzt sein Startpasswort einmal selbst. Danach nur noch über den Admin oder einen Einmal Link. */
export async function POST(req: Request) {
  const g = await guardCutter(req);
  if ("denied" in g) return g.denied;
  if (!g.cutter.mustChange) return Response.json({ error: "Das Passwort kann nur noch der Admin ändern." }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  const r = await cutterSetOwnPassword(g.cutter.id, typeof b.password === "string" ? b.password : "");
  return r.ok ? Response.json({ ok: true }) : Response.json({ error: r.error }, { status: 400 });
}
