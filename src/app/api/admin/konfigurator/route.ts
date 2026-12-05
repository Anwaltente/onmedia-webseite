import { guardAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { applyOverride, cleanOverride, loadOverride, saveOverride } from "@/lib/konfigurator.store";

export const dynamic = "force-dynamic";

const view = (o: Awaited<ReturnType<typeof loadOverride>>) => {
  const c = applyOverride(o);
  return { options: c.options, groups: c.groups, minMonthly: c.minMonthly, setupFee: c.setupFee, onboardingExtendedFee: c.onboardingExtendedFee, levelThresholds: c.levelThresholds, changed: Object.keys(o).length > 0 };
};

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
  await audit({ role: "admin", label: "Admin" }, "Konfigurator V2 gespeichert", undefined, b?.reset ? "zurückgesetzt" : `${o.options?.length ?? 0} Optionen`);
  return Response.json(view(o));
}
