import { guardAdmin } from "@/lib/auth";
import { adminView, decideChange, listCustomers } from "@/lib/customers";
import { getPublished } from "@/lib/config-store";
import { computeQuote, normalizeSelection, toPublicQuote } from "@/lib/pricing";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Alle Änderungswünsche (offen zuerst) mit altem und neuem Richtwert. */
export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const cfg = await getPublished();
  const price = (s: any) => toPublicQuote(cfg, computeQuote(cfg, normalizeSelection(cfg, s))).monthly;
  const rows = (await listCustomers()).filter((c) => c.changeRequest).map((c) => ({ customer: adminView(c), request: c.changeRequest!, nowPrice: price(c.selection), newPrice: price(c.changeRequest!.selection) }));
  rows.sort((a, b) => (a.request.status === "pending" ? 0 : 1) - (b.request.status === "pending" ? 0 : 1) || b.request.createdAt.localeCompare(a.request.createdAt));
  return Response.json({ changes: rows });
}

export async function POST(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const b = await req.json().catch(() => ({}));
  if (b.decision !== "approve" && b.decision !== "reject") return Response.json({ error: "Ungültige Angabe." }, { status: 400 });
  const cfg = await getPublished();
  const c = await decideChange(String(b.id ?? ""), b.decision, { selection: b.selection ? normalizeSelection(cfg, b.selection) : undefined, note: typeof b.note === "string" ? b.note : undefined });
  if (!c) return Response.json({ error: "Kein Änderungswunsch gefunden." }, { status: 404 });
  await audit({ role: "admin", label: "Admin" }, b.decision === "approve" ? "Änderungswunsch angenommen" : "Änderungswunsch abgelehnt", c.company || c.name, b.selection ? "mit angepasstem Paket" : undefined);
  return Response.json({ ok: true });
}
