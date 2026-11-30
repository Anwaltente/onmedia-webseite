import { guardAdmin } from "@/lib/auth";
import { listVideos, type VideoStatus } from "@/lib/videos";
import { listCutters, cutterSees } from "@/lib/cutters";
import { listCustomers } from "@/lib/customers";

export const dynamic = "force-dynamic";

/** Gesamtboard über alle Kunden. Filter: Kunde, Cutter (dessen Bereich) und Status. */
export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const q = new URL(req.url).searchParams;
  const status = q.get("status");
  let videos = await listVideos({ role: "admin" }, { customerId: q.get("customerId") || undefined, status: ["queue", "progress", "done"].includes(status ?? "") ? (status as VideoStatus) : undefined });
  const cutterId = q.get("cutterId");
  if (cutterId) {
    const cu = (await listCutters()).find((c) => c.id === cutterId);
    videos = cu ? videos.filter((v) => cutterSees(cu, v.customerId)) : [];
  }
  return Response.json({ videos, customers: (await listCustomers()).map((c) => ({ id: c.id, name: c.company || c.name })), cutters: (await listCutters()).map((c) => ({ id: c.id, name: c.name })) });
}
