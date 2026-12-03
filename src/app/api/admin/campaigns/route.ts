import { guardAdmin } from "@/lib/auth";
import { cleanCampaigns, listCampaigns, saveCampaigns } from "@/lib/analytics";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  return Response.json({ campaigns: await listCampaigns() });
}

export async function PUT(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const b = await req.json().catch(() => ({}));
  const list = cleanCampaigns(b.campaigns);
  if (typeof list === "string") return Response.json({ error: list }, { status: 400 });
  await saveCampaigns(list);
  await audit({ role: "admin", label: "Admin" }, "Werbelinks gespeichert", undefined, `${list.length} Links`);
  return Response.json({ campaigns: list });
}
