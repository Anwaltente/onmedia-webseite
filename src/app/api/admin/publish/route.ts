import { guardAdmin } from "@/lib/auth";
import { getDraft, publish, validateConfig } from "@/lib/config-store";

export const dynamic = "force-dynamic";

/** Entwurf veröffentlichen. */
export async function POST(req: Request) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const v = validateConfig(await getDraft());
  if (!v.ok) return Response.json({ error: v.error }, { status: 400 });
  const version = await publish(v.config);
  return Response.json({ ok: true, version: version.version });
}
