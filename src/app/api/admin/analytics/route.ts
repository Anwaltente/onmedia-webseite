import { guardAdmin } from "@/lib/auth";
import { stats } from "@/lib/analytics";
import { getPublished } from "@/lib/config-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const cfg = await getPublished();
  const labels: Record<string, string> = {};
  for (const x of [...cfg.videoTypes, ...cfg.publishing.platforms]) labels[x.id] = x.label;
  return Response.json(await stats(Number(new URL(req.url).searchParams.get("days")) || 30, labels));
}
