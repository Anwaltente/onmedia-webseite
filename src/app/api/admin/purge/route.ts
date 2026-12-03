import { guardAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/portal-settings";
import { purgeOldVideos } from "@/lib/videos";
import { audit, purgeAudit } from "@/lib/audit";
import { purgeAnalytics } from "@/lib/analytics";

export const dynamic = "force-dynamic";

/** Bereinigung nach der Aufbewahrungsfrist: fertige Einreichungen und alte Protokolleinträge löschen. */
export async function POST(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const months = (await getSettings()).retentionMonths;
  const videos = await purgeOldVideos(months);
  const entries = await purgeAudit(Math.max(months, 12));
  const stat = await purgeAnalytics(14);
  await audit({ role: "admin", label: "Admin" }, "Bereinigung", undefined, `${videos} Einreichungen, ${entries} Protokolleinträge, ${stat} Messdaten, Frist ${months} Monate`);
  return Response.json({ videos, entries, months, stat });
}
