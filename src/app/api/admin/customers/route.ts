import { guardAdmin } from "@/lib/auth";
import { adminView, createCustomer, listCustomers, today } from "@/lib/customers";
import { getPublished } from "@/lib/config-store";
import { defaultSelection } from "@/lib/seed";
import { normalizeSelection } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return Response.json({ customers: (await listCustomers(q)).map(adminView), today: today() });
}

export async function POST(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const b = await req.json().catch(() => ({}));
  const cfg = await getPublished();
  const r = await createCustomer({
    name: String(b.name ?? ""), company: String(b.company ?? ""), email: String(b.email ?? ""), phone: String(b.phone ?? ""),
    startDate: typeof b.startDate === "string" && b.startDate ? b.startDate : today(),
    minTermMonths: Number.isInteger(b.minTermMonths) ? b.minTermMonths : cfg.settings.minTerm.months,
    billing: b.billing === "bedarf" ? "bedarf" : "monat",
    notes: String(b.notes ?? ""), password: String(b.password ?? ""),
    selection: normalizeSelection(cfg, b.selection ?? defaultSelection(cfg)),
  });
  return r.ok ? Response.json({ customer: adminView(r.customer) }) : Response.json({ error: r.error }, { status: 400 });
}
