import { guardAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { DEFAULT_PRICES, PRICE_LABELS } from "@/lib/konfigurator.config";
import { applyOverride, cleanOverride, loadOverride, saveOverride } from "@/lib/konfigurator.store";

export const dynamic = "force-dynamic";

const view = (o: Awaited<ReturnType<typeof loadOverride>>) => ({ prices: applyOverride(o).prices, defaults: DEFAULT_PRICES, labels: PRICE_LABELS, changed: Object.keys(o.prices ?? {}).length > 0 });

export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  return Response.json(view(await loadOverride()));
}

export async function PUT(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const b = await req.json().catch(() => ({}));
  const o = b?.reset === true ? {} : cleanOverride(b);
  if (typeof o === "string") return Response.json({ error: o }, { status: 400 });
  await saveOverride(o);
  await audit({ role: "admin", label: "Admin" }, "Konfigurator V3 gespeichert", undefined, b?.reset ? "zurückgesetzt" : `${Object.keys(o.prices ?? {}).length} geänderte Preise`);
  return Response.json(view(o));
}
