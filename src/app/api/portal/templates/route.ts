import { guardCustomer } from "@/lib/portal-auth";
import { deleteTemplate, listTemplates, saveTemplate } from "@/lib/videos";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  return Response.json({ templates: await listTemplates(g.customer.id) });
}
export async function POST(req: Request) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  const b = await req.json().catch(() => ({}));
  const t = await saveTemplate(g.customer.id, String(b.name ?? ""), b.fields ?? {});
  return t ? Response.json({ template: t }) : Response.json({ error: "Bitte gib der Vorlage einen Namen (höchstens 30 Vorlagen)." }, { status: 400 });
}
export async function DELETE(req: Request) {
  const g = await guardCustomer(req);
  if ("denied" in g) return g.denied;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  return (await deleteTemplate(g.customer.id, id)) ? Response.json({ ok: true }) : Response.json({ error: "Vorlage nicht gefunden." }, { status: 404 });
}
