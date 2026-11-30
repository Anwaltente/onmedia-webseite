import { guardAdmin } from "@/lib/auth";
import { listAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  return Response.json({ entries: await listAudit(300) });
}
