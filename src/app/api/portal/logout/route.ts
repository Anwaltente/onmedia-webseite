import { destroyPortalSession, sameOrigin } from "@/lib/portal-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const bad = sameOrigin(req);
  if (bad) return bad;
  await destroyPortalSession();
  return Response.json({ ok: true });
}
