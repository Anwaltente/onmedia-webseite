import { guardAdmin } from "@/lib/auth";
import { getSettings, saveSettings } from "@/lib/portal-settings";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  return Response.json({ settings: await getSettings() });
}
export async function PUT(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const settings = await saveSettings(await req.json().catch(() => ({})));
  await audit({ role: "admin", label: "Admin" }, "Portal Einstellungen geändert");
  return Response.json({ settings });
}
